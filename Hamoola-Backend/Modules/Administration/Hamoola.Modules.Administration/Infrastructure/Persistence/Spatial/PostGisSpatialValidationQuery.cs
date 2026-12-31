using System.Data;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Spatial;

/// <summary>PostGIS-backed implementation of spatial containment checks, distance tolerances, and boundary imports.</summary>
internal sealed class PostGisSpatialValidationQuery(AdministrationDbContext db) : ISpatialValidationQuery
{
    private const double PortOrBorderToleranceMeters = 15_000.0;
    private const double SettlementOrZoneToleranceMeters = 2_000.0;

    public async Task<SpatialValidationResult> ValidateCoordinatesAsync(
        Guid countryId,
        Guid regionId,
        decimal latitude,
        decimal longitude,
        string targetEntityKind,
        CancellationToken ct)
    {
        var conn = await EnsureOpenConnectionAsync(ct);

        const string sql = """
            WITH pt AS (
                SELECT
                    ST_SetSRID(ST_MakePoint(@lon::double precision, @lat::double precision), 4326) AS geom,
                    ST_SetSRID(ST_MakePoint(@lon::double precision, @lat::double precision), 4326)::geography AS geog
            ),
            assigned_country AS (
                SELECT c.country_id, c.iso_alpha2, c.name_ar, c.boundary_quality,
                       CASE WHEN c.boundary_geom IS NOT NULL THEN ST_Covers(c.boundary_geom, pt.geom) ELSE NULL END AS covers_country,
                       CASE WHEN c.boundary_geom IS NOT NULL THEN ST_Distance(c.boundary_geom::geography, pt.geog) ELSE NULL END AS dist_country_m
                FROM administration.countries c, pt
                WHERE c.country_id = @countryId
            ),
            other_country AS (
                SELECT c.country_id, c.iso_alpha2, c.name_ar
                FROM administration.countries c, pt
                WHERE c.country_id <> @countryId
                  AND c.boundary_geom IS NOT NULL
                  AND c.boundary_quality = 'Exact'
                  AND ST_Covers(c.boundary_geom, pt.geom)
                LIMIT 1
            ),
            assigned_region AS (
                SELECT r.region_id, r.parent_region_id, r.admin_level, r.boundary_quality,
                       CASE WHEN r.boundary_geom IS NOT NULL THEN ST_Covers(r.boundary_geom, pt.geom) ELSE NULL END AS covers_region,
                       CASE WHEN r.boundary_geom IS NOT NULL THEN ST_Distance(r.boundary_geom::geography, pt.geog) ELSE NULL END AS dist_region_m
                FROM administration.regions r, pt
                WHERE r.region_id = @regionId
            ),
            matched_l1 AS (
                SELECT r.region_id, r.name_ar
                FROM administration.regions r, pt
                WHERE r.country_id = @countryId
                  AND r.admin_level = 1
                  AND r.boundary_geom IS NOT NULL
                  AND ST_Covers(r.boundary_geom, pt.geom)
                LIMIT 1
            ),
            matched_l2 AS (
                SELECT r.region_id, r.name_ar
                FROM administration.regions r, pt
                WHERE r.country_id = @countryId
                  AND r.admin_level = 2
                  AND r.boundary_geom IS NOT NULL
                  AND ST_Covers(r.boundary_geom, pt.geom)
                LIMIT 1
            )
            SELECT
                ac.iso_alpha2,
                ac.name_ar,
                ac.boundary_quality,
                ac.covers_country,
                ac.dist_country_m,
                oc.country_id,
                oc.iso_alpha2,
                oc.name_ar,
                ar.boundary_quality,
                ar.covers_region,
                ar.dist_region_m,
                l1.region_id,
                l1.name_ar,
                l2.region_id,
                l2.name_ar
            FROM assigned_country ac
            LEFT JOIN other_country oc ON true
            LEFT JOIN assigned_region ar ON true
            LEFT JOIN matched_l1 l1 ON true
            LEFT JOIN matched_l2 l2 ON true;
            """;

        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("lon", (double)longitude);
        cmd.Parameters.AddWithValue("lat", (double)latitude);
        cmd.Parameters.AddWithValue("countryId", countryId);
        cmd.Parameters.AddWithValue("regionId", regionId);

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
        {
            return new SpatialValidationResult(
                IsHardBlocked: false,
                HasWarning: true,
                ErrorCode: null,
                WarningCode: "Administration.Geography.Spatial.NoCountryBoundary",
                RecommendedVerificationStatus: "NeedsReview",
                MatchedCountryId: null,
                MatchedCountryIso2: null,
                MatchedCountryNameAr: null,
                MatchedRegionId: null,
                MatchedRegionNameAr: null,
                MatchedSubRegionId: null,
                MatchedSubRegionNameAr: null,
                DistanceToAssignedBoundaryMeters: null);
        }

        var assignedIso2 = reader.IsDBNull(0) ? null : reader.GetString(0);
        var assignedCountryNameAr = reader.IsDBNull(1) ? null : reader.GetString(1);
        var countryBoundaryQuality = reader.IsDBNull(2) ? "None" : reader.GetString(2);
        bool? coversCountry = reader.IsDBNull(3) ? null : reader.GetBoolean(3);
        double? distCountryM = reader.IsDBNull(4) ? null : reader.GetDouble(4);

        Guid? otherCountryId = reader.IsDBNull(5) ? null : reader.GetGuid(5);
        var otherCountryIso2 = reader.IsDBNull(6) ? null : reader.GetString(6);
        var otherCountryNameAr = reader.IsDBNull(7) ? null : reader.GetString(7);

        var regionBoundaryQuality = reader.IsDBNull(8) ? "None" : reader.GetString(8);
        bool? coversRegion = reader.IsDBNull(9) ? null : reader.GetBoolean(9);

        Guid? matchedL1Id = reader.IsDBNull(11) ? null : reader.GetGuid(11);
        var matchedL1NameAr = reader.IsDBNull(12) ? null : reader.GetString(12);
        Guid? matchedL2Id = reader.IsDBNull(13) ? null : reader.GetGuid(13);
        var matchedL2NameAr = reader.IsDBNull(14) ? null : reader.GetString(14);

        // 1. Inside another country's Exact boundary -> always hard block
        if (otherCountryId.HasValue)
        {
            return new SpatialValidationResult(
                IsHardBlocked: true,
                HasWarning: true,
                ErrorCode: "Administration.Geography.Spatial.CrossCountryConflict",
                WarningCode: "Administration.Geography.Spatial.CrossCountryConflict",
                RecommendedVerificationStatus: "NeedsReview",
                MatchedCountryId: otherCountryId,
                MatchedCountryIso2: otherCountryIso2,
                MatchedCountryNameAr: otherCountryNameAr,
                MatchedRegionId: matchedL1Id,
                MatchedRegionNameAr: matchedL1NameAr,
                MatchedSubRegionId: matchedL2Id,
                MatchedSubRegionNameAr: matchedL2NameAr,
                DistanceToAssignedBoundaryMeters: distCountryM);
        }

        // 2. Country has no boundary -> non-blocking warning
        if (countryBoundaryQuality == "None" || coversCountry is null)
        {
            return new SpatialValidationResult(
                IsHardBlocked: false,
                HasWarning: true,
                ErrorCode: null,
                WarningCode: "Administration.Geography.Spatial.NoCountryBoundary",
                RecommendedVerificationStatus: "NeedsReview",
                MatchedCountryId: countryId,
                MatchedCountryIso2: assignedIso2,
                MatchedCountryNameAr: assignedCountryNameAr,
                MatchedRegionId: matchedL1Id,
                MatchedRegionNameAr: matchedL1NameAr,
                MatchedSubRegionId: matchedL2Id,
                MatchedSubRegionNameAr: matchedL2NameAr,
                DistanceToAssignedBoundaryMeters: null);
        }

        var isCoastalOrBorder = targetEntityKind is "Port" or "BorderCrossing";
        var tolerance = isCoastalOrBorder ? PortOrBorderToleranceMeters : SettlementOrZoneToleranceMeters;

        // 3. Outside assigned country boundary
        if (coversCountry == false)
        {
            if (distCountryM.HasValue && distCountryM.Value <= tolerance)
            {
                return new SpatialValidationResult(
                    IsHardBlocked: false,
                    HasWarning: true,
                    ErrorCode: null,
                    WarningCode: "Administration.Geography.Spatial.CoastalOrBorderReview",
                    RecommendedVerificationStatus: "NeedsReview",
                    MatchedCountryId: countryId,
                    MatchedCountryIso2: assignedIso2,
                    MatchedCountryNameAr: assignedCountryNameAr,
                    MatchedRegionId: matchedL1Id,
                    MatchedRegionNameAr: matchedL1NameAr,
                    MatchedSubRegionId: matchedL2Id,
                    MatchedSubRegionNameAr: matchedL2NameAr,
                    DistanceToAssignedBoundaryMeters: distCountryM);
            }

            return new SpatialValidationResult(
                IsHardBlocked: true,
                HasWarning: true,
                ErrorCode: "Administration.Geography.Spatial.OutsideCountry",
                WarningCode: "Administration.Geography.Spatial.OutsideCountry",
                RecommendedVerificationStatus: "NeedsReview",
                MatchedCountryId: null,
                MatchedCountryIso2: null,
                MatchedCountryNameAr: null,
                MatchedRegionId: null,
                MatchedRegionNameAr: null,
                MatchedSubRegionId: null,
                MatchedSubRegionNameAr: null,
                DistanceToAssignedBoundaryMeters: distCountryM);
        }

        // 4. Inside assigned country; check assigned region if region boundary exists
        if (regionBoundaryQuality != "None" && coversRegion == false)
        {
            return new SpatialValidationResult(
                IsHardBlocked: false,
                HasWarning: true,
                ErrorCode: null,
                WarningCode: "Administration.Geography.Spatial.OutsideAssignedRegion",
                RecommendedVerificationStatus: "NeedsReview",
                MatchedCountryId: countryId,
                MatchedCountryIso2: assignedIso2,
                MatchedCountryNameAr: assignedCountryNameAr,
                MatchedRegionId: matchedL1Id,
                MatchedRegionNameAr: matchedL1NameAr,
                MatchedSubRegionId: matchedL2Id,
                MatchedSubRegionNameAr: matchedL2NameAr,
                DistanceToAssignedBoundaryMeters: 0);
        }

        return new SpatialValidationResult(
            IsHardBlocked: false,
            HasWarning: false,
            ErrorCode: null,
            WarningCode: null,
            RecommendedVerificationStatus: "Verified",
            MatchedCountryId: countryId,
            MatchedCountryIso2: assignedIso2,
            MatchedCountryNameAr: assignedCountryNameAr,
            MatchedRegionId: matchedL1Id ?? regionId,
            MatchedRegionNameAr: matchedL1NameAr,
            MatchedSubRegionId: matchedL2Id,
            MatchedSubRegionNameAr: matchedL2NameAr,
            DistanceToAssignedBoundaryMeters: 0);
    }

    public async Task<Guid?> FindMatchingGeoSuggestionAsync(
        Guid countryId,
        Guid parentRegionId,
        Guid? parentCityId,
        string targetLevel,
        string normalizedEnteredName,
        decimal latitude,
        decimal longitude,
        double radiusMeters,
        CancellationToken ct,
        string? normalizedPendingParentCityName = null)
    {
        var conn = await EnsureOpenConnectionAsync(ct);

        const string sql = """
            SELECT suggestion_id
            FROM administration.custom_location_suggestions
            WHERE country_id = @countryId
              AND parent_region_id = @parentRegionId
              AND target_level = @targetLevel
              AND normalized_entered_name = @normalizedName
              AND status = 'Pending'
              AND coord_bucket = 'GEO'
              AND (
                  (@targetLevel = 'District'
                      AND parent_city_id IS NOT DISTINCT FROM @parentCityId
                      AND normalized_pending_parent_city_name IS NOT DISTINCT FROM @pendingParentCityNorm)
                  OR (@targetLevel <> 'District' AND parent_city_id IS NOT DISTINCT FROM @parentCityId)
              )
              AND sample_point IS NOT NULL
              AND ST_DWithin(
                  sample_point,
                  ST_SetSRID(ST_MakePoint(@lon::double precision, @lat::double precision), 4326)::geography,
                  @radiusMeters
              )
            ORDER BY occurrence_count DESC, created_at_utc ASC
            LIMIT 1;
            """;

        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("countryId", countryId);
        cmd.Parameters.AddWithValue("parentRegionId", parentRegionId);
        cmd.Parameters.AddWithValue("parentCityId", (object?)parentCityId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("pendingParentCityNorm", (object?)normalizedPendingParentCityName ?? DBNull.Value);
        cmd.Parameters.AddWithValue("targetLevel", targetLevel);
        cmd.Parameters.AddWithValue("normalizedName", normalizedEnteredName);
        cmd.Parameters.AddWithValue("lon", (double)longitude);
        cmd.Parameters.AddWithValue("lat", (double)latitude);
        cmd.Parameters.AddWithValue("radiusMeters", radiusMeters);

        var scalar = await cmd.ExecuteScalarAsync(ct);
        return scalar is Guid id ? id : null;
    }

    public async Task ExecuteInTransactionAsync(
        string advisoryLockKey,
        Func<CancellationToken, Task> action,
        CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var conn = await EnsureOpenConnectionAsync(ct);

        await using (var lockCmd = new NpgsqlCommand("SELECT pg_advisory_xact_lock(hashtextextended(@lockKey, 0));", conn))
        {
            lockCmd.Parameters.AddWithValue("lockKey", advisoryLockKey);
            await lockCmd.ExecuteNonQueryAsync(ct);
        }

        await action(ct);
        await tx.CommitAsync(ct);
    }

    public async Task<string?> GetSimplifiedBoundaryGeoJsonAsync(
        string targetLevel,
        Guid targetId,
        CancellationToken ct)
    {
        var conn = await EnsureOpenConnectionAsync(ct);
        var sql = targetLevel.Trim().ToLowerInvariant() switch
        {
            "country" => """
                SELECT ST_AsGeoJSON(ST_SimplifyPreserveTopology(boundary_geom, 0.002))
                FROM administration.countries
                WHERE country_id = @targetId AND boundary_geom IS NOT NULL;
                """,
            "region" => """
                SELECT ST_AsGeoJSON(ST_SimplifyPreserveTopology(boundary_geom, 0.0015))
                FROM administration.regions
                WHERE region_id = @targetId AND boundary_geom IS NOT NULL;
                """,
            _ => throw new ArgumentOutOfRangeException(nameof(targetLevel)),
        };

        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("targetId", targetId);
        var raw = await cmd.ExecuteScalarAsync(ct);
        return raw is string geoJson && !string.IsNullOrWhiteSpace(geoJson) ? geoJson : null;
    }

    public async Task<PublicSpatialResolveDto> ResolveCoordinatesAsync(
        decimal latitude,
        decimal longitude,
        CancellationToken ct)
    {
        var conn = await EnsureOpenConnectionAsync(ct);

        const string boundarySql = """
            WITH pt AS (
                SELECT
                    ST_SetSRID(ST_MakePoint(@lon::double precision, @lat::double precision), 4326) AS geom,
                    ST_SetSRID(ST_MakePoint(@lon::double precision, @lat::double precision), 4326)::geography AS geog
            ),
            matched_country AS (
                SELECT c.country_id, c.iso_alpha2, c.name_ar, c.name_en,
                       c.primary_region_label_ar, c.primary_region_label_en,
                       c.secondary_region_label_ar, c.secondary_region_label_en
                FROM administration.countries c, pt
                WHERE c.is_active = true
                  AND c.verification_status = 'Verified'
                  AND c.boundary_geom IS NOT NULL
                  AND ST_Covers(c.boundary_geom, pt.geom)
                ORDER BY CASE WHEN c.boundary_quality = 'Exact' THEN 0 ELSE 1 END, c.sort_order
                LIMIT 1
            ),
            matched_l1 AS (
                SELECT r.region_id, r.name_ar, r.name_en, r.admin_level
                FROM administration.regions r
                JOIN matched_country mc ON mc.country_id = r.country_id, pt
                WHERE r.is_active = true
                  AND r.verification_status = 'Verified'
                  AND r.admin_level = 1
                  AND r.boundary_geom IS NOT NULL
                  AND ST_Covers(r.boundary_geom, pt.geom)
                ORDER BY r.sort_order
                LIMIT 1
            ),
            matched_l2 AS (
                SELECT r.region_id, r.name_ar, r.name_en, r.admin_level
                FROM administration.regions r
                JOIN matched_country mc ON mc.country_id = r.country_id, pt
                WHERE r.is_active = true
                  AND r.verification_status = 'Verified'
                  AND r.admin_level = 2
                  AND r.boundary_geom IS NOT NULL
                  AND ST_Covers(r.boundary_geom, pt.geom)
                ORDER BY r.sort_order
                LIMIT 1
            ),
            nearest_city AS (
                SELECT ci.city_id, ci.region_id, ci.name_ar, ci.name_en,
                       ROUND((ST_Distance(ci.center_point::geography, pt.geog) / 1000.0)::numeric, 2)::double precision AS dist_km
                FROM administration.cities ci
                JOIN administration.regions r ON r.region_id = ci.region_id
                JOIN matched_country mc ON mc.country_id = r.country_id, pt
                WHERE ci.is_active = true
                  AND ci.verification_status = 'Verified'
                  AND ci.is_other_option = false
                  AND ci.center_point IS NOT NULL
                ORDER BY ci.center_point::geography <-> pt.geog
                LIMIT 1
            )
            SELECT
                mc.country_id, mc.iso_alpha2, mc.name_ar, mc.name_en,
                mc.primary_region_label_ar, mc.primary_region_label_en,
                mc.secondary_region_label_ar, mc.secondary_region_label_en,
                l1.region_id, l1.name_ar, l1.name_en, l1.admin_level,
                l2.region_id, l2.name_ar, l2.name_en, l2.admin_level,
                nc.city_id, nc.region_id, nc.name_ar, nc.name_en, nc.dist_km
            FROM matched_country mc
            LEFT JOIN matched_l1 l1 ON true
            LEFT JOIN matched_l2 l2 ON true
            LEFT JOIN nearest_city nc ON true;
            """;

        ResolvedCountryDto? country = null;
        ResolvedRegionDto? primaryRegion = null;
        ResolvedRegionDto? subRegion = null;
        ResolvedNearestCityDto? nearestCity = null;

        await using (var cmd = new NpgsqlCommand(boundarySql, conn))
        {
            cmd.Parameters.AddWithValue("lon", (double)longitude);
            cmd.Parameters.AddWithValue("lat", (double)latitude);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (await reader.ReadAsync(ct))
            {
                country = new ResolvedCountryDto(
                    CountryId: reader.GetGuid(0),
                    IsoAlpha2: reader.GetString(1),
                    NameAr: reader.GetString(2),
                    NameEn: reader.GetString(3),
                    PrimaryRegionLabelAr: reader.GetString(4),
                    PrimaryRegionLabelEn: reader.GetString(5),
                    SecondaryRegionLabelAr: reader.IsDBNull(6) ? null : reader.GetString(6),
                    SecondaryRegionLabelEn: reader.IsDBNull(7) ? null : reader.GetString(7));

                if (!reader.IsDBNull(8))
                {
                    primaryRegion = new ResolvedRegionDto(
                        reader.GetGuid(8),
                        reader.GetString(9),
                        reader.GetString(10),
                        reader.GetInt16(11));
                }

                if (!reader.IsDBNull(12))
                {
                    subRegion = new ResolvedRegionDto(
                        reader.GetGuid(12),
                        reader.GetString(13),
                        reader.GetString(14),
                        reader.GetInt16(15));
                }

                if (!reader.IsDBNull(16))
                {
                    nearestCity = new ResolvedNearestCityDto(
                        reader.GetGuid(16),
                        reader.GetGuid(17),
                        reader.GetString(18),
                        reader.GetString(19),
                        reader.GetDouble(20));
                }
            }
        }

        var nearbyHubs = new List<ResolvedNearbyHubDto>();
        if (country is not null)
        {
            const string hubsSql = """
                WITH pt AS (
                    SELECT ST_SetSRID(ST_MakePoint(@lon::double precision, @lat::double precision), 4326)::geography AS geog
                )
                SELECT h.hub_id, h.region_id, h.city_id, h.hub_kind, h.name_ar, h.name_en,
                       ROUND((ST_Distance(h.center_point::geography, pt.geog) / 1000.0)::numeric, 2)::double precision AS dist_km
                FROM administration.logistics_hubs h
                JOIN administration.regions r ON r.region_id = h.region_id, pt
                WHERE r.country_id = @countryId
                  AND h.is_active = true
                  AND h.verification_status = 'Verified'
                  AND h.center_point IS NOT NULL
                  AND ST_DWithin(h.center_point::geography, pt.geog, GREATEST(h.geofence_radius_km::double precision, 10.0) * 1000.0)
                ORDER BY ST_Distance(h.center_point::geography, pt.geog)
                LIMIT 3;
                """;

            await using var hubCmd = new NpgsqlCommand(hubsSql, conn);
            hubCmd.Parameters.AddWithValue("lon", (double)longitude);
            hubCmd.Parameters.AddWithValue("lat", (double)latitude);
            hubCmd.Parameters.AddWithValue("countryId", country.CountryId);

            await using var hubReader = await hubCmd.ExecuteReaderAsync(ct);
            while (await hubReader.ReadAsync(ct))
            {
                nearbyHubs.Add(new ResolvedNearbyHubDto(
                    HubId: hubReader.GetGuid(0),
                    RegionId: hubReader.GetGuid(1),
                    CityId: hubReader.IsDBNull(2) ? null : hubReader.GetGuid(2),
                    HubKind: hubReader.GetString(3),
                    NameAr: hubReader.GetString(4),
                    NameEn: hubReader.GetString(5),
                    DistanceKm: hubReader.GetDouble(6)));
            }
        }

        return new PublicSpatialResolveDto(
            MatchedInCatalog: country is not null,
            Latitude: decimal.Round(latitude, 6, MidpointRounding.AwayFromZero),
            Longitude: decimal.Round(longitude, 6, MidpointRounding.AwayFromZero),
            Country: country,
            PrimaryRegion: primaryRegion,
            SubRegion: subRegion,
            NearestCity: nearestCity,
            NearbyHubs: nearbyHubs);
    }

    private async Task<NpgsqlConnection> EnsureOpenConnectionAsync(CancellationToken ct)
    {
        var dbConn = db.Database.GetDbConnection();
        if (dbConn is not NpgsqlConnection npgsqlConn)
        {
            throw new InvalidOperationException("Spatial validation requires an Npgsql database connection.");
        }

        if (npgsqlConn.State != ConnectionState.Open)
        {
            await npgsqlConn.OpenAsync(ct);
        }

        return npgsqlConn;
    }
}
