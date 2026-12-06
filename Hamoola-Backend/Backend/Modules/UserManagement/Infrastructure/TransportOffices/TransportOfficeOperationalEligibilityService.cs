using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.TransportOffices;

public sealed class TransportOfficeOperationalEligibilityService(
    UserManagementDbContext dbContext,
    TimeProvider timeProvider) : ITransportOfficeOperationalEligibilityService
{
    public async Task<DraftOperationResult<TransportOfficeOperationalEligibilityDto>> EvaluateMyEligibilityAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return DraftOperationResult<TransportOfficeOperationalEligibilityDto>.BadRequest("User ID cannot be empty.");
        }

        var profile = await dbContext.UserProfiles
            .AsNoTracking()
            .Include(p => p.TransportOfficeProfile)
                .ThenInclude(o => o!.ActivityAuthorizations)
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<TransportOfficeOperationalEligibilityDto>.NotFound("User profile not found.");
        }

        if (profile.AccountType != UserAccountType.TransportOffice)
        {
            return DraftOperationResult<TransportOfficeOperationalEligibilityDto>.Forbidden(
                "Operational eligibility endpoint is for TransportOffice accounts only.",
                "ACCOUNT_TYPE_NOT_TRANSPORT_OFFICE");
        }

        var office = profile.TransportOfficeProfile;
        var todayUtc = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        var auths = office?.ActivityAuthorizations.ToDictionary(a => a.ActivityKind) ?? [];

        var activityResults = new List<TransportOfficeActivityEligibilityDto>();
        foreach (var kind in new[] { TransportOfficeActivityKind.CargoTransportOffice, TransportOfficeActivityKind.CargoTransportAgency })
        {
            auths.TryGetValue(kind, out var auth);
            var status = auth?.AuthorizationStatus ?? TransportOfficeAuthorizationStatus.NotApproved;
            var isApproved = status == TransportOfficeAuthorizationStatus.Approved && auth?.CurrentApprovedVersionId is not null;
            var reasons = new List<string>();

            if (!profile.IsIdentityApproved) reasons.Add("IDENTITY_NOT_APPROVED");
            if (office is null || !office.IsFoundationApproved) reasons.Add("FOUNDATION_NOT_APPROVED");
            if (profile.VerificationStatus != "Verified") reasons.Add("OFFICE_NOT_VERIFIED");

            switch (status)
            {
                case TransportOfficeAuthorizationStatus.Suspended:
                    reasons.Add("ACTIVITY_SUSPENDED");
                    break;
                case TransportOfficeAuthorizationStatus.Revoked:
                    reasons.Add("ACTIVITY_REVOKED");
                    break;
                case TransportOfficeAuthorizationStatus.NotApproved:
                    reasons.Add("ACTIVITY_NOT_APPROVED");
                    break;
                case TransportOfficeAuthorizationStatus.Approved:
                    if (auth?.CurrentApprovedVersionId is null)
                    {
                        reasons.Add("ACTIVITY_NOT_APPROVED");
                    }
                    else if (auth.LicenseExpiryDate.HasValue && auth.LicenseExpiryDate.Value < todayUtc)
                    {
                        reasons.Add("LICENSE_EXPIRED");
                    }
                    break;
            }

            activityResults.Add(new TransportOfficeActivityEligibilityDto(
                kind,
                status,
                isApproved,
                reasons.Count == 0,
                auth?.CurrentApprovedVersionId,
                auth?.CurrentVersionNumber ?? 0,
                auth?.LicenseExpiryDate,
                auth?.FoundationChangeReviewRecommended ?? false,
                reasons));
        }

        return DraftOperationResult<TransportOfficeOperationalEligibilityDto>.Success(new TransportOfficeOperationalEligibilityDto(
            profile.Id,
            profile.VerificationStatus,
            profile.IsIdentityApproved,
            office?.IsFoundationApproved ?? false,
            office?.IsOfficeApproved ?? false,
            activityResults));
    }
}

