using System.IO.Compression;
using System.Text;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Spatial;
using Hamoola.Modules.Administration.Domain.Geography;
using Hamoola.Modules.Administration.Infrastructure.ExternalSources;
using Xunit;

namespace Hamoola.UnitTests.Geography;

public sealed class BoundaryGovernanceUnitTests
{
    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 18, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void GeoJsonFeatureExtractor_ExtractsFeaturesFromRawJsonAndZipArchive()
    {
        const string geoJson = """
            {
              "type": "FeatureCollection",
              "features": [
                {
                  "type": "Feature",
                  "properties": { "adm1_pcode": "YE11", "adm0_pcode": "YE", "adm1_ar": "صنعاء" },
                  "geometry": { "type": "Polygon", "coordinates": [[[44.0, 15.0], [44.5, 15.0], [44.5, 15.5], [44.0, 15.5], [44.0, 15.0]]] }
                },
                {
                  "type": "Feature",
                  "properties": { "adm1_pcode": "YE99", "adm1_en": "PointIgnored" },
                  "geometry": { "type": "Point", "coordinates": [44.2, 15.2] }
                }
              ]
            }
            """;

        var rawBytes = Encoding.UTF8.GetBytes(geoJson);
        var (rawFeatures, rawSha) = GeoJsonFeatureExtractor.Extract(rawBytes, "ADM1", "YEM");

        Assert.Single(rawFeatures);
        Assert.Equal("YE11", rawFeatures[0].ExternalCode);
        Assert.Equal("YE", rawFeatures[0].ExternalParentCode);
        Assert.Equal("صنعاء", rawFeatures[0].ExternalName);
        Assert.Equal(64, rawSha.Length);

        using var ms = new MemoryStream();
        using (var zip = new ZipArchive(ms, ZipArchiveMode.Create, leaveOpen: true))
        {
            var entry = zip.CreateEntry("yem_adm1.geojson");
            using var entryStream = entry.Open();
            entryStream.Write(rawBytes);
        }

        var (zipFeatures, zipSha) = GeoJsonFeatureExtractor.Extract(ms.ToArray(), "ADM1", "YEM");
        Assert.Single(zipFeatures);
        Assert.Equal("YE11", zipFeatures[0].ExternalCode);
        Assert.NotEqual(rawSha, zipSha);
    }

    [Fact]
    public void GeoImportBatch_DraftLifecycleTransitions_TrackDatesApprovalAndRejection()
    {
        var sourceId = Guid.CreateVersion7();
        var ruleId = Guid.CreateVersion7();
        var countryId = Guid.CreateVersion7();
        var actorId = Guid.CreateVersion7();

        var batch = GeoImportBatch.CreateDraftFetch(
            sourceId, ruleId, countryId, "Region_L1",
            "OCHA_HDX_COD", "Fetching...", "CC BY 3.0 IGO",
            "OCHA / HDX", "Initial scope", null, null,
            false, null, actorId, FixedNowUtc);

        Assert.Equal("Fetching", batch.Status);

        var pkgDate = FixedNowUtc.AddDays(-2);
        var geomDate = new DateOnly(2023, 10, 9);
        batch.MarkReadyForReview("cod-ab-yem (2026-12-08)", pkgDate, geomDate, null, 22, "abc123");

        Assert.Equal("ReadyForReview", batch.Status);
        Assert.Equal(22, batch.RecordsAffectedCount);
        Assert.Equal(geomDate, batch.GeometryAsOfDate);
        Assert.Equal(pkgDate, batch.PackageModifiedAtUtc);

        batch.MarkApproved(partial: true, approvedCount: 5, actorId, FixedNowUtc.AddHours(1));
        Assert.Equal("PartiallyApproved", batch.Status);
        Assert.Equal(5, batch.RecordsAffectedCount);

        batch.MarkRejected("Geometry distortion near coast.", actorId, FixedNowUtc.AddHours(2));
        Assert.Equal("Rejected", batch.Status);
        Assert.Equal("Geometry distortion near coast.", batch.RejectionReason);
    }

    [Fact]
    public void GeoImportBatch_MarkReadyForReview_WhenRuntimeLicenseClearsLegalReview_ClearsInitialReviewNote()
    {
        var batch = GeoImportBatch.CreateDraftFetch(
            Guid.CreateVersion7(), null, Guid.CreateVersion7(), "Country",
            "GEOBOUNDARIES_V6", "Fetching...", "Unknown", "Default attribution", null,
            null, null, true, "Initial source metadata requires legal review.", null, FixedNowUtc);

        batch.MarkReadyForReview("AZE-ADM0-2021", null, new DateOnly(2021, 1, 1), null, 1, "hash",
            "CC BY 4.0", "Provider attribution", legalReviewRequired: false);

        Assert.False(batch.LegalReviewRequired);
        Assert.Null(batch.LegalReviewNotes);
    }

    [Fact]
    public async Task SpatialToolsService_ImportBoundaryAsync_AlwaysReturnsDirectOverwriteConflict()
    {
        var svc = new SpatialToolsService(
            db: null!,
            accessGuard: new GeographyAccessGuard(new FakeActorContext("SuperAdmin")),
            spatialQuery: null!,
            localizer: null!);

        var res = await svc.ImportBoundaryAsync(
            new BoundaryImportRequest("Country", Guid.CreateVersion7(), "{}", "Exact", "OCHA", "v1", "CC BY 3.0 IGO", "attr", null),
            CancellationToken.None);

        Assert.True(res.IsFailure);
        Assert.Equal("Administration.Geography.Boundaries.DirectOverwriteDisabled", res.Error!.Code);
        Assert.Equal(ErrorKind.Conflict, res.Error.Kind);
    }

    private sealed class FakeActorContext(string role) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId { get; } = Guid.CreateVersion7();
        public Guid? AccountId => null;
        public string ActorRole { get; } = role;
        public bool IsInAnyRole(params string[] allowedRoles) => allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }
}
