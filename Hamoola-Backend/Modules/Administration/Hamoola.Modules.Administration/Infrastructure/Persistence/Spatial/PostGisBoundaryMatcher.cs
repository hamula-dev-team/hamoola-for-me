using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;
using Npgsql;
using NpgsqlTypes;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Spatial;

/// <summary>Matches external features (P-Code -> Normalized Arabic/Latin Name -> Spatial Overlap) and stages PostGIS diff metrics.</summary>
internal static class PostGisBoundaryMatcher
{
    public static async Task<StageDraftRevisionsResult> StageDraftRevisionsAsync(
        AdministrationDbContext db,
        Guid batchId,
        Guid sourceId,
        Guid countryId,
        string targetScope,
        IReadOnlyList<ExternalBoundaryFeature> features,
        CancellationToken ct)
    {
        var conn = await PostGisBoundaryQueryHelpers.EnsureOpenConnectionAsync(db, ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        await PostGisBoundaryQueryHelpers.AcquireLockAsync(conn, tx, $"geo-stage-{batchId}", ct);

        var targetLevel = targetScope == "Country" ? "Country" : "Region";
        short? adminLevel = targetScope switch { "Region_L1" => 1, "Region_L2" => 2, _ => null };

        var unmatched = new List<string>();
        var stagedCount = 0;
        var matchedEntities = new HashSet<Guid>();

        foreach (var feat in features)
        {
            var matched = await MatchTargetAsync(conn, tx, sourceId, countryId, targetLevel, adminLevel, feat, ct);
            if (matched is null || !matchedEntities.Add(matched.Value.TargetId))
            {
                unmatched.Add($"{feat.ExternalCode}: {feat.ExternalName ?? "Unnamed"}");
                continue;
            }

            var inserted = await InsertDraftRevisionAsync(conn, tx, batchId, targetLevel, matched.Value, feat, ct);
            if (inserted) stagedCount++;
            else unmatched.Add($"{feat.ExternalCode}: InvalidEmptyGeometry");
        }

        await tx.CommitAsync(ct);
        return new StageDraftRevisionsResult(stagedCount, stagedCount, unmatched);
    }

    private static async Task<(Guid TargetId, string Method, decimal Confidence)?> MatchTargetAsync(
        NpgsqlConnection conn, NpgsqlTransaction tx, Guid sourceId, Guid countryId, string targetLevel, short? adminLevel,
        ExternalBoundaryFeature feat, CancellationToken ct)
    {
        const string codeSql = """
            SELECT m.target_entity_id
            FROM administration.geo_source_entity_mappings m
            LEFT JOIN administration.regions r ON m.target_scope = 'Region' AND r.region_id = m.target_entity_id
            WHERE m.source_id = @sourceId
              AND m.country_id = @countryId
              AND m.target_scope = @targetLevel
              AND m.external_code = @extCode
              AND (@adminLevel IS NULL OR r.admin_level = @adminLevel)
            LIMIT 1;
            """;
        await using (var cmd = new NpgsqlCommand(codeSql, conn, tx))
        {
            cmd.Parameters.AddWithValue("sourceId", sourceId);
            cmd.Parameters.AddWithValue("countryId", countryId);
            cmd.Parameters.AddWithValue("targetLevel", targetLevel);
            cmd.Parameters.AddWithValue("extCode", feat.ExternalCode);
            cmd.AddNullableParam("adminLevel", NpgsqlDbType.Smallint, adminLevel);
            var obj = await cmd.ExecuteScalarAsync(ct);
            if (obj is Guid id) return (id, "ExactCode", 1.000m);
        }

        if (targetLevel == "Country")
        {
            const string isoSql = """
                SELECT country_id FROM administration.countries
                WHERE country_id = @countryId AND (iso_alpha3 = @extCode OR iso_alpha2 = @extCode)
                LIMIT 1;
                """;
            await using var cmd = new NpgsqlCommand(isoSql, conn, tx);
            cmd.Parameters.AddWithValue("countryId", countryId);
            cmd.Parameters.AddWithValue("extCode", feat.ExternalCode.ToUpperInvariant());
            var obj = await cmd.ExecuteScalarAsync(ct);
            if (obj is Guid id) return (id, "ExactCode", 0.980m);
        }

        if (!string.IsNullOrWhiteSpace(feat.ExternalName))
        {
            var nameSql = targetLevel == "Country"
                ? """
                  SELECT country_id,
                         GREATEST(similarity(administration.fn_normalize_geo_text(name_ar), administration.fn_normalize_geo_text(@extName)),
                                  similarity(administration.fn_normalize_geo_text(name_en), administration.fn_normalize_geo_text(@extName))) AS sim
                  FROM administration.countries
                  WHERE country_id = @countryId
                  ORDER BY sim DESC LIMIT 1;
                  """
                : """
                  SELECT region_id,
                         GREATEST(similarity(administration.fn_normalize_geo_text(name_ar), administration.fn_normalize_geo_text(@extName)),
                                  similarity(administration.fn_normalize_geo_text(name_en), administration.fn_normalize_geo_text(@extName))) AS sim
                  FROM administration.regions
                  WHERE country_id = @countryId AND (@adminLevel IS NULL OR admin_level = @adminLevel)
                  ORDER BY sim DESC LIMIT 1;
                  """;
            await using var cmd = new NpgsqlCommand(nameSql, conn, tx);
            cmd.Parameters.AddWithValue("countryId", countryId);
            cmd.Parameters.AddWithValue("extName", feat.ExternalName);
            cmd.AddNullableParam("adminLevel", NpgsqlDbType.Smallint, adminLevel);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (await reader.ReadAsync(ct) && !reader.IsDBNull(1) && reader.GetDouble(1) >= 0.65)
            {
                var conf = Math.Round((decimal)Math.Min(0.95, Math.Max(0.65, reader.GetDouble(1))), 3);
                return (reader.GetGuid(0), "NormalizedName", conf);
            }
        }

        if (targetLevel == "Region")
        {
            const string spatialSql = """
                WITH draft AS (
                    SELECT ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(@geojson), 4326)), 3)) AS g
                )
                SELECT r.region_id,
                       ST_Area(ST_Intersection(r.boundary_geom, draft.g)) / NULLIF(ST_Area(ST_Union(r.boundary_geom, draft.g)), 0) AS iou
                FROM administration.regions r, draft
                WHERE r.country_id = @countryId AND (@adminLevel IS NULL OR r.admin_level = @adminLevel)
                  AND r.boundary_geom IS NOT NULL AND ST_Intersects(r.boundary_geom, draft.g)
                ORDER BY iou DESC LIMIT 1;
                """;
            await using var cmd = new NpgsqlCommand(spatialSql, conn, tx);
            cmd.Parameters.AddWithValue("geojson", feat.GeometryGeoJson);
            cmd.Parameters.AddWithValue("countryId", countryId);
            cmd.AddNullableParam("adminLevel", NpgsqlDbType.Smallint, adminLevel);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (await reader.ReadAsync(ct) && !reader.IsDBNull(1) && reader.GetDouble(1) >= 0.30)
            {
                var conf = Math.Round((decimal)Math.Min(0.95, reader.GetDouble(1)), 3);
                return (reader.GetGuid(0), "SpatialOverlap", conf);
            }
        }

        return null;
    }

    private static async Task<bool> InsertDraftRevisionAsync(
        NpgsqlConnection conn, NpgsqlTransaction tx, Guid batchId, string targetLevel,
        (Guid TargetId, string Method, decimal Confidence) match, ExternalBoundaryFeature feat, CancellationToken ct)
    {
        const string sql = """
            WITH raw AS (
                SELECT ST_SetSRID(ST_GeomFromGeoJSON(@geojson), 4326) AS g
            ),
            cleaned AS (
                SELECT ST_IsValid(raw.g) AS was_valid,
                       ST_IsValidReason(raw.g) AS valid_reason,
                       ST_Multi(ST_CollectionExtract(ST_MakeValid(raw.g), 3)) AS draft_geom
                FROM raw
            ),
            live AS (
                SELECT COALESCE(c.boundary_geom, r.boundary_geom) AS live_geom
                FROM (SELECT @targetId::uuid AS tid) x
                LEFT JOIN administration.countries c ON @targetLevel = 'Country' AND c.country_id = x.tid
                LEFT JOIN administration.regions r ON @targetLevel = 'Region' AND r.region_id = x.tid
            ),
            metrics AS (
                SELECT cl.was_valid, cl.valid_reason, cl.draft_geom,
                       CASE WHEN lv.live_geom IS NOT NULL AND NOT ST_IsEmpty(cl.draft_geom)
                            THEN LEAST(1.00000::numeric, ROUND((ST_Area(ST_Intersection(lv.live_geom, cl.draft_geom)::geography)
                                 / NULLIF(ST_Area(ST_Union(lv.live_geom, cl.draft_geom)::geography), 0))::numeric, 5))
                            ELSE NULL END AS iou,
                       CASE WHEN NOT ST_IsEmpty(cl.draft_geom) AND lv.live_geom IS NOT NULL
                            THEN ROUND((ST_Area(ST_SymDifference(lv.live_geom, cl.draft_geom)::geography) / 1000000.0)::numeric, 4)
                            WHEN NOT ST_IsEmpty(cl.draft_geom)
                            THEN ROUND((ST_Area(cl.draft_geom::geography) / 1000000.0)::numeric, 4)
                            ELSE NULL END AS diff_km2,
                       CASE WHEN lv.live_geom IS NOT NULL AND NOT ST_IsEmpty(cl.draft_geom)
                            THEN ROUND((ST_HausdorffDistance(
                                ST_SimplifyPreserveTopology(lv.live_geom, 0.002),
                                ST_SimplifyPreserveTopology(cl.draft_geom, 0.002)) * 111320.0)::numeric, 2)
                            ELSE NULL END AS haus_m
                FROM cleaned cl, live lv
            ),
            children AS (
                SELECT
                    (SELECT COUNT(*) FROM administration.cities ct
                     JOIN administration.regions rg ON rg.region_id = ct.region_id
                     CROSS JOIN metrics m
                     WHERE ct.is_active = true AND ct.is_other_option = false
                       AND ((@targetLevel = 'Country' AND rg.country_id = @targetId)
                            OR (@targetLevel = 'Region' AND (rg.region_id = @targetId OR rg.parent_region_id = @targetId)))
                       AND NOT ST_Covers(m.draft_geom, ST_SetSRID(ST_MakePoint(ct.center_longitude::double precision, ct.center_latitude::double precision), 4326)))
                  + (SELECT COUNT(*) FROM administration.logistics_hubs hb
                     JOIN administration.regions rg ON rg.region_id = hb.region_id
                     CROSS JOIN metrics m
                     WHERE hb.is_active = true
                       AND ((@targetLevel = 'Country' AND rg.country_id = @targetId)
                            OR (@targetLevel = 'Region' AND (rg.region_id = @targetId OR rg.parent_region_id = @targetId)))
                       AND NOT ST_Covers(m.draft_geom, ST_SetSRID(ST_MakePoint(hb.center_longitude::double precision, hb.center_latitude::double precision), 4326)))
                    AS out_count
            ),
            next_rev AS (
                SELECT COALESCE(MAX(revision_no), 0) + 1 AS rev_no
                FROM administration.geo_boundary_revisions
                WHERE target_level = @targetLevel AND target_id = @targetId
            )
            INSERT INTO administration.geo_boundary_revisions (
                batch_id, target_level, target_id, revision_no, status, boundary_quality,
                boundary_geom, is_geometry_pruned, external_code, external_name,
                match_method, match_confidence, iou_score, sym_diff_area_km2, hausdorff_distance_m,
                impacted_children_count, is_valid_geom, validation_summary
            )
            SELECT
                @batchId, @targetLevel, @targetId, nr.rev_no, 'Draft', 'Exact',
                m.draft_geom, false, @extCode, @extName,
                @matchMethod, @matchConf, m.iou, m.diff_km2, m.haus_m,
                ch.out_count, true, CASE WHEN m.was_valid THEN 'Valid Geometry' ELSE 'Repaired via ST_MakeValid: ' || m.valid_reason END
            FROM metrics m, children ch, next_rev nr
            WHERE NOT ST_IsEmpty(m.draft_geom) AND ST_GeometryType(m.draft_geom) = 'ST_MultiPolygon';
            """;

        await using var cmd = new NpgsqlCommand(sql, conn, tx);
        cmd.Parameters.AddWithValue("geojson", feat.GeometryGeoJson);
        cmd.Parameters.AddWithValue("batchId", batchId);
        cmd.Parameters.AddWithValue("targetLevel", targetLevel);
        cmd.Parameters.AddWithValue("targetId", match.TargetId);
        cmd.Parameters.AddWithValue("extCode", feat.ExternalCode);
        cmd.AddNullableParam("extName", NpgsqlDbType.Text, feat.ExternalName);
        cmd.Parameters.AddWithValue("matchMethod", match.Method);
        cmd.Parameters.AddWithValue("matchConf", match.Confidence);
        return await cmd.ExecuteNonQueryAsync(ct) > 0;
    }
}
