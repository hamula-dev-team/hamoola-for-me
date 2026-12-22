using Hamoola.BuildingBlocks.Results;
using Npgsql;
using NpgsqlTypes;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Spatial;

/// <summary>Atomic Zero-Duplicate Live-Cache Swap commands (Approve, Reject, RollbackRestore) with optimistic concurrency.</summary>
internal static class PostGisBoundarySwapCommand
{
    public static async Task<Result<int>> ApproveRevisionsAsync(
        AdministrationDbContext db,
        Guid batchId,
        IReadOnlyList<Guid>? revisionIds,
        string? expectedTargetRowVersion,
        string reason,
        Guid? actorId,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var conn = await PostGisBoundaryQueryHelpers.EnsureOpenConnectionAsync(db, ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        await PostGisBoundaryQueryHelpers.AcquireLockAsync(conn, tx, $"geo-batch-{batchId}", ct);

        var targets = await LoadDraftTargetsAsync(conn, tx, batchId, revisionIds, ct);
        if (targets.Count == 0)
        {
            return Result<int>.Failure(new DomainError("Administration.Geography.Boundaries.NoDraftsToApprove", ErrorKind.NotFound));
        }

        if (!string.IsNullOrWhiteSpace(expectedTargetRowVersion) && targets.Count == 1)
        {
            var currentXmin = await ReadTargetRowVersionAsync(conn, tx, targets[0].TargetLevel, targets[0].TargetId, ct);
            if (!string.Equals(currentXmin, expectedTargetRowVersion.Trim(), StringComparison.Ordinal))
            {
                return Result<int>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
            }
        }

        foreach (var item in targets)
        {
            await PostGisBoundaryQueryHelpers.AcquireLockAsync(conn, tx, $"geo-entity-{item.TargetLevel}-{item.TargetId}", ct);
            await SwapEntityGeometryFromRevisionAsync(
                conn, tx, item.RevisionId, item.BatchId, item.TargetLevel, item.TargetId,
                item.BoundaryQuality, actorId, nowUtc, reason, isRestore: false, sourceRevId: null, ct);
        }

        await tx.CommitAsync(ct);
        return Result<int>.Success(targets.Count);
    }

    public static async Task<Result<int>> RejectBatchAsync(
        AdministrationDbContext db,
        Guid batchId,
        string reason,
        Guid? actorId,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var conn = await PostGisBoundaryQueryHelpers.EnsureOpenConnectionAsync(db, ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        await PostGisBoundaryQueryHelpers.AcquireLockAsync(conn, tx, $"geo-batch-{batchId}", ct);

        const string sql = """
            UPDATE administration.geo_boundary_revisions
            SET status = 'Rejected',
                reviewed_by_actor_id = @actorId,
                reviewed_at_utc = @now,
                review_note = @reason
            WHERE batch_id = @batchId AND status = 'Draft';
            """;
        await using var cmd = new NpgsqlCommand(sql, conn, tx);
        cmd.Parameters.AddWithValue("batchId", batchId);
        cmd.AddNullableParam("actorId", NpgsqlDbType.Uuid, actorId);
        cmd.Parameters.AddWithValue("now", nowUtc);
        cmd.Parameters.AddWithValue("reason", reason.Trim());

        var affected = await cmd.ExecuteNonQueryAsync(ct);
        await tx.CommitAsync(ct);
        return Result<int>.Success(affected);
    }

    public static async Task<Result<Guid>> RestoreRevisionAsync(
        AdministrationDbContext db,
        string targetLevel,
        Guid targetId,
        Guid sourceRevisionId,
        string? expectedTargetRowVersion,
        string reason,
        Guid? actorId,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var conn = await PostGisBoundaryQueryHelpers.EnsureOpenConnectionAsync(db, ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        await PostGisBoundaryQueryHelpers.AcquireLockAsync(conn, tx, $"geo-entity-{targetLevel}-{targetId}", ct);

        if (!string.IsNullOrWhiteSpace(expectedTargetRowVersion))
        {
            var currentXmin = await ReadTargetRowVersionAsync(conn, tx, targetLevel, targetId, ct);
            if (!string.Equals(currentXmin, expectedTargetRowVersion.Trim(), StringComparison.Ordinal))
            {
                return Result<Guid>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
            }
        }

        const string srcSql = """
            SELECT batch_id, boundary_quality, external_code, external_name
            FROM administration.geo_boundary_revisions
            WHERE revision_id = @revId
              AND target_level = @targetLevel
              AND target_id = @targetId
              AND status = 'Superseded'
              AND boundary_geom IS NOT NULL
            FOR UPDATE;
            """;
        Guid batchId;
        string quality;
        string? extCode, extName;
        await using (var cmd = new NpgsqlCommand(srcSql, conn, tx))
        {
            cmd.Parameters.AddWithValue("revId", sourceRevisionId);
            cmd.Parameters.AddWithValue("targetLevel", targetLevel);
            cmd.Parameters.AddWithValue("targetId", targetId);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct))
            {
                return Result<Guid>.Failure(new DomainError("Administration.Geography.Boundaries.RevisionNotRestorable", ErrorKind.Conflict));
            }

            batchId = reader.GetGuid(0);
            quality = reader.GetString(1);
            extCode = reader.IsDBNull(2) ? null : reader.GetString(2);
            extName = reader.IsDBNull(3) ? null : reader.GetString(3);
        }

        var newRevisionId = await SwapEntityGeometryFromRevisionAsync(
            conn, tx, sourceRevisionId, batchId, targetLevel, targetId,
            quality, actorId, nowUtc, reason, isRestore: true, sourceRevId: sourceRevisionId, ct,
            extCode, extName);

        await tx.CommitAsync(ct);
        return Result<Guid>.Success(newRevisionId);
    }

    private static async Task<List<(Guid RevisionId, Guid BatchId, string TargetLevel, Guid TargetId, string BoundaryQuality)>> LoadDraftTargetsAsync(
        NpgsqlConnection conn, NpgsqlTransaction tx, Guid batchId, IReadOnlyList<Guid>? revisionIds, CancellationToken ct)
    {
        var filterIds = revisionIds is { Count: > 0 } ? revisionIds.ToArray() : null;
        const string sql = """
            SELECT revision_id, batch_id, target_level, target_id, boundary_quality
            FROM administration.geo_boundary_revisions
            WHERE batch_id = @batchId
              AND status = 'Draft'
              AND is_valid_geom = true
              AND boundary_geom IS NOT NULL
              AND (@ids IS NULL OR revision_id = ANY(@ids))
            ORDER BY target_level, target_id
            FOR UPDATE;
            """;
        var list = new List<(Guid, Guid, string, Guid, string)>();
        await using var cmd = new NpgsqlCommand(sql, conn, tx);
        cmd.Parameters.AddWithValue("batchId", batchId);
        cmd.AddNullableParam("ids", NpgsqlDbType.Array | NpgsqlDbType.Uuid, filterIds);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            list.Add((reader.GetGuid(0), reader.GetGuid(1), reader.GetString(2), reader.GetGuid(3), reader.GetString(4)));
        }

        return list;
    }

    private static async Task<string?> ReadTargetRowVersionAsync(
        NpgsqlConnection conn, NpgsqlTransaction tx, string targetLevel, Guid targetId, CancellationToken ct)
    {
        var sql = targetLevel == "Country"
            ? "SELECT xmin::text FROM administration.countries WHERE country_id = @id FOR UPDATE;"
            : "SELECT xmin::text FROM administration.regions WHERE region_id = @id FOR UPDATE;";
        await using var cmd = new NpgsqlCommand(sql, conn, tx);
        cmd.Parameters.AddWithValue("id", targetId);
        return (await cmd.ExecuteScalarAsync(ct))?.ToString();
    }

    private static async Task<Guid> SwapEntityGeometryFromRevisionAsync(
        NpgsqlConnection conn, NpgsqlTransaction tx, Guid geomSourceRevisionId, Guid batchId,
        string targetLevel, Guid targetId, string boundaryQuality, Guid? actorId, DateTimeOffset nowUtc,
        string reason, bool isRestore, Guid? sourceRevId, CancellationToken ct,
        string? extCode = null, string? extName = null)
    {
        // 1. Archive existing live geometry into currently Approved revision -> Superseded (Zero-Duplicate Swap)
        var archiveSql = targetLevel == "Country"
            ? """
              UPDATE administration.geo_boundary_revisions rev
              SET status = 'Superseded',
                  boundary_geom = (SELECT c.boundary_geom FROM administration.countries c WHERE c.country_id = @targetId)
              WHERE rev.target_level = 'Country' AND rev.target_id = @targetId AND rev.status = 'Approved';
              """
            : """
              UPDATE administration.geo_boundary_revisions rev
              SET status = 'Superseded',
                  boundary_geom = (SELECT r.boundary_geom FROM administration.regions r WHERE r.region_id = @targetId)
              WHERE rev.target_level = 'Region' AND rev.target_id = @targetId AND rev.status = 'Approved';
              """;
        await using (var archCmd = new NpgsqlCommand(archiveSql, conn, tx))
        {
            archCmd.Parameters.AddWithValue("targetId", targetId);
            await archCmd.ExecuteNonQueryAsync(ct);
        }

        // 2. Promote polygon into live countries/regions table
        var updateLiveSql = targetLevel == "Country"
            ? """
              UPDATE administration.countries c
              SET boundary_geom = (SELECT r.boundary_geom FROM administration.geo_boundary_revisions r WHERE r.revision_id = @srcRevId),
                  boundary_quality = @quality,
                  boundary_import_batch_id = @batchId,
                  boundary_updated_at_utc = @now,
                  updated_at_utc = @now
              WHERE c.country_id = @targetId;
              """
            : """
              UPDATE administration.regions rg
              SET boundary_geom = (SELECT r.boundary_geom FROM administration.geo_boundary_revisions r WHERE r.revision_id = @srcRevId),
                  boundary_quality = @quality,
                  boundary_import_batch_id = @batchId,
                  boundary_updated_at_utc = @now,
                  updated_at_utc = @now
              WHERE rg.region_id = @targetId;
              """;
        await using (var liveCmd = new NpgsqlCommand(updateLiveSql, conn, tx))
        {
            liveCmd.Parameters.AddWithValue("srcRevId", geomSourceRevisionId);
            liveCmd.Parameters.AddWithValue("quality", boundaryQuality);
            liveCmd.Parameters.AddWithValue("batchId", batchId);
            liveCmd.Parameters.AddWithValue("now", nowUtc);
            liveCmd.Parameters.AddWithValue("targetId", targetId);
            await liveCmd.ExecuteNonQueryAsync(ct);
        }

        if (!isRestore)
        {
            // 3A. Clear boundary_geom on the newly Approved revision (Zero-Duplicate invariant)
            const string approveRevSql = """
                UPDATE administration.geo_boundary_revisions
                SET status = 'Approved',
                    boundary_geom = NULL,
                    is_geometry_pruned = false,
                    reviewed_by_actor_id = @actorId,
                    reviewed_at_utc = @now,
                    review_note = @reason
                WHERE revision_id = @srcRevId;
                """;
            await using var revCmd = new NpgsqlCommand(approveRevSql, conn, tx);
            revCmd.Parameters.AddWithValue("srcRevId", geomSourceRevisionId);
            revCmd.AddNullableParam("actorId", NpgsqlDbType.Uuid, actorId);
            revCmd.Parameters.AddWithValue("now", nowUtc);
            revCmd.Parameters.AddWithValue("reason", reason.Trim());
            await revCmd.ExecuteNonQueryAsync(ct);
            return geomSourceRevisionId;
        }

        // 3B. Insert append-only Approved restoration revision without duplicating live geometry
        const string insertRestoreSql = """
            INSERT INTO administration.geo_boundary_revisions (
                batch_id, target_level, target_id, revision_no, status, boundary_quality,
                boundary_geom, is_geometry_pruned, external_code, external_name, match_method,
                match_confidence, is_valid_geom, validation_summary, restored_from_revision_id,
                reviewed_by_actor_id, reviewed_at_utc, review_note
            )
            SELECT
                @batchId, @targetLevel, @targetId,
                (SELECT COALESCE(MAX(revision_no), 0) + 1 FROM administration.geo_boundary_revisions WHERE target_level = @targetLevel AND target_id = @targetId),
                'Approved', @quality, NULL, false, @extCode, @extName, 'RollbackRestore',
                1.000, true, 'Restored from historical superseded revision', @restoredFromId,
                @actorId, @now, @reason
            RETURNING revision_id;
            """;
        await using var insCmd = new NpgsqlCommand(insertRestoreSql, conn, tx);
        insCmd.Parameters.AddWithValue("batchId", batchId);
        insCmd.Parameters.AddWithValue("targetLevel", targetLevel);
        insCmd.Parameters.AddWithValue("targetId", targetId);
        insCmd.Parameters.AddWithValue("quality", boundaryQuality);
        insCmd.AddNullableParam("extCode", NpgsqlDbType.Text, extCode);
        insCmd.AddNullableParam("extName", NpgsqlDbType.Text, extName);
        insCmd.AddNullableParam("restoredFromId", NpgsqlDbType.Uuid, sourceRevId);
        insCmd.AddNullableParam("actorId", NpgsqlDbType.Uuid, actorId);
        insCmd.Parameters.AddWithValue("now", nowUtc);
        insCmd.Parameters.AddWithValue("reason", reason.Trim());
        return (Guid)(await insCmd.ExecuteScalarAsync(ct))!;
    }
}
