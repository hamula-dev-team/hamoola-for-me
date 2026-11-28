using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class CompanyRepresentativeGovernanceCoordinator(
    UserManagementDbContext dbContext,
    ILogger<CompanyRepresentativeGovernanceCoordinator> logger) : ICompanyRepresentativeGovernanceCoordinator
{
    public async Task<RepresentativeGovernanceResult> SuspendRepresentativeAsync(
        CompanyRepresentativeSuspendRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.ReasonCode) || string.IsNullOrWhiteSpace(request.ReasonNotes))
        {
            return new RepresentativeGovernanceResult(
                false, 400, "REASON_REQUIRED", "Both ReasonCode and ReasonNotes are required to suspend a representative.");
        }

        var profile = await dbContext.UserProfiles
            .Include(p => p.CompanyMerchantProfile)
            .ThenInclude(c => c!.Representative)
            .FirstOrDefaultAsync(p => p.Id == request.UserProfileId, cancellationToken);

        if (profile is null)
        {
            return new RepresentativeGovernanceResult(false, 404, "PROFILE_NOT_FOUND", "User profile not found.");
        }

        if (profile.AccountType != UserAccountType.CompanyMerchant)
        {
            return new RepresentativeGovernanceResult(
                false, 400, "INVALID_ACCOUNT_TYPE", "Representative governance applies exclusively to CompanyMerchant accounts.");
        }

        var rep = profile.CompanyMerchantProfile?.Representative;
        if (rep is null)
        {
            return new RepresentativeGovernanceResult(
                false, 404, "REPRESENTATIVE_NOT_FOUND", "Authorized representative not found for this CompanyMerchant.");
        }

        if (rep.RepresentativeStatus == RepresentativeStatus.Suspended)
        {
            return new RepresentativeGovernanceResult(
                false, 409, "ALREADY_SUSPENDED", "Representative is already suspended.");
        }

        rep.RepresentativeStatus = RepresentativeStatus.Suspended;
        rep.SuspensionReason = $"{request.ReasonCode.Trim()}: {request.ReasonNotes.Trim()}";
        rep.SuspendedByAdminId = request.AdminUserId;
        rep.SuspendedAtUtc = request.ActionAtUtc;
        rep.UpdatedAtUtc = request.ActionAtUtc;

        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogWarning(
            "CompanyMerchant representative {RepId} for UserProfile {ProfileId} suspended by Admin {AdminId}. Reason: {Reason}",
            rep.Id, profile.Id, request.AdminUserId, rep.SuspensionReason);

        return new RepresentativeGovernanceResult(
            true, 200, null, null, rep.Id, RepresentativeStatus.Suspended.ToString());
    }

    public async Task<RepresentativeGovernanceResult> ReactivateRepresentativeAsync(
        CompanyRepresentativeReactivateRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.ReasonNotes))
        {
            return new RepresentativeGovernanceResult(
                false, 400, "REASON_REQUIRED", "ReasonNotes is required to reactivate a representative.");
        }

        var profile = await dbContext.UserProfiles
            .Include(p => p.CompanyMerchantProfile)
            .ThenInclude(c => c!.Representative)
            .FirstOrDefaultAsync(p => p.Id == request.UserProfileId, cancellationToken);

        if (profile is null)
        {
            return new RepresentativeGovernanceResult(false, 404, "PROFILE_NOT_FOUND", "User profile not found.");
        }

        if (profile.AccountType != UserAccountType.CompanyMerchant)
        {
            return new RepresentativeGovernanceResult(
                false, 400, "INVALID_ACCOUNT_TYPE", "Representative governance applies exclusively to CompanyMerchant accounts.");
        }

        var company = profile.CompanyMerchantProfile;
        var rep = company?.Representative;
        if (company is null || rep is null)
        {
            return new RepresentativeGovernanceResult(
                false, 404, "REPRESENTATIVE_NOT_FOUND", "Authorized representative not found for this CompanyMerchant.");
        }

        if (rep.RepresentativeStatus != RepresentativeStatus.Suspended)
        {
            return new RepresentativeGovernanceResult(
                false, 409, "NOT_SUSPENDED", "Representative is not currently suspended.");
        }

        if (!profile.IsIdentityApproved || !company.IsCommercialApproved || !rep.IsIdentityApproved)
        {
            return new RepresentativeGovernanceResult(
                false, 409, "APPROVAL_REQUIRED", "Cannot reactivate representative without active identity and commercial approvals.");
        }

        rep.RepresentativeStatus = RepresentativeStatus.Active;
        rep.SuspensionReason = null;
        rep.SuspendedByAdminId = null;
        rep.SuspendedAtUtc = null;
        rep.UpdatedAtUtc = request.ActionAtUtc;

        await dbContext.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "CompanyMerchant representative {RepId} for UserProfile {ProfileId} reactivated by Admin {AdminId}. Notes: {Notes}",
            rep.Id, profile.Id, request.AdminUserId, request.ReasonNotes);

        return new RepresentativeGovernanceResult(
            true, 200, null, null, rep.Id, RepresentativeStatus.Active.ToString());
    }
}

