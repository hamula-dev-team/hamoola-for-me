using System.Data;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using NpgsqlTypes;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Spatial;

/// <summary>Shared PostGIS connection helpers, comparison GeoJSON builder, and 30-day rejected geometry pruning.</summary>
internal static class PostGisBoundaryQueryHelpers
{
    public static void AddNullableParam(this NpgsqlCommand cmd, string name, NpgsqlDbType dbType, object? value)
        => cmd.Parameters.Add(new NpgsqlParameter(name, dbType) { Value = value ?? DBNull.Value });
    public static async Task<NpgsqlConnection> EnsureOpenConnectionAsync(AdministrationDbContext db, CancellationToken ct)
    {
        var conn = (NpgsqlConnection)db.Database.GetDbConnection();
        if (conn.State != ConnectionState.Open)
        {
            await conn.OpenAsync(ct);
        }

        return conn;
    }

    public static async Task AcquireLockAsync(NpgsqlConnection conn, NpgsqlTransaction tx, string key, CancellationToken ct)
    {
        await using var lockCmd = new NpgsqlCommand("SELECT pg_advisory_xact_lock(hashtext(@k));", conn, tx);
        lockCmd.Parameters.AddWithValue("k", key);
        await lockCmd.ExecuteNonQueryAsync(ct);
    }

    public static async Task<RevisionCompareGeoJsonDto?> GetCompareGeoJsonAsync(
        AdministrationDbContext db,
        Guid revisionId,
        CancellationToken ct)
    {
        var conn = await EnsureOpenConnectionAsync(db, ct);
        const string sql = """
            WITH rev AS (
                SELECT r.revision_id, r.target_level, r.target_id, r.boundary_geom AS draft_geom,
                       r.iou_score, r.sym_diff_area_km2, r.hausdorff_distance_m, r.impacted_children_count,
                       COALESCE(c.name_ar, rg.name_ar, r.external_name, r.external_code, '') AS name_ar,
                       COALESCE(c.name_en, rg.name_en, r.external_name, r.external_code, '') AS name_en,
                       COALESCE(c.boundary_geom, rg.boundary_geom) AS live_geom
                FROM administration.geo_boundary_revisions r
                LEFT JOIN administration.countries c ON r.target_level = 'Country' AND c.country_id = r.target_id
                LEFT JOIN administration.regions rg ON r.target_level = 'Region' AND rg.region_id = r.target_id
                WHERE r.revision_id = @revisionId
            ),
            diffs AS (
                SELECT *,
                    CASE WHEN draft_geom IS NOT NULL AND live_geom IS NOT NULL
                         THEN ST_Multi(ST_CollectionExtract(ST_Difference(draft_geom, live_geom), 3))
                         ELSE NULL END AS added_geom,
                    CASE WHEN draft_geom IS NOT NULL AND live_geom IS NOT NULL
                         THEN ST_Multi(ST_CollectionExtract(ST_Difference(live_geom, draft_geom), 3))
                         ELSE NULL END AS removed_geom
                FROM rev
            )
            SELECT
                revision_id, target_level, target_id, name_ar, name_en,
                CASE WHEN live_geom IS NOT NULL AND NOT ST_IsEmpty(live_geom)
                     THEN ST_AsGeoJSON(ST_SimplifyPreserveTopology(live_geom, 0.002), 6) ELSE NULL END,
                CASE WHEN draft_geom IS NOT NULL AND NOT ST_IsEmpty(draft_geom)
                     THEN ST_AsGeoJSON(ST_SimplifyPreserveTopology(draft_geom, 0.002), 6) ELSE NULL END,
                CASE WHEN added_geom IS NOT NULL AND NOT ST_IsEmpty(added_geom)
                     THEN ST_AsGeoJSON(ST_SimplifyPreserveTopology(added_geom, 0.002), 6) ELSE NULL END,
                CASE WHEN removed_geom IS NOT NULL AND NOT ST_IsEmpty(removed_geom)
                     THEN ST_AsGeoJSON(ST_SimplifyPreserveTopology(removed_geom, 0.002), 6) ELSE NULL END,
                iou_score, sym_diff_area_km2, hausdorff_distance_m, impacted_children_count
            FROM diffs;
            """;

        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("revisionId", revisionId);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
        {
            return null;
        }

        return new RevisionCompareGeoJsonDto(
            reader.GetGuid(0),
            reader.GetString(1),
            reader.GetGuid(2),
            reader.GetString(3),
            reader.GetString(4),
            reader.IsDBNull(5) ? null : reader.GetString(5),
            reader.IsDBNull(6) ? null : reader.GetString(6),
            reader.IsDBNull(7) ? null : reader.GetString(7),
            reader.IsDBNull(8) ? null : reader.GetString(8),
            reader.IsDBNull(9) ? null : reader.GetDecimal(9),
            reader.IsDBNull(10) ? null : reader.GetDecimal(10),
            reader.IsDBNull(11) ? null : reader.GetDecimal(11),
            reader.GetInt32(12));
    }

    public static async Task<int> PruneExpiredRejectedGeometriesAsync(
        AdministrationDbContext db,
        int retentionDays,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var conn = await EnsureOpenConnectionAsync(db, ct);
        var cutoff = nowUtc.AddDays(-Math.Max(1, retentionDays));
        const string sql = """
            UPDATE administration.geo_boundary_revisions
            SET boundary_geom = NULL,
                is_geometry_pruned = true,
                geometry_pruned_at_utc = @now
            WHERE status = 'Rejected'
              AND is_geometry_pruned = false
              AND reviewed_at_utc IS NOT NULL
              AND reviewed_at_utc < @cutoff;
            """;
        await using var cmd = new NpgsqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("now", nowUtc);
        cmd.Parameters.AddWithValue("cutoff", cutoff);
        return await cmd.ExecuteNonQueryAsync(ct);
    }
}
