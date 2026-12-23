using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;

/// <summary>Fetches external boundary datasets into isolated drafts and triggers PostGIS validation and matching.</summary>
internal sealed class BoundaryIngestionService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    ICurrentActorContext actorContext,
    IEnumerable<IGeoSourceAdapter> adapters,
    IBoundaryGovernanceQuery governanceQuery,
    TimeProvider timeProvider)
{
    private static readonly string[] ValidScopes = ["Country", "Region_L1", "Region_L2"];

    public async Task<Result<FetchBoundaryDraftResponse>> FetchDraftAsync(
        FetchBoundaryDraftRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<FetchBoundaryDraftResponse>.Failure(accessErr);
        }

        if (!ValidScopes.Contains(request.TargetScope, StringComparer.Ordinal))
        {
            return Result<FetchBoundaryDraftResponse>.Failure(
                new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Unprocessable));
        }

        var country = await db.Countries.AsNoTracking()
            .FirstOrDefaultAsync(c => c.CountryId == request.CountryId, ct);
        if (country is null)
        {
            return Result<FetchBoundaryDraftResponse>.Failure(
                new DomainError("Administration.Geography.Countries.NotFound", ErrorKind.NotFound));
        }

        var primaryResult = await FetchSingleSourceDraftAsync(
            country, request.TargetScope, request.SourceId, request.ScopeNotes, ct);
        if (primaryResult.IsFailure)
        {
            return Result<FetchBoundaryDraftResponse>.Failure(primaryResult.Error!);
        }

        Guid? compareBatchId = null;
        if (request.CompareSourceId.HasValue && request.CompareSourceId.Value != request.SourceId)
        {
            var compareNotes = $"Comparison benchmark alongside primary draft {primaryResult.Value.BatchId}.";
            var compareRes = await FetchSingleSourceDraftAsync(
                country, request.TargetScope, request.CompareSourceId.Value, compareNotes, ct);
            if (compareRes.IsSuccess)
            {
                compareBatchId = compareRes.Value.BatchId;
            }
        }

        var p = primaryResult.Value;
        return Result<FetchBoundaryDraftResponse>.Success(
            new FetchBoundaryDraftResponse(p.BatchId, p.Status, p.StagedCount, p.Unmatched, compareBatchId));
    }

    private async Task<Result<(Guid BatchId, string Status, int StagedCount, IReadOnlyList<string> Unmatched)>>
        FetchSingleSourceDraftAsync(
            Country country, string targetScope, Guid sourceId, string? scopeNotes, CancellationToken ct)
    {
        var source = await db.GeoSources.AsNoTracking()
            .FirstOrDefaultAsync(s => s.SourceId == sourceId && s.IsActive, ct);
        var rule = await db.GeoSourceCoverageRules.AsNoTracking()
            .FirstOrDefaultAsync(r => r.SourceId == sourceId
                && r.CountryId == country.CountryId
                && r.TargetScope == targetScope
                && r.IsActive, ct);

        if (source is null || rule is null)
        {
            return Result<(Guid, string, int, IReadOnlyList<string>)>.Failure(
                new DomainError("Administration.Geography.Sources.RuleNotFound", ErrorKind.NotFound));
        }

        var allowsCommercial = rule.AllowsCommercialOverride ?? source.AllowsCommercialUse;
        if (!allowsCommercial || rule.PreferenceRole == "Blocked")
        {
            return Result<(Guid, string, int, IReadOnlyList<string>)>.Failure(
                new DomainError("Administration.Geography.Sources.CommercialProhibited", ErrorKind.Unprocessable));
        }

        var adapter = adapters.FirstOrDefault(a =>
            string.Equals(a.AdapterKey, source.AdapterKey, StringComparison.OrdinalIgnoreCase));
        if (adapter is null)
        {
            return Result<(Guid, string, int, IReadOnlyList<string>)>.Failure(
                new DomainError("Administration.Geography.Sources.AdapterUnavailable", ErrorKind.Unprocessable));
        }

        var hasShareAlike = rule.HasShareAlikeOverride ?? source.HasShareAlike;
        var licenseCode = rule.LicenseCodeOverride ?? source.DefaultLicenseCode;
        var attribution = rule.AttributionOverride ?? source.AttributionTemplate;
        var legalRequired = hasShareAlike || rule.PreferenceRole == "Fallback";
        var legalNotes = hasShareAlike
            ? "Share-Alike (ODbL) source: comparison/review only unless legally cleared (Policy A)."
            : rule.Notes;

        var now = timeProvider.GetUtcNow();
        var batch = GeoImportBatch.CreateDraftFetch(
            source.SourceId, rule.RuleId, country.CountryId, targetScope,
            source.SourceCode, "Fetching...", licenseCode, attribution,
            scopeNotes, null, null, legalRequired, legalNotes,
            actorContext.ActorUserId, now);

        db.GeoImportBatches.Add(batch);
        await db.SaveChangesAsync(ct);

        var fetched = await adapter.FetchAsync(source, rule, country.IsoAlpha2, country.IsoAlpha3, ct);
        if (fetched.IsFailure)
        {
            batch.MarkValidationFailed(fetched.Error!.Code);
            await db.SaveChangesAsync(ct);
            return Result<(Guid, string, int, IReadOnlyList<string>)>.Failure(fetched.Error!);
        }

        var payload = fetched.Value!;
        var staged = await governanceQuery.StageDraftRevisionsAsync(
            batch.BatchId, source.SourceId, country.CountryId, targetScope, payload.Features, ct);

        var summary = staged.StagedCount > 0
            ? $"Staged {staged.StagedCount} polygon draft(s) from {source.SourceCode} ({payload.SourceVersion})."
            : $"No matching catalog entities staged from {source.SourceCode}.";

        if (staged.StagedCount == 0)
        {
            batch.MarkValidationFailed("NoMatchingEntitiesStaged");
            await db.SaveChangesAsync(ct);
            return Result<(Guid, string, int, IReadOnlyList<string>)>.Failure(
                new DomainError("Administration.Geography.Boundaries.NoEntitiesMatched", ErrorKind.Unprocessable));
        }

        batch.MarkReadyForReview(
            payload.SourceVersion,
            payload.PackageModifiedAtUtc,
            payload.GeometryAsOfDate,
            scopeNotes ?? payload.DatasetUrlUsed,
            staged.StagedCount,
            payload.PayloadSha256);

        await mutationSupport.BumpVersionAndAuditAsync(
            "COUNTRIES",
            "GeoImportBatch",
            batch.BatchId,
            "GEO_BOUNDARY_DRAFT_FETCHED",
            summary,
            null,
            new { batch.SourceName, payload.SourceVersion, payload.PackageModifiedAtUtc, payload.GeometryAsOfDate, staged.StagedCount },
            now,
            ct);
        await db.SaveChangesAsync(ct);

        return Result<(Guid, string, int, IReadOnlyList<string>)>.Success(
            (batch.BatchId, batch.Status, staged.StagedCount, staged.UnmatchedExternalFeatures));
    }
}
