using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class TransportCompanyGovernanceCoordinator(
    UserManagementDbContext dbContext,
    ILogger<TransportCompanyGovernanceCoordinator> logger) : ITransportCompanyGovernanceCoordinator
{
    public async Task<TransportCompanyGovernanceResult> SuspendActivityLicenseAsync(
        TransportCompanyActivityGovernanceRequest request,
        CancellationToken cancellationToken = default)
    {
        return await SetLicenseStatusAsync(
            request,
            TransportCompanyAuthorizationStatus.Suspended,
            cancellationToken);
    }

    public async Task<TransportCompanyGovernanceResult> UnsuspendActivityLicenseAsync(
        TransportCompanyActivityGovernanceRequest request,
        CancellationToken cancellationToken = default)
    {
        return await SetLicenseStatusAsync(
            request,
            TransportCompanyAuthorizationStatus.Approved,
            cancellationToken);
    }

    public async Task<TransportCompanyGovernanceResult> RevokeActivityLicenseAsync(
        TransportCompanyActivityGovernanceRequest request,
        CancellationToken cancellationToken = default)
    {
        return await SetLicenseStatusAsync(
            request,
            TransportCompanyAuthorizationStatus.Revoked,
            cancellationToken);
    }

    private async Task<TransportCompanyGovernanceResult> SetLicenseStatusAsync(
        TransportCompanyActivityGovernanceRequest request,
        TransportCompanyAuthorizationStatus targetStatus,
        CancellationToken cancellationToken)
    {
        if (!Enum.TryParse<TransportCompanyActivityKind>(request.ActivityKind, true, out var activityKind))
        {
            return new TransportCompanyGovernanceResult(
                false, 400, "INVALID_ACTIVITY_KIND", $"Invalid activity kind '{request.ActivityKind}'.");
        }

        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            return new TransportCompanyGovernanceResult(
                false, 400, "REASON_REQUIRED", "Governance reason is mandatory.");
        }

        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            // Row lock on profile to serialize concurrent license updates
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT user_profile_id FROM user_management.transport_company_profiles WHERE user_profile_id = {request.UserProfileId} FOR UPDATE",
                cancellationToken);

            var profile = await dbContext.TransportCompanyProfiles
                .Include(p => p.UserProfile)
                .Include(p => p.Licenses)
                    .ThenInclude(l => l.ActiveEffectiveVersion)
                .FirstOrDefaultAsync(p => p.UserProfileId == request.UserProfileId, cancellationToken);

            if (profile is null)
            {
                await tx.RollbackAsync(cancellationToken);
                return new TransportCompanyGovernanceResult(
                    false, 404, "PROFILE_NOT_FOUND", "Transport company profile not found.");
            }

            var license = profile.Licenses.FirstOrDefault(l => l.ActivityKind == activityKind && l.IsCurrent);
            if (license is null)
            {
                await tx.RollbackAsync(cancellationToken);
                return new TransportCompanyGovernanceResult(
                    false, 404, "LICENSE_NOT_FOUND", $"License for activity {activityKind} not found.");
            }

            // Enforce domain transition rules (TC-D25: terminal Revoked status immutability)
            LicenseStateTransitionGuard.AssertCanTransition(license.AuthorizationStatus, targetStatus);

            var now = request.OccurredAtUtc;
            license.AuthorizationStatus = targetStatus;
            license.UpdatedAtUtc = now;

            if (targetStatus == TransportCompanyAuthorizationStatus.Suspended)
            {
                license.SuspendedReason = request.Reason.Trim();
            }
            else if (targetStatus == TransportCompanyAuthorizationStatus.Revoked)
            {
                license.RevokedReason = request.Reason.Trim();
            }
            else if (targetStatus == TransportCompanyAuthorizationStatus.Approved)
            {
                license.SuspendedReason = null;
            }

            // Recalculate account verification status
            var today = YemenCalendarTimeProvider.TodayInYemen;
            profile.AccountVerificationStatus = AccountVerificationStatusCalculator.Calculate(
                profile.UserProfile?.IsIdentityApproved ?? false,
                null,
                profile.IsFoundationApproved,
                profile.Licenses.ToList(),
                today);

            profile.UpdatedAtUtc = now;

            await dbContext.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);

            logger.LogInformation(
                "License {LicenseId} (Activity: {ActivityKind}) transitioned to {Status} by Admin {AdminId}",
                license.Id, activityKind, targetStatus, request.AdminUserId);

            return new TransportCompanyGovernanceResult(
                true, 200, null, null, license.Id, targetStatus.ToString());
        }
        catch (InvalidOperationException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            return new TransportCompanyGovernanceResult(
                false, 409, "INVALID_STATE_TRANSITION", ex.Message);
        }
        catch (Exception ex)
        {
            await tx.RollbackAsync(cancellationToken);
            logger.LogError(ex, "Failed to update governance status for User {UserId}, Activity {ActivityKind}", request.UserProfileId, request.ActivityKind);
            return new TransportCompanyGovernanceResult(
                false, 500, "INTERNAL_ERROR", ex.Message);
        }
    }
}
