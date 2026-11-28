using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class TransportOfficeGovernanceCoordinator(
    UserManagementDbContext dbContext) : ITransportOfficeGovernanceCoordinator
{
    public Task<TransportOfficeGovernanceResult> SuspendActivityAsync(
        TransportOfficeActivityGovernanceRequest request,
        CancellationToken cancellationToken = default) =>
        SetGovernanceStatusAsync(request, TransportOfficeAuthorizationStatus.Suspended, cancellationToken);

    public Task<TransportOfficeGovernanceResult> RevokeActivityAsync(
        TransportOfficeActivityGovernanceRequest request,
        CancellationToken cancellationToken = default) =>
        SetGovernanceStatusAsync(request, TransportOfficeAuthorizationStatus.Revoked, cancellationToken);

    public async Task<TransportOfficeGovernanceResult> ReactivateActivityAsync(
        TransportOfficeActivityGovernanceRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!Enum.TryParse<TransportOfficeActivityKind>(request.ActivityKind, true, out var kind))
        {
            return new TransportOfficeGovernanceResult(false, 400, "INVALID_ACTIVITY_KIND", "Invalid activity kind.");
        }

        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            return new TransportOfficeGovernanceResult(false, 400, "REASON_REQUIRED", "Reason is required.");
        }

        var profile = await dbContext.UserProfiles
            .Include(p => p.TransportOfficeProfile)
                .ThenInclude(o => o!.ActivityAuthorizations)
            .FirstOrDefaultAsync(p => p.Id == request.UserProfileId, cancellationToken);

        var office = profile?.TransportOfficeProfile;
        var auth = office?.ActivityAuthorizations.FirstOrDefault(a => a.ActivityKind == kind);
        if (profile is null || office is null || auth is null)
        {
            return new TransportOfficeGovernanceResult(false, 404, "ACTIVITY_NOT_FOUND", "Transport office activity authorization not found.");
        }

        if (!auth.CurrentApprovedVersionId.HasValue)
        {
            return new TransportOfficeGovernanceResult(false, 409, "NO_APPROVED_VERSION", "Cannot reactivate an activity that has no approved license version.");
        }

        auth.AuthorizationStatus = TransportOfficeAuthorizationStatus.Approved;
        auth.GovernanceReason = request.Reason.Trim();
        auth.GovernanceAdminId = request.AdminUserId;
        auth.GovernanceUpdatedAtUtc = request.OccurredAtUtc;
        auth.ConcurrencyVersion++;
        auth.UpdatedAtUtc = request.OccurredAtUtc;

        if (profile.IsIdentityApproved && office.IsFoundationApproved && profile.VerificationStatus != "Verified")
        {
            profile.VerificationStatus = "Verified";
            profile.VerifiedVersion = profile.VerifiedVersion == 0 ? 1 : profile.VerifiedVersion;
            profile.UpdatedAtUtc = request.OccurredAtUtc;
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return new TransportOfficeGovernanceResult(
            true, 200, null, null, auth.Id, auth.AuthorizationStatus.ToString(),
            auth.LastReviewedFoundationSnapshotId, auth.LastReviewedFoundationVersion);
    }

    public async Task<TransportOfficeGovernanceResult> ResolveFoundationChangeReviewAsync(
        ResolveFoundationChangeReviewRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!Enum.TryParse<TransportOfficeActivityKind>(request.ActivityKind, true, out var kind))
        {
            return new TransportOfficeGovernanceResult(false, 400, "INVALID_ACTIVITY_KIND", "Invalid activity kind.");
        }

        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            return new TransportOfficeGovernanceResult(false, 400, "REASON_REQUIRED", "Resolution reason is required.");
        }

        var office = await dbContext.TransportOfficeProfiles
            .Include(o => o.ActivityAuthorizations)
            .FirstOrDefaultAsync(o => o.UserProfileId == request.UserProfileId, cancellationToken);

        var auth = office?.ActivityAuthorizations.FirstOrDefault(a => a.ActivityKind == kind);
        if (office is null || auth is null)
        {
            return new TransportOfficeGovernanceResult(false, 404, "ACTIVITY_NOT_FOUND", "Transport office activity authorization not found.");
        }

        if (request.ResolutionAction.Equals("AcknowledgeAndKeepActive", StringComparison.OrdinalIgnoreCase))
        {
            // Update LastReviewedFoundationSnapshotId/Version ONLY; never touch SubmittedAgainstFoundationSnapshotId/Version on LicenseVersion
            auth.FoundationChangeReviewRecommended = false;
            auth.LastReviewedFoundationSnapshotId = office.ApprovedFoundationSnapshotId;
            auth.LastReviewedFoundationVersion = office.FoundationVerifiedVersion;
            auth.GovernanceReason = request.Reason.Trim();
            auth.GovernanceAdminId = request.AdminUserId;
            auth.GovernanceUpdatedAtUtc = request.OccurredAtUtc;
            auth.ConcurrencyVersion++;
            auth.UpdatedAtUtc = request.OccurredAtUtc;
        }
        else if (request.ResolutionAction.Equals("RequireLicenseUpdateOrSuspend", StringComparison.OrdinalIgnoreCase))
        {
            auth.FoundationChangeReviewRecommended = false;
            auth.AuthorizationStatus = TransportOfficeAuthorizationStatus.Suspended;
            auth.GovernanceReason = request.Reason.Trim();
            auth.GovernanceAdminId = request.AdminUserId;
            auth.GovernanceUpdatedAtUtc = request.OccurredAtUtc;
            auth.ConcurrencyVersion++;
            auth.UpdatedAtUtc = request.OccurredAtUtc;
        }
        else
        {
            return new TransportOfficeGovernanceResult(
                false, 400, "INVALID_RESOLUTION_ACTION",
                "ResolutionAction must be 'AcknowledgeAndKeepActive' or 'RequireLicenseUpdateOrSuspend'.");
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return new TransportOfficeGovernanceResult(
            true, 200, null, null, auth.Id, auth.AuthorizationStatus.ToString(),
            auth.LastReviewedFoundationSnapshotId, auth.LastReviewedFoundationVersion);
    }

    private async Task<TransportOfficeGovernanceResult> SetGovernanceStatusAsync(
        TransportOfficeActivityGovernanceRequest request,
        TransportOfficeAuthorizationStatus targetStatus,
        CancellationToken cancellationToken)
    {
        if (!Enum.TryParse<TransportOfficeActivityKind>(request.ActivityKind, true, out var kind))
        {
            return new TransportOfficeGovernanceResult(false, 400, "INVALID_ACTIVITY_KIND", "Invalid activity kind.");
        }

        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            return new TransportOfficeGovernanceResult(false, 400, "REASON_REQUIRED", "Reason is required.");
        }

        var profile = await dbContext.UserProfiles
            .Include(p => p.TransportOfficeProfile)
                .ThenInclude(o => o!.ActivityAuthorizations)
            .FirstOrDefaultAsync(p => p.Id == request.UserProfileId, cancellationToken);

        var auth = profile?.TransportOfficeProfile?.ActivityAuthorizations
            .FirstOrDefault(a => a.ActivityKind == kind);

        if (profile is null || auth is null)
        {
            return new TransportOfficeGovernanceResult(false, 404, "ACTIVITY_NOT_FOUND", "Transport office activity authorization not found.");
        }

        auth.AuthorizationStatus = targetStatus;
        auth.GovernanceReason = request.Reason.Trim();
        auth.GovernanceAdminId = request.AdminUserId;
        auth.GovernanceUpdatedAtUtc = request.OccurredAtUtc;
        auth.ConcurrencyVersion++;
        auth.UpdatedAtUtc = request.OccurredAtUtc;

        var hasAnyApprovedActivity = profile.TransportOfficeProfile!.ActivityAuthorizations.Any(a =>
            a.AuthorizationStatus == TransportOfficeAuthorizationStatus.Approved &&
            a.CurrentApprovedVersionId.HasValue);

        if (!hasAnyApprovedActivity && profile.VerificationStatus == "Verified")
        {
            profile.VerificationStatus = "Unverified";
            profile.UpdatedAtUtc = request.OccurredAtUtc;
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return new TransportOfficeGovernanceResult(
            true, 200, null, null, auth.Id, auth.AuthorizationStatus.ToString(),
            auth.LastReviewedFoundationSnapshotId, auth.LastReviewedFoundationVersion);
    }
}

