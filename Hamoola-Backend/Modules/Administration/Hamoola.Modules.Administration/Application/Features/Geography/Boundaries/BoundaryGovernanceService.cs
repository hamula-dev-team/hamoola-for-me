using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;

/// <summary>Enforces ODbL/commercial licensing gates, explicit supervisor approval/rejection, and append-only rollback.</summary>
internal sealed class BoundaryGovernanceService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    ICurrentActorContext actorContext,
    IBoundaryGovernanceQuery governanceQuery,
    TimeProvider timeProvider)
{
    private const int MinReasonLength = 5;

    public async Task<Result<int>> ApproveDraftAsync(
        Guid batchId,
        ApproveBoundaryDraftRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr) return Result<int>.Failure(accessErr);
        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < MinReasonLength)
        {
            return Result<int>.Failure(new DomainError("Administration.Geography.Boundaries.ReasonRequired", ErrorKind.Unprocessable));
        }

        var batch = await db.GeoImportBatches.FirstOrDefaultAsync(b => b.BatchId == batchId, ct);
        if (batch is null) return Result<int>.Failure(new DomainError("Administration.Geography.Boundaries.BatchNotFound", ErrorKind.NotFound));

        if (batch.Status is not ("ReadyForReview" or "PartiallyApproved"))
        {
            return Result<int>.Failure(new DomainError("Administration.Geography.Boundaries.BatchNotReviewable", ErrorKind.Conflict));
        }

        var gateError = await ValidateLivePromotionLicenseAsync(batch.SourceId, batch.CoverageRuleId, batch.LegalReviewRequired, request.ConfirmLegalException, ct);
        if (gateError is not null)
        {
            return Result<int>.Failure(gateError);
        }

        var now = timeProvider.GetUtcNow();
        var swapResult = await governanceQuery.ApproveRevisionsAsync(
            batchId, request.RevisionIds, request.ExpectedTargetRowVersion, request.Reason, actorContext.ActorUserId, now, ct);
        if (swapResult.IsFailure)
        {
            return swapResult;
        }

        var hasRemainingDrafts = await db.GeoBoundaryRevisions.AsNoTracking()
            .AnyAsync(r => r.BatchId == batchId && r.Status == "Draft", ct);
        var approvedTotal = await db.GeoBoundaryRevisions.AsNoTracking()
            .CountAsync(r => r.BatchId == batchId && r.Status == "Approved", ct);

        batch.MarkApproved(hasRemainingDrafts, approvedTotal, actorContext.ActorUserId, now);
        await BumpGeoVersionsAndAuditAsync(
            batchId,
            "GEO_BOUNDARY_DRAFT_APPROVED",
            $"Approved {swapResult.Value} boundary revision(s) from batch {batch.SourceName} ({batch.SourceVersion}).",
            request.Reason,
            new { batch.BatchId, swapResult.Value, partial = hasRemainingDrafts },
            now,
            ct);

        await db.SaveChangesAsync(ct);
        return swapResult;
    }

    public async Task<Result<int>> RejectDraftAsync(
        Guid batchId,
        RejectBoundaryDraftRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr) return Result<int>.Failure(accessErr);
        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < MinReasonLength)
        {
            return Result<int>.Failure(new DomainError("Administration.Geography.Boundaries.ReasonRequired", ErrorKind.Unprocessable));
        }

        var batch = await db.GeoImportBatches.FirstOrDefaultAsync(b => b.BatchId == batchId, ct);
        if (batch is null) return Result<int>.Failure(new DomainError("Administration.Geography.Boundaries.BatchNotFound", ErrorKind.NotFound));

        if (batch.Status is not ("ReadyForReview" or "PartiallyApproved"))
        {
            return Result<int>.Failure(new DomainError("Administration.Geography.Boundaries.BatchNotReviewable", ErrorKind.Conflict));
        }

        var now = timeProvider.GetUtcNow();
        var rejected = await governanceQuery.RejectBatchAsync(batchId, request.Reason, actorContext.ActorUserId, now, ct);
        if (rejected.IsFailure) return rejected;

        batch.MarkRejected(request.Reason, actorContext.ActorUserId, now);
        await mutationSupport.BumpVersionAndAuditAsync(
            "COUNTRIES",
            "GeoImportBatch",
            batchId,
            "GEO_BOUNDARY_DRAFT_REJECTED",
            $"Rejected draft batch {batch.SourceName} without modifying production boundaries.",
            null,
            new { batch.BatchId, RejectedCount = rejected.Value },
            now,
            ct,
            request.Reason);

        await db.SaveChangesAsync(ct);
        return rejected;
    }

    public async Task<Result<Guid>> RestoreRevisionAsync(
        string targetLevel,
        Guid targetId,
        Guid revisionId,
        RestoreBoundaryRevisionRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr) return Result<Guid>.Failure(accessErr);
        if (targetLevel is not ("Country" or "Region"))
        {
            return Result<Guid>.Failure(new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Unprocessable));
        }
        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < MinReasonLength)
        {
            return Result<Guid>.Failure(new DomainError("Administration.Geography.Boundaries.ReasonRequired", ErrorKind.Unprocessable));
        }

        var sourceBatch = await (
            from rev in db.GeoBoundaryRevisions.AsNoTracking()
            join b in db.GeoImportBatches.AsNoTracking() on rev.BatchId equals b.BatchId
            where rev.RevisionId == revisionId && rev.TargetLevel == targetLevel && rev.TargetId == targetId
            select b)
            .FirstOrDefaultAsync(ct);
        if (sourceBatch is null)
        {
            return Result<Guid>.Failure(new DomainError("Administration.Geography.Boundaries.RevisionNotFound", ErrorKind.NotFound));
        }

        var licenseErr = await ValidateLivePromotionLicenseAsync(sourceBatch.SourceId, sourceBatch.CoverageRuleId, false, true, ct);
        if (licenseErr is not null)
        {
            return Result<Guid>.Failure(licenseErr);
        }

        var now = timeProvider.GetUtcNow();
        var restoreResult = await governanceQuery.RestoreRevisionAsync(
            targetLevel, targetId, revisionId, request.ExpectedTargetRowVersion, request.Reason, actorContext.ActorUserId, now, ct);
        if (restoreResult.IsFailure) return restoreResult;

        await BumpGeoVersionsAndAuditAsync(
            revisionId,
            "GEO_BOUNDARY_REVISION_RESTORED",
            $"Restored {targetLevel} {targetId} boundary to revision {revisionId}.",
            request.Reason,
            new { TargetLevel = targetLevel, TargetId = targetId, RestoredFrom = revisionId, NewRevisionId = restoreResult.Value },
            now,
            ct);

        await db.SaveChangesAsync(ct);
        return restoreResult;
    }

    private async Task<DomainError?> ValidateLivePromotionLicenseAsync(
        Guid? sourceId, Guid? ruleId, bool batchLegalRequired, bool confirmLegalException, CancellationToken ct)
    {
        if (!sourceId.HasValue) return null;

        var source = await db.GeoSources.AsNoTracking().FirstOrDefaultAsync(s => s.SourceId == sourceId.Value, ct);
        var rule = ruleId.HasValue
            ? await db.GeoSourceCoverageRules.AsNoTracking().FirstOrDefaultAsync(r => r.RuleId == ruleId.Value, ct)
            : null;

        var allowsCommercial = rule?.AllowsCommercialOverride ?? source?.AllowsCommercialUse ?? false;
        if (!allowsCommercial || rule?.PreferenceRole == "Blocked")
        {
            return new DomainError("Administration.Geography.Sources.CommercialProhibited", ErrorKind.Unprocessable);
        }

        if (rule?.PreferenceRole == "SecondaryCompare" || source?.SourceCode == "OSM_READONLY")
        {
            return new DomainError("Administration.Geography.Sources.OdbLComparisonOnly", ErrorKind.Unprocessable);
        }

        if (batchLegalRequired && !confirmLegalException)
        {
            return new DomainError("Administration.Geography.Sources.LegalReviewRequired", ErrorKind.Unprocessable);
        }

        return null;
    }

    private async Task BumpGeoVersionsAndAuditAsync(
        Guid entityId, string actionCode, string summary, string reason, object payload, DateTimeOffset now, CancellationToken ct)
    {
        await mutationSupport.BumpCatalogVersionOnlyAsync("REGIONS", now, ct);
        await mutationSupport.BumpVersionAndAuditAsync(
            "COUNTRIES", "GeoBoundaryRevision", entityId, actionCode, summary, null, payload, now, ct, reason);
    }
}
