using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.UserManagement.Infrastructure;

/// <summary>
/// Reads persisted profile verification status from PostgreSQL (<c>user_profiles</c>,
/// <c>user_profile_drafts</c>, and <c>verification_requests</c>) using fresh scoped queries.
/// </summary>
public sealed class PostgreSqlProfileVerificationStatusReader(
    IServiceScopeFactory scopeFactory) : IProfileVerificationStatusReader
{
    public async Task<ProfileVerificationStatusView> GetStatusByUserProfileIdAsync(
        Guid userProfileId,
        CancellationToken cancellationToken = default)
    {
        if (userProfileId == Guid.Empty)
        {
            return EmptyStatus();
        }

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var profile = await db.UserProfiles
            .AsNoTracking()
            .Where(p => p.Id == userProfileId)
            .Select(p => new
            {
                p.Id,
                p.ProfileType,
                p.VerificationStatus,
                p.VerifiedVersion,
                p.IsIdentityApproved,
                p.ApprovedIdentitySnapshotId,
                p.ApprovedAtUtc
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (profile is null)
        {
            return EmptyStatus();
        }

        var draft = await db.UserProfileDrafts
            .AsNoTracking()
            .Where(d => d.UserProfileId == userProfileId)
            .Select(d => new { d.DraftStatus })
            .FirstOrDefaultAsync(cancellationToken);

        var latestRequest = await db.VerificationRequests
            .AsNoTracking()
            .Where(r => r.UserProfileId == userProfileId
                     && r.DraftSubjectType == DraftSubjectType.PersonalIdentity)
            .OrderByDescending(r => r.SubmittedAtUtc)
            .ThenByDescending(r => r.SubmissionNumber)
            .ThenByDescending(r => r.CreatedAtUtc)
            .Select(r => new
            {
                r.Id,
                r.RequestStatus,
                r.SubmissionNumber,
                r.SubmittedAtUtc,
                r.DecidedAtUtc
            })
            .FirstOrDefaultAsync(cancellationToken);

        var draftStatus = draft?.DraftStatus;
        bool isDraftEditable = draft is null || draftStatus is "Draft" or "ActionRequired";

        if (latestRequest is not null)
        {
            var status = ResolveStatusFromRequest(
                latestRequest.RequestStatus,
                draftStatus,
                profile.VerificationStatus);

            bool canEdit = status switch
            {
                VerificationStatus.Submitted => false,
                VerificationStatus.Approved => false,
                VerificationStatus.Rejected => isDraftEditable,
                VerificationStatus.Draft => isDraftEditable,
                _ => false
            };

            DateTimeOffset? reviewedAt = status == VerificationStatus.Submitted
                ? null
                : latestRequest.DecidedAtUtc ?? (status == VerificationStatus.Approved ? profile.ApprovedAtUtc : null);

            return new ProfileVerificationStatusView(
                latestRequest.Id,
                status,
                latestRequest.SubmissionNumber,
                canEdit,
                latestRequest.SubmittedAtUtc,
                reviewedAt);
        }

        if (string.Equals(profile.VerificationStatus, "Verified", StringComparison.Ordinal) ||
            profile.IsIdentityApproved)
        {
            return new ProfileVerificationStatusView(
                profile.ApprovedIdentitySnapshotId,
                VerificationStatus.Approved,
                profile.VerifiedVersion,
                false,
                null,
                profile.ApprovedAtUtc);
        }

        if (draft is not null)
        {
            if (draftStatus is "Submitted" or "UnderReview")
            {
                return new ProfileVerificationStatusView(null, VerificationStatus.Submitted, 0, false, null, null);
            }

            if (string.Equals(draftStatus, "Approved", StringComparison.Ordinal))
            {
                return new ProfileVerificationStatusView(
                    profile.ApprovedIdentitySnapshotId,
                    VerificationStatus.Approved,
                    profile.VerifiedVersion,
                    false,
                    null,
                    profile.ApprovedAtUtc);
            }

            return new ProfileVerificationStatusView(null, VerificationStatus.Draft, 0, isDraftEditable, null, null);
        }

        return EmptyStatus();
    }

    public async Task<ProfileVerificationStatusView?> GetByVerificationIdAsync(
        Guid userId,
        Guid verificationId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty || verificationId == Guid.Empty)
        {
            return null;
        }

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var request = await db.VerificationRequests
            .AsNoTracking()
            .Where(r => r.Id == verificationId && r.UserProfile != null && r.UserProfile.UserId == userId)
            .Select(r => new
            {
                r.Id,
                r.UserProfileId,
                r.DraftSubjectType,
                r.RequestStatus,
                r.SubmissionNumber,
                r.SubmittedAtUtc,
                r.DecidedAtUtc,
                ProfileVerificationStatus = r.UserProfile!.VerificationStatus,
                ProfileApprovedAtUtc = r.UserProfile.ApprovedAtUtc
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (request is null)
        {
            return null;
        }

        if (request.DraftSubjectType != DraftSubjectType.PersonalIdentity)
        {
            var nonPersonalStatus = ResolveStatusFromRequest(
                request.RequestStatus,
                draftStatus: null,
                profileVerificationStatus: null);

            DateTimeOffset? nonPersonalReviewedAt = nonPersonalStatus == VerificationStatus.Submitted
                ? null
                : request.DecidedAtUtc;

            return new ProfileVerificationStatusView(
                request.Id,
                nonPersonalStatus,
                request.SubmissionNumber,
                false,
                request.SubmittedAtUtc,
                nonPersonalReviewedAt);
        }

        var draftStatus = await db.UserProfileDrafts
            .AsNoTracking()
            .Where(d => d.UserProfileId == request.UserProfileId)
            .Select(d => d.DraftStatus)
            .FirstOrDefaultAsync(cancellationToken);

        var status = ResolveStatusFromRequest(
            request.RequestStatus,
            draftStatus,
            request.ProfileVerificationStatus);

        bool canEdit = status switch
        {
            VerificationStatus.Submitted => false,
            VerificationStatus.Approved => false,
            VerificationStatus.Rejected => draftStatus is null or "Draft" or "ActionRequired",
            VerificationStatus.Draft => draftStatus is null or "Draft" or "ActionRequired",
            _ => false
        };

        DateTimeOffset? reviewedAt = status == VerificationStatus.Submitted
            ? null
            : request.DecidedAtUtc ?? (status == VerificationStatus.Approved ? request.ProfileApprovedAtUtc : null);

        return new ProfileVerificationStatusView(
            request.Id,
            status,
            request.SubmissionNumber,
            canEdit,
            request.SubmittedAtUtc,
            reviewedAt);
    }

    private static VerificationStatus ResolveStatusFromRequest(
        string? requestStatus,
        string? draftStatus,
        string? profileVerificationStatus)
    {
        if (draftStatus is "Submitted" or "UnderReview" ||
            requestStatus is "Pending" or "Submitted" or "UnderReview")
        {
            return VerificationStatus.Submitted;
        }

        if (string.Equals(requestStatus, "Rejected", StringComparison.Ordinal))
        {
            return VerificationStatus.Rejected;
        }

        if (string.Equals(requestStatus, "Approved", StringComparison.Ordinal) ||
            string.Equals(profileVerificationStatus, "Verified", StringComparison.Ordinal))
        {
            return VerificationStatus.Approved;
        }

        return VerificationStatus.Draft;
    }

    private static ProfileVerificationStatusView EmptyStatus() =>
        new(null, null, 0, true, null, null);
}

