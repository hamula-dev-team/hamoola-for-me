using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries.Sources;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;

internal sealed class CountryBoundaryIngestionService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    ICurrentActorContext actorContext,
    IEnumerable<IGeoCountryBoundarySourceAdapter> countryAdapters,
    IBoundaryGovernanceQuery governanceQuery,
    TimeProvider timeProvider)
{
    public async Task<Result<FetchBoundaryDraftResponse>> FetchCountryDraftAsync(
        FetchCountryBoundaryDraftRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
            return Result<FetchBoundaryDraftResponse>.Failure(accessErr);

        var country = await db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.CountryId == request.CountryId, ct);
        if (country is null)
            return Result<FetchBoundaryDraftResponse>.Failure(
                new DomainError("Administration.Geography.Countries.NotFound", ErrorKind.NotFound));

        var source = await db.GeoSources.AsNoTracking()
            .FirstOrDefaultAsync(s => s.SourceId == request.SourceId && s.IsActive, ct);
        if (source is null)
            return Result<FetchBoundaryDraftResponse>.Failure(
                new DomainError("Administration.Geography.Sources.RuleNotFound", ErrorKind.NotFound));
        var countryRule = await db.GeoSourceCoverageRules.AsNoTracking()
            .FirstOrDefaultAsync(r => r.SourceId == source.SourceId && r.CountryId == country.CountryId
                && r.TargetScope == "Country" && r.IsActive, ct);
        var allowsCommercial = countryRule?.AllowsCommercialOverride ?? source.AllowsCommercialUse;
        if (!allowsCommercial || countryRule?.PreferenceRole is "Blocked" or "SecondaryCompare")
            return Result<FetchBoundaryDraftResponse>.Failure(
                new DomainError("Administration.Geography.Sources.CommercialProhibited", ErrorKind.Unprocessable));

        var adapter = countryAdapters.FirstOrDefault(a =>
            string.Equals(a.AdapterKey, source.AdapterKey, StringComparison.OrdinalIgnoreCase));
        if (adapter is null)
            return Result<FetchBoundaryDraftResponse>.Failure(
                new DomainError("Administration.Geography.Sources.AdapterUnavailable", ErrorKind.Unprocessable));

        var now = timeProvider.GetUtcNow();
        var batch = GeoImportBatch.CreateDraftFetch(
            source.SourceId, countryRule?.RuleId, country.CountryId, "Country", source.SourceCode, "Fetching...",
            countryRule?.LicenseCodeOverride ?? source.DefaultLicenseCode,
            countryRule?.AttributionOverride ?? source.AttributionTemplate,
            countryRule?.Notes, null, null,
            countryRule?.HasShareAlikeOverride ?? source.HasShareAlike,
            countryRule?.HasShareAlikeOverride == true || (countryRule is null && source.HasShareAlike)
                ? "Registered source requires license review." : null,
            actorContext.ActorUserId, now);
        db.GeoImportBatches.Add(batch);
        await db.SaveChangesAsync(ct);

        var fetched = await adapter.FetchCountryBoundaryAsync(source, country.IsoAlpha2, country.IsoAlpha3, ct);
        if (fetched.IsFailure)
        {
            batch.MarkValidationFailed(fetched.Error!.Code);
            await db.SaveChangesAsync(ct);
            return Result<FetchBoundaryDraftResponse>.Failure(fetched.Error!);
        }

        var payload = fetched.Value!;
        var license = payload.LicenseCode ?? countryRule?.LicenseCodeOverride ?? source.DefaultLicenseCode;
        if (!AllowsCommercialUse(license))
        {
            batch.MarkValidationFailed("CommercialUseProhibitedByDatasetLicense");
            await db.SaveChangesAsync(ct);
            return Result<FetchBoundaryDraftResponse>.Failure(
                new DomainError("Administration.Geography.Sources.CommercialProhibited", ErrorKind.Unprocessable));
        }

        var configuredShareAlike = countryRule?.HasShareAlikeOverride ?? source.HasShareAlike;
        var shareAlike = IsShareAlikeLicense(license)
            || (countryRule is not null && configuredShareAlike)
            || (payload.LicenseCode is null && configuredShareAlike);
        var legalReviewReasons = new List<string>();
        if (shareAlike)
            legalReviewReasons.Add("Dataset license includes share-alike obligations and requires legal review before promotion.");
        if (countryRule?.PreferenceRole == "Fallback")
            legalReviewReasons.Add("Fallback source use requires legal review before promotion.");
        if (!IsKnownLicense(license))
            legalReviewReasons.Add("Dataset license was not recognized and requires legal review before promotion.");
        var legalReviewRequired = legalReviewReasons.Count > 0;
        var legalNotes = legalReviewRequired ? string.Join(" ", legalReviewReasons) : null;
        var staged = await governanceQuery.StageDraftRevisionsAsync(
            batch.BatchId, source.SourceId, country.CountryId, "Country", payload.Features, ct);
        if (staged.StagedCount == 0)
        {
            batch.MarkValidationFailed("NoMatchingEntitiesStaged");
            await db.SaveChangesAsync(ct);
            return Result<FetchBoundaryDraftResponse>.Failure(
                new DomainError("Administration.Geography.Boundaries.NoEntitiesMatched", ErrorKind.Unprocessable));
        }

        var attribution = ResolveAttribution(countryRule?.AttributionOverride, payload.AttributionText, source.AttributionTemplate);
        batch.MarkReadyForReview(payload.SourceVersion, payload.PackageModifiedAtUtc,
            payload.GeometryAsOfDate, payload.DatasetUrlUsed, staged.StagedCount, payload.PayloadSha256,
            license, attribution, legalReviewRequired, legalNotes);
        var summary = $"Staged country boundary for {country.IsoAlpha2} from {source.SourceCode} ({payload.SourceVersion}).";
        await mutationSupport.BumpVersionAndAuditAsync(
            "COUNTRIES", "GeoImportBatch", batch.BatchId, "GEO_BOUNDARY_DRAFT_FETCHED",
            summary, null, new { batch.SourceName, payload.SourceVersion, payload.GeometryAsOfDate,
                staged.StagedCount, batch.LicenseCode, batch.LegalReviewRequired }, now, ct);
        await db.SaveChangesAsync(ct);

        return Result<FetchBoundaryDraftResponse>.Success(new FetchBoundaryDraftResponse(
            batch.BatchId, batch.Status, staged.StagedCount, staged.UnmatchedExternalFeatures, null));
    }

    private static bool AllowsCommercialUse(string license)
    {
        return !license.Contains("NONCOMMERCIAL", StringComparison.OrdinalIgnoreCase)
            && !license.Contains("NON-COMMERCIAL", StringComparison.OrdinalIgnoreCase)
            && !license.Contains("BY-NC", StringComparison.OrdinalIgnoreCase)
            && !license.Contains("BY NC", StringComparison.OrdinalIgnoreCase);
    }

    private static bool IsShareAlikeLicense(string license)
        => license.Contains("ODbL", StringComparison.OrdinalIgnoreCase)
            || license.Contains("Share-Alike", StringComparison.OrdinalIgnoreCase)
            || license.Contains("Share Alike", StringComparison.OrdinalIgnoreCase)
            || license.Contains("BY-SA", StringComparison.OrdinalIgnoreCase)
            || license.Contains("BY SA", StringComparison.OrdinalIgnoreCase);

    private static bool IsKnownLicense(string license)
        => license.Contains("CC BY", StringComparison.OrdinalIgnoreCase)
            || license.Contains("CC-BY", StringComparison.OrdinalIgnoreCase)
            || license.Contains("CC0", StringComparison.OrdinalIgnoreCase)
            || license.Contains("Public Domain", StringComparison.OrdinalIgnoreCase)
            || license.Contains("ODbL", StringComparison.OrdinalIgnoreCase);

    private static string ResolveAttribution(string? ruleOverride, string? providerAttribution, string sourceAttribution)
    {
        if (string.IsNullOrWhiteSpace(ruleOverride)) return providerAttribution ?? sourceAttribution;
        if (string.IsNullOrWhiteSpace(providerAttribution)) return ruleOverride.Trim();

        var providerSpecific = providerAttribution.StartsWith(sourceAttribution, StringComparison.Ordinal)
            ? providerAttribution[sourceAttribution.Length..].Trim()
            : providerAttribution.Trim();
        return string.IsNullOrWhiteSpace(providerSpecific)
            ? ruleOverride.Trim()
            : $"{ruleOverride.Trim()} {providerSpecific}";
    }
}
