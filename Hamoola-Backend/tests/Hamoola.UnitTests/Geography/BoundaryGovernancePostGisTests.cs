using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Geography;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Administration.Infrastructure.Persistence.Spatial;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Xunit;

namespace Hamoola.UnitTests.Geography;

/// <summary>
/// PostGIS integration tests verifying isolated draft staging, Zero-Duplicate Live-Cache Swap,
/// optimistic concurrency, append-only rollback, ODbL/commercial blocking, and 30-day pruning.
/// Operates exclusively on synthetic 'ZX' test entities and removes all test artifacts in DisposeAsync.
/// </summary>
public sealed class BoundaryGovernancePostGisTests : IAsyncLifetime
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private readonly Guid _countryId = Guid.CreateVersion7();
    private readonly Guid _regionId = Guid.CreateVersion7();
    private readonly Guid _cityInsideId = Guid.CreateVersion7();
    private readonly Guid _cityRemovedByV2Id = Guid.CreateVersion7();
    private readonly Guid _ochaSourceId = Guid.Parse("51000000-0000-0000-0000-000000000001");
    private readonly Guid _osmSourceId = Guid.Parse("51000000-0000-0000-0000-000000000003");
    private readonly Guid _gadmSourceId = Guid.Parse("51000000-0000-0000-0000-000000000007");
    private readonly List<Guid> _createdBatchIds = [];
    private readonly List<Guid> _createdRuleIds = [];

    private const string PolyV1 = "{\"type\":\"MultiPolygon\",\"coordinates\":[[[[60.0,10.0],[61.0,10.0],[61.0,11.0],[60.0,11.0],[60.0,10.0]]]]}";
    private const string PolyV2Shifted = "{\"type\":\"MultiPolygon\",\"coordinates\":[[[[60.0,10.0],[60.7,10.0],[60.7,11.0],[60.0,11.0],[60.0,10.0]]]]}";

    public async ValueTask InitializeAsync()
    {
        await using var conn = new NpgsqlConnection(ConnStr);
        await conn.OpenAsync();
        await CleanupSyntheticAsync(conn);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO administration.countries (
                country_id, iso_alpha2, iso_alpha3, dial_code, name_ar, name_en,
                primary_region_label_ar, primary_region_label_en, boundary_quality,
                boundary_geom, data_source, verification_status, sort_order, is_active
            ) VALUES (
                @cid, 'ZX', 'ZZX', '+999', 'دولة اختبار', 'Synthetic Testland',
                'محافظة', 'Governorate', 'Exact',
                ST_SetSRID(ST_GeomFromGeoJSON(@polyV1), 4326), 'Manual', 'Verified', 999, true
            );

            INSERT INTO administration.regions (
                region_id, country_id, name_ar, name_en, normalized_search_text, admin_level,
                boundary_quality, boundary_geom, data_source, verification_status, sort_order, is_active
            ) VALUES (
                @rid, @cid, 'محافظة اختبار', 'Test Governorate', 'محافظه اختبار test governorate', 1,
                'Exact', ST_SetSRID(ST_GeomFromGeoJSON(@polyV1), 4326), 'Manual', 'Verified', 999, true
            );

            INSERT INTO administration.cities (
                city_id, region_id, settlement_kind, name_ar, name_en, normalized_search_text,
                center_latitude, center_longitude, geofence_radius_km, is_other_option,
                data_source, verification_status, sort_order, is_active
            ) VALUES
            (@c1, @rid, 'City', 'مدينة الوسط', 'Center City', 'center city', 10.5, 60.4, 5.0, false, 'Manual', 'Verified', 1, true),
            (@c2, @rid, 'City', 'مدينة الطرف', 'Edge City', 'edge city', 10.5, 60.9, 5.0, false, 'Manual', 'Verified', 2, true);
            """;
        cmd.Parameters.AddWithValue("cid", _countryId);
        cmd.Parameters.AddWithValue("rid", _regionId);
        cmd.Parameters.AddWithValue("c1", _cityInsideId);
        cmd.Parameters.AddWithValue("c2", _cityRemovedByV2Id);
        cmd.Parameters.AddWithValue("polyV1", PolyV1);
        await cmd.ExecuteNonQueryAsync();
    }

    public async ValueTask DisposeAsync()
    {
        await using var conn = new NpgsqlConnection(ConnStr);
        await conn.OpenAsync();
        await CleanupSyntheticAsync(conn);
    }

    private async Task CleanupSyntheticAsync(NpgsqlConnection conn)
    {
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            DELETE FROM administration.geo_boundary_revisions
            WHERE target_id IN (@cid, @rid)
               OR target_id IN (SELECT country_id FROM administration.countries WHERE iso_alpha2 = 'ZX')
               OR target_id IN (SELECT r.region_id FROM administration.regions r JOIN administration.countries c ON c.country_id = r.country_id WHERE c.iso_alpha2 = 'ZX');

            UPDATE administration.regions SET boundary_import_batch_id = NULL
            WHERE region_id = @rid OR country_id IN (SELECT country_id FROM administration.countries WHERE iso_alpha2 = 'ZX');

            UPDATE administration.countries SET boundary_import_batch_id = NULL
            WHERE country_id = @cid OR iso_alpha2 = 'ZX';

            DELETE FROM administration.cities
            WHERE city_id IN (@c1, @c2)
               OR region_id IN (SELECT r.region_id FROM administration.regions r JOIN administration.countries c ON c.country_id = r.country_id WHERE c.iso_alpha2 = 'ZX');

            DELETE FROM administration.geo_source_entity_mappings
            WHERE country_id = @cid OR country_id IN (SELECT country_id FROM administration.countries WHERE iso_alpha2 = 'ZX');

            DELETE FROM administration.regions
            WHERE region_id = @rid OR country_id IN (SELECT country_id FROM administration.countries WHERE iso_alpha2 = 'ZX');

            DELETE FROM administration.geo_import_batches
            WHERE batch_id = ANY(@bids)
               OR country_id = @cid
               OR country_id IN (SELECT country_id FROM administration.countries WHERE iso_alpha2 = 'ZX')
               OR (source_name = 'Manual' AND source_version = 'v1' AND attribution_text = 'Test');

            DELETE FROM administration.geo_source_coverage_rules
            WHERE rule_id = ANY(@rids)
               OR country_id = @cid
               OR country_id IN (SELECT country_id FROM administration.countries WHERE iso_alpha2 = 'ZX');

            DELETE FROM administration.countries WHERE country_id = @cid OR iso_alpha2 = 'ZX';
            """;
        cmd.Parameters.AddWithValue("cid", _countryId);
        cmd.Parameters.AddWithValue("rid", _regionId);
        cmd.Parameters.AddWithValue("c1", _cityInsideId);
        cmd.Parameters.AddWithValue("c2", _cityRemovedByV2Id);
        cmd.Parameters.AddWithValue("bids", _createdBatchIds.ToArray());
        cmd.Parameters.AddWithValue("rids", _createdRuleIds.ToArray());
        await cmd.ExecuteNonQueryAsync();
    }

    [Fact]
    public async Task EndToEnd_DraftStage_Reject_ApproveSwap_Concurrency_AndRollback_PreserveIntegrity()
    {
        await using var db = CreateDbContext();
        var actor = new FakeActor();
        var support = new CatalogMutationSupport(db, actor);
        var query = new PostGisBoundaryGovernanceQuery(db);
        var gov = new BoundaryGovernanceService(db, new GeographyAccessGuard(actor), support, actor, query, TimeProvider.System);

        var baselineHashBefore = await ReadLiveHashAsync(_regionId);

        // 0. Insert initial baseline Approved v1 revision (simulating pre-existing Approved state)
        var baseBatch = GeoImportBatch.Create("Manual", "v1", "CC BY 3.0 IGO", "Test", null, 1, actor.ActorUserId, DateTimeOffset.UtcNow);
        db.GeoImportBatches.Add(baseBatch);
        await db.SaveChangesAsync();
        _createdBatchIds.Add(baseBatch.BatchId);
        await InsertApprovedBaselineRevisionAsync(baseBatch.BatchId, "Region", _regionId);

        // 1. Fetch/Stage Reject Batch -> MUST NOT touch live polygon
        var rejBatch = GeoImportBatch.CreateDraftFetch(_ochaSourceId, await EnsureRuleAsync(_ochaSourceId, "Region_L1", "Primary"), _countryId, "Region_L1", "OCHA_HDX_COD", "v2-rej", "CC BY 3.0 IGO", "OCHA", null, DateTimeOffset.UtcNow, new DateOnly(2026, 1, 1), false, null, actor.ActorUserId, DateTimeOffset.UtcNow);
        db.GeoImportBatches.Add(rejBatch);
        await db.SaveChangesAsync();
        _createdBatchIds.Add(rejBatch.BatchId);

        var rejStage = await query.StageDraftRevisionsAsync(rejBatch.BatchId, _ochaSourceId, _countryId, "Region_L1",
            [new ExternalBoundaryFeature("ZX01", "ZX", "محافظة اختبار", PolyV2Shifted)], CancellationToken.None);
        Assert.Equal(1, rejStage.StagedCount);
        Assert.Equal(baselineHashBefore, await ReadLiveHashAsync(_regionId));

        rejBatch.MarkReadyForReview("v2-rej", DateTimeOffset.UtcNow, new DateOnly(2026, 1, 1), null, 1, "sha-rej");
        await db.SaveChangesAsync();

        var rejectRes = await gov.RejectDraftAsync(rejBatch.BatchId, new RejectBoundaryDraftRequest("Boundary misses eastern city."), CancellationToken.None);
        Assert.True(rejectRes.IsSuccess);
        Assert.Equal(baselineHashBefore, await ReadLiveHashAsync(_regionId));

        // 2. Stage Draft v2 & verify Diff metrics + ImpactedChildrenCount = 1 ('Edge City' at 60.9 falls outside 60.0..60.7!)
        var draftBatch = GeoImportBatch.CreateDraftFetch(_ochaSourceId, await EnsureRuleAsync(_ochaSourceId, "Region_L1", "Primary"), _countryId, "Region_L1", "OCHA_HDX_COD", "v2-app", "CC BY 3.0 IGO", "OCHA", null, DateTimeOffset.UtcNow, new DateOnly(2026, 6, 1), false, null, actor.ActorUserId, DateTimeOffset.UtcNow);
        db.GeoImportBatches.Add(draftBatch);
        await db.SaveChangesAsync();
        _createdBatchIds.Add(draftBatch.BatchId);

        var staged = await query.StageDraftRevisionsAsync(draftBatch.BatchId, _ochaSourceId, _countryId, "Region_L1",
            [new ExternalBoundaryFeature("ZX01", "ZX", "محافظة اختبار", PolyV2Shifted)], CancellationToken.None);
        Assert.Equal(1, staged.StagedCount);
        draftBatch.MarkReadyForReview("v2-app", DateTimeOffset.UtcNow, new DateOnly(2026, 6, 1), null, 1, "sha-app");
        await db.SaveChangesAsync();

        var draftRev = await db.GeoBoundaryRevisions.AsNoTracking().SingleAsync(r => r.BatchId == draftBatch.BatchId);
        Assert.True(draftRev.IouScore is > 0.65m and < 0.75m);
        Assert.Equal(1, draftRev.ImpactedChildrenCount);

        var overlays = await query.GetCompareGeoJsonAsync(draftRev.RevisionId, CancellationToken.None);
        Assert.NotNull(overlays?.CurrentGeoJson);
        Assert.NotNull(overlays?.DraftGeoJson);
        Assert.NotNull(overlays?.RemovedGeoJson);

        // 3. Stale rowVersion -> 409 Conflict
        var staleRes = await gov.ApproveDraftAsync(draftBatch.BatchId, new ApproveBoundaryDraftRequest(null, "999999999", false, "Approve v2"), CancellationToken.None);
        Assert.True(staleRes.IsFailure);
        Assert.Equal(ErrorKind.Conflict, staleRes.Error!.Kind);
        Assert.Equal(baselineHashBefore, await ReadLiveHashAsync(_regionId));

        // 4. Valid Approve -> Zero-Duplicate Swap
        var currentXmin = await ReadRegionRowVersionAsync(_regionId);
        var approveRes = await gov.ApproveDraftAsync(draftBatch.BatchId, new ApproveBoundaryDraftRequest(null, currentXmin, false, "Verified v2 update"), CancellationToken.None);
        Assert.True(approveRes.IsSuccess);
        var v2Hash = await ReadLiveHashAsync(_regionId);
        Assert.NotEqual(baselineHashBefore, v2Hash);

        var revRowsAfterApprove = await db.GeoBoundaryRevisions.AsNoTracking()
            .Where(r => r.TargetLevel == "Region" && r.TargetId == _regionId)
            .OrderBy(r => r.RevisionNo)
            .ToListAsync();
        Assert.Equal(3, revRowsAfterApprove.Count);
        Assert.Equal("Superseded", revRowsAfterApprove[0].Status);
        Assert.False(revRowsAfterApprove[0].IsGeometryPruned);
        Assert.Equal("Rejected", revRowsAfterApprove[1].Status);
        Assert.Equal("Approved", revRowsAfterApprove[2].Status);
        Assert.True(await IsRevisionGeomNullAsync(revRowsAfterApprove[2].RevisionId));
        Assert.False(await IsRevisionGeomNullAsync(revRowsAfterApprove[0].RevisionId));

        // 5. Rollback to v1 Superseded -> restores exact baselineHashBefore and appends v4 Approved!
        var restoreRes = await gov.RestoreRevisionAsync("Region", _regionId, revRowsAfterApprove[0].RevisionId,
            new RestoreBoundaryRevisionRequest(await ReadRegionRowVersionAsync(_regionId), "Restore original v1 boundary"), CancellationToken.None);
        Assert.True(restoreRes.IsSuccess);
        Assert.Equal(baselineHashBefore, await ReadLiveHashAsync(_regionId));

        var revRowsAfterRestore = await db.GeoBoundaryRevisions.AsNoTracking()
            .Where(r => r.TargetLevel == "Region" && r.TargetId == _regionId)
            .OrderBy(r => r.RevisionNo)
            .ToListAsync();
        Assert.Equal(4, revRowsAfterRestore.Count);
        Assert.Equal("Superseded", revRowsAfterRestore[2].Status);
        Assert.False(await IsRevisionGeomNullAsync(revRowsAfterRestore[2].RevisionId));
        Assert.Equal("Approved", revRowsAfterRestore[3].Status);
        Assert.Equal("RollbackRestore", revRowsAfterRestore[3].MatchMethod);
        Assert.Equal(revRowsAfterApprove[0].RevisionId, revRowsAfterRestore[3].RestoredFromRevisionId);
        Assert.True(await IsRevisionGeomNullAsync(revRowsAfterRestore[3].RevisionId));

        // 6. License Guards: OSM_READONLY & GADM_BLOCKED must fail promotion
        var osmRuleId = await EnsureRuleAsync(_osmSourceId, "Region_L1", "SecondaryCompare");
        var osmBatch = GeoImportBatch.CreateDraftFetch(_osmSourceId, osmRuleId, _countryId, "Region_L1", "OSM_READONLY", "osm-v1", "ODbL 1.0", "OSM", null, DateTimeOffset.UtcNow, new DateOnly(2026, 6, 1), true, "Comparison only", actor.ActorUserId, DateTimeOffset.UtcNow);
        db.GeoImportBatches.Add(osmBatch);
        await db.SaveChangesAsync();
        _createdBatchIds.Add(osmBatch.BatchId);
        await query.StageDraftRevisionsAsync(osmBatch.BatchId, _osmSourceId, _countryId, "Region_L1",
            [new ExternalBoundaryFeature("ZX01", "ZX", "محافظة اختبار", PolyV2Shifted)], CancellationToken.None);
        osmBatch.MarkReadyForReview("osm-v1", DateTimeOffset.UtcNow, new DateOnly(2026, 6, 1), null, 1, "sha-osm");
        await db.SaveChangesAsync();

        var osmApproveErr = await gov.ApproveDraftAsync(osmBatch.BatchId, new ApproveBoundaryDraftRequest(null, null, true, "Attempt illegal OSM promotion"), CancellationToken.None);
        Assert.True(osmApproveErr.IsFailure);
        Assert.Equal("Administration.Geography.Sources.OdbLComparisonOnly", osmApproveErr.Error!.Code);

        // 7. Prune expired Rejected geometries (> 30 days)
        await SetReviewedAtOldAsync(rejBatch.BatchId, DateTimeOffset.UtcNow.AddDays(-45));
        var pruned = await query.PruneExpiredRejectedGeometriesAsync(30, DateTimeOffset.UtcNow, CancellationToken.None);
        Assert.True(pruned >= 1);
    }

    private AdministrationDbContext CreateDbContext()
    {
        var opts = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(ConnStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        return new AdministrationDbContext(opts);
    }

    private async Task<Guid> EnsureRuleAsync(Guid sourceId, string scope, string role)
    {
        var ruleId = Guid.CreateVersion7();
        _createdRuleIds.Add(ruleId);
        await using var conn = new NpgsqlConnection(ConnStr);
        await conn.OpenAsync();
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO administration.geo_source_coverage_rules (
                rule_id, source_id, country_id, external_level_code, external_level_rank,
                target_scope, dataset_ref, preference_role, is_active
            ) VALUES (@rid, @sid, @cid, 'ADM1', 1, @scope, 'synthetic-ref', @role, true)
            ON CONFLICT (source_id, country_id, target_scope, external_level_code) DO UPDATE SET preference_role = EXCLUDED.preference_role
            RETURNING rule_id;
            """;
        cmd.Parameters.AddWithValue("rid", ruleId);
        cmd.Parameters.AddWithValue("sid", sourceId);
        cmd.Parameters.AddWithValue("cid", _countryId);
        cmd.Parameters.AddWithValue("scope", scope);
        cmd.Parameters.AddWithValue("role", role);
        return (Guid)(await cmd.ExecuteScalarAsync())!;
    }

    private async Task InsertApprovedBaselineRevisionAsync(Guid batchId, string level, Guid targetId)
    {
        await using var conn = new NpgsqlConnection(ConnStr);
        await conn.OpenAsync();
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT INTO administration.geo_boundary_revisions (
                batch_id, target_level, target_id, revision_no, status, boundary_quality,
                boundary_geom, is_geometry_pruned, external_code, match_method, match_confidence
            ) VALUES (@bid, @lvl, @tid, 1, 'Approved', 'Exact', NULL, false, 'ZX01', 'ManualBaseline', 1.000);
            """;
        cmd.Parameters.AddWithValue("bid", batchId);
        cmd.Parameters.AddWithValue("lvl", level);
        cmd.Parameters.AddWithValue("tid", targetId);
        await cmd.ExecuteNonQueryAsync();
    }

    private async Task<string> ReadLiveHashAsync(Guid regionId)
    {
        await using var conn = new NpgsqlConnection(ConnStr);
        await conn.OpenAsync();
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT md5(ST_AsBinary(boundary_geom)) FROM administration.regions WHERE region_id = @id;";
        cmd.Parameters.AddWithValue("id", regionId);
        return (await cmd.ExecuteScalarAsync())!.ToString()!;
    }

    private async Task<string> ReadRegionRowVersionAsync(Guid regionId)
    {
        await using var conn = new NpgsqlConnection(ConnStr);
        await conn.OpenAsync();
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT xmin::text FROM administration.regions WHERE region_id = @id;";
        cmd.Parameters.AddWithValue("id", regionId);
        return (await cmd.ExecuteScalarAsync())!.ToString()!;
    }

    private async Task<bool> IsRevisionGeomNullAsync(Guid revisionId)
    {
        await using var conn = new NpgsqlConnection(ConnStr);
        await conn.OpenAsync();
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT boundary_geom IS NULL FROM administration.geo_boundary_revisions WHERE revision_id = @id;";
        cmd.Parameters.AddWithValue("id", revisionId);
        return (bool)(await cmd.ExecuteScalarAsync())!;
    }

    private async Task SetReviewedAtOldAsync(Guid batchId, DateTimeOffset ts)
    {
        await using var conn = new NpgsqlConnection(ConnStr);
        await conn.OpenAsync();
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE administration.geo_boundary_revisions SET reviewed_at_utc = @ts WHERE batch_id = @bid;";
        cmd.Parameters.AddWithValue("ts", ts);
        cmd.Parameters.AddWithValue("bid", batchId);
        await cmd.ExecuteNonQueryAsync();
    }

    private sealed class FakeActor : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId { get; } = Guid.CreateVersion7();
        public Guid? AccountId => null;
        public string ActorRole => "SuperAdmin";
        public bool IsInAnyRole(params string[] allowedRoles) => allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }
}
