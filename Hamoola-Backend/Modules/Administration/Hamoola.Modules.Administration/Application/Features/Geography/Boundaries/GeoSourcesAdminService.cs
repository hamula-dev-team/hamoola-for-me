using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;

/// <summary>Manages source registry, coverage rules, draft queues, GeoJSON diffs, and entity revision histories.</summary>
internal sealed class GeoSourcesAdminService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    IBoundaryGovernanceQuery governanceQuery,
    TimeProvider timeProvider)
{
    private static readonly string[] ValidRoles = ["Primary", "SecondaryCompare", "Fallback", "Blocked"];

    public async Task<Result<GeoSourcesOverviewDto>> GetSourcesOverviewAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr) return Result<GeoSourcesOverviewDto>.Failure(accessErr);

        var sources = await db.GeoSources.AsNoTracking()
            .OrderBy(s => s.TrustTier).ThenBy(s => s.SourceCode)
            .Select(s => new GeoSourceDto(
                s.SourceId, s.SourceCode, s.NameAr, s.NameEn, s.ProducerName, s.OfficialUrl,
                s.AdapterKey, s.DataCategory, s.DefaultLicenseCode, s.LicenseUrl,
                s.AllowsCommercialUse, s.HasShareAlike, s.AttributionTemplate, s.TrustTier, s.IsActive))
            .ToListAsync(ct);

        var rules = await (
            from r in db.GeoSourceCoverageRules.AsNoTracking()
            join s in db.GeoSources.AsNoTracking() on r.SourceId equals s.SourceId
            join c in db.Countries.AsNoTracking() on r.CountryId equals c.CountryId
            orderby c.SortOrder, r.ExternalLevelRank, r.PreferenceRole
            select new GeoSourceCoverageRuleDto(
                r.RuleId, r.SourceId, s.SourceCode, s.NameAr, s.NameEn,
                r.CountryId, c.IsoAlpha2, c.NameAr, c.NameEn,
                r.ExternalLevelCode, r.ExternalLevelRank, r.TargetScope, r.DatasetRef, r.PreferenceRole,
                r.LicenseCodeOverride ?? s.DefaultLicenseCode,
                r.AllowsCommercialOverride ?? s.AllowsCommercialUse,
                r.HasShareAlikeOverride ?? s.HasShareAlike,
                r.AttributionOverride ?? s.AttributionTemplate,
                r.Notes, r.IsActive))
            .ToListAsync(ct);

        return Result<GeoSourcesOverviewDto>.Success(new GeoSourcesOverviewDto(sources, rules));
    }

    public async Task<Result<GeoSourceCoverageRuleDto>> UpdateCoverageRuleAsync(
        Guid sourceId, Guid ruleId, UpdateCoverageRuleRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr) return Result<GeoSourceCoverageRuleDto>.Failure(accessErr);
        if (!ValidRoles.Contains(request.PreferenceRole, StringComparer.Ordinal))
        {
            return Result<GeoSourceCoverageRuleDto>.Failure(
                new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Unprocessable));
        }

        var rule = await db.GeoSourceCoverageRules.FirstOrDefaultAsync(r => r.RuleId == ruleId && r.SourceId == sourceId, ct);
        var source = await db.GeoSources.AsNoTracking().FirstOrDefaultAsync(s => s.SourceId == sourceId, ct);
        var country = rule is null ? null : await db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.CountryId == rule.CountryId, ct);
        if (rule is null || source is null || country is null)
        {
            return Result<GeoSourceCoverageRuleDto>.Failure(
                new DomainError("Administration.Geography.Sources.RuleNotFound", ErrorKind.NotFound));
        }

        var allowsCommercial = rule.AllowsCommercialOverride ?? source.AllowsCommercialUse;
        var hasShareAlike = rule.HasShareAlikeOverride ?? source.HasShareAlike;
        if (!allowsCommercial && request.PreferenceRole != "Blocked")
        {
            return Result<GeoSourceCoverageRuleDto>.Failure(
                new DomainError("Administration.Geography.Sources.CommercialProhibited", ErrorKind.Unprocessable));
        }

        if (hasShareAlike && request.PreferenceRole == "Primary" && rule.TargetScope is "Country" or "Region_L1" or "Region_L2")
        {
            return Result<GeoSourceCoverageRuleDto>.Failure(
                new DomainError("Administration.Geography.Sources.OdbLPrimaryBlocked", ErrorKind.Unprocessable));
        }

        var now = timeProvider.GetUtcNow();
        rule.UpdateRule(request.PreferenceRole, request.AttributionOverride, request.Notes, request.IsActive, now);
        await mutationSupport.BumpVersionAndAuditAsync(
            "COUNTRIES",
            "GeoSourceCoverageRule",
            rule.RuleId,
            "GEO_COVERAGE_RULE_UPDATED",
            $"Updated coverage rule for {country.IsoAlpha2} / {rule.TargetScope} ({source.SourceCode}) to {request.PreferenceRole}.",
            null,
            new { rule.PreferenceRole, rule.IsActive, rule.AttributionOverride, rule.Notes },
            now,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException pg &&
            (pg.SqlState == PostgresErrorCodes.UniqueViolation || pg.SqlState == PostgresErrorCodes.RaiseException))
        {
            return Result<GeoSourceCoverageRuleDto>.Failure(
                new DomainError("Administration.Geography.Sources.RuleConflict", ErrorKind.Conflict));
        }

        return Result<GeoSourceCoverageRuleDto>.Success(new GeoSourceCoverageRuleDto(
            rule.RuleId, rule.SourceId, source.SourceCode, source.NameAr, source.NameEn,
            rule.CountryId, country.IsoAlpha2, country.NameAr, country.NameEn,
            rule.ExternalLevelCode, rule.ExternalLevelRank, rule.TargetScope, rule.DatasetRef, rule.PreferenceRole,
            rule.LicenseCodeOverride ?? source.DefaultLicenseCode, allowsCommercial, hasShareAlike,
            rule.AttributionOverride ?? source.AttributionTemplate, rule.Notes, rule.IsActive));
    }

    public async Task<Result<IReadOnlyList<BoundaryDraftBatchSummaryDto>>> ListDraftBatchesAsync(
        Guid? countryId, string? status, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr) return Result<IReadOnlyList<BoundaryDraftBatchSummaryDto>>.Failure(accessErr);

        var query = db.GeoImportBatches.AsNoTracking().Where(b => b.SourceId != null);
        if (countryId.HasValue) query = query.Where(b => b.CountryId == countryId.Value);
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(b => b.Status == status.Trim());

        var rows = await query.OrderByDescending(b => b.ImportedAtUtc).Take(50)
            .Select(b => new BoundaryDraftBatchSummaryDto(
                b.BatchId, b.SourceId, b.SourceName, b.SourceVersion, b.CountryId, b.TargetScope,
                b.Status, b.LicenseCode, b.LegalReviewRequired, b.LegalReviewNotes,
                b.PackageModifiedAtUtc, b.GeometryAsOfDate, b.RecordsAffectedCount,
                b.ImportedAtUtc, b.ApprovedAtUtc, b.RejectionReason))
            .ToListAsync(ct);

        return Result<IReadOnlyList<BoundaryDraftBatchSummaryDto>>.Success(rows);
    }

    public async Task<Result<BoundaryDraftDetailDto>> GetDraftDetailAsync(Guid batchId, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr) return Result<BoundaryDraftDetailDto>.Failure(accessErr);

        var batch = await db.GeoImportBatches.AsNoTracking()
            .Where(b => b.BatchId == batchId)
            .Select(b => new BoundaryDraftBatchSummaryDto(
                b.BatchId, b.SourceId, b.SourceName, b.SourceVersion, b.CountryId, b.TargetScope,
                b.Status, b.LicenseCode, b.LegalReviewRequired, b.LegalReviewNotes,
                b.PackageModifiedAtUtc, b.GeometryAsOfDate, b.RecordsAffectedCount,
                b.ImportedAtUtc, b.ApprovedAtUtc, b.RejectionReason))
            .FirstOrDefaultAsync(ct);

        if (batch is null) return Result<BoundaryDraftDetailDto>.Failure(new DomainError("Administration.Geography.Boundaries.BatchNotFound", ErrorKind.NotFound));

        var revisions = await (
            from rev in db.GeoBoundaryRevisions.AsNoTracking().Where(r => r.BatchId == batchId)
            join c in db.Countries.AsNoTracking() on new { L = rev.TargetLevel, Id = rev.TargetId } equals new { L = "Country", Id = c.CountryId } into cj
            from c in cj.DefaultIfEmpty()
            join rg in db.Regions.AsNoTracking() on new { L = rev.TargetLevel, Id = rev.TargetId } equals new { L = "Region", Id = rg.RegionId } into rj
            from rg in rj.DefaultIfEmpty()
            orderby rev.ImpactedChildrenCount descending, rev.IouScore
            select new BoundaryDraftRevisionItemDto(
                rev.RevisionId, rev.TargetLevel, rev.TargetId,
                c != null ? c.NameAr : rg != null ? rg.NameAr : rev.ExternalName ?? rev.ExternalCode ?? "",
                c != null ? c.NameEn : rg != null ? rg.NameEn : rev.ExternalName ?? rev.ExternalCode ?? "",
                rev.RevisionNo, rev.Status, rev.BoundaryQuality, rev.ExternalCode, rev.ExternalName,
                rev.MatchMethod, rev.MatchConfidence, rev.IouScore, rev.SymDiffAreaKm2,
                rev.HausdorffDistanceM, rev.ImpactedChildrenCount, rev.IsValidGeom, rev.ValidationSummary,
                c != null ? c.RowVersion.ToString() : rg != null ? rg.RowVersion.ToString() : null))
            .ToListAsync(ct);

        return Result<BoundaryDraftDetailDto>.Success(new BoundaryDraftDetailDto(batch, revisions));
    }

    public async Task<Result<RevisionCompareGeoJsonDto>> GetRevisionCompareAsync(Guid revisionId, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr) return Result<RevisionCompareGeoJsonDto>.Failure(accessErr);
        var dto = await governanceQuery.GetCompareGeoJsonAsync(revisionId, ct);
        return dto is null
            ? Result<RevisionCompareGeoJsonDto>.Failure(new DomainError("Administration.Geography.Boundaries.RevisionNotFound", ErrorKind.NotFound))
            : Result<RevisionCompareGeoJsonDto>.Success(dto);
    }

    public async Task<Result<IReadOnlyList<BoundaryRevisionHistoryDto>>> ListEntityRevisionsAsync(
        string targetLevel, Guid targetId, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr) return Result<IReadOnlyList<BoundaryRevisionHistoryDto>>.Failure(accessErr);

        string targetRowVersion = targetLevel == "Country"
            ? (await db.Countries.AsNoTracking().Where(c => c.CountryId == targetId).Select(c => c.RowVersion.ToString()).FirstOrDefaultAsync(ct)) ?? ""
            : (await db.Regions.AsNoTracking().Where(r => r.RegionId == targetId).Select(r => r.RowVersion.ToString()).FirstOrDefaultAsync(ct)) ?? "";

        var items = await (
            from rev in db.GeoBoundaryRevisions.AsNoTracking()
            join b in db.GeoImportBatches.AsNoTracking() on rev.BatchId equals b.BatchId
            where rev.TargetLevel == targetLevel && rev.TargetId == targetId
            orderby rev.RevisionNo descending
            select new BoundaryRevisionHistoryDto(
                rev.RevisionId, rev.BatchId, rev.TargetLevel, rev.TargetId, rev.RevisionNo,
                rev.Status, rev.BoundaryQuality, b.SourceName, b.SourceVersion, b.LicenseCode,
                b.GeometryAsOfDate, rev.ExternalCode, rev.MatchMethod, rev.IouScore, rev.SymDiffAreaKm2,
                rev.RestoredFromRevisionId, rev.IsGeometryPruned,
                rev.Status == "Superseded" && !rev.IsGeometryPruned,
                rev.ReviewedAtUtc, rev.ReviewNote, targetRowVersion))
            .ToListAsync(ct);

        return Result<IReadOnlyList<BoundaryRevisionHistoryDto>>.Success(items);
    }
}
