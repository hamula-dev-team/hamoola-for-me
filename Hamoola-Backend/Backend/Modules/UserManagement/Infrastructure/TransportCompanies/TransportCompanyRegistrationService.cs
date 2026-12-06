using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.TransportCompanies;

public sealed class TransportCompanyRegistrationService(
    UserManagementDbContext dbContext) : ITransportCompanyRegistrationService
{
    private static readonly HashSet<TransportCompanyActivityKind> ValidActivities =
    [
        TransportCompanyActivityKind.GeneralCargo,
        TransportCompanyActivityKind.RefrigeratedFrozen,
        TransportCompanyActivityKind.Containers,
        TransportCompanyActivityKind.PetroleumDerivatives,
        TransportCompanyActivityKind.HazardousMaterials,
        TransportCompanyActivityKind.HeavyExceptionalLoads
    ];

    public async Task<DraftOperationResult<Guid>> RegisterTransportCompanyAsync(
        Guid userId,
        string companyNameAr,
        string? companyNameEn,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return DraftOperationResult<Guid>.BadRequest("User ID cannot be empty.");
        }

        if (string.IsNullOrWhiteSpace(companyNameAr))
        {
            return DraftOperationResult<Guid>.BadRequest("Arabic company name is required.");
        }

        var userProfile = await dbContext.UserProfiles
            .Include(p => p.TransportCompanyProfile)
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (userProfile is null)
        {
            return DraftOperationResult<Guid>.NotFound("User profile not found.");
        }

        if (userProfile.AccountType != UserAccountType.TransportCompany)
        {
            return DraftOperationResult<Guid>.Forbidden(
                "User account type is not TransportCompany.",
                "INVALID_ACCOUNT_TYPE");
        }

        var tc = userProfile.TransportCompanyProfile;
        if (tc is null)
        {
            tc = new TransportCompanyProfile
            {
                UserProfileId = userProfile.Id,
                CompanyNameAr = companyNameAr.Trim(),
                CompanyNameEn = string.IsNullOrWhiteSpace(companyNameEn) ? null : companyNameEn.Trim(),
                IsFoundationApproved = false,
                AccountVerificationStatus = TransportCompanyAccountVerificationStatus.PendingIdentity,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };

            dbContext.TransportCompanyProfiles.Add(tc);
        }
        else
        {
            tc.CompanyNameAr = companyNameAr.Trim();
            if (!string.IsNullOrWhiteSpace(companyNameEn))
            {
                tc.CompanyNameEn = companyNameEn.Trim();
            }
            tc.UpdatedAtUtc = DateTimeOffset.UtcNow;
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<Guid>.Success(tc.UserProfileId);
    }

    public async Task<DraftOperationResult<IReadOnlyList<TransportCompanyActivityKind>>> SelectActivitiesAsync(
        Guid userId,
        IReadOnlyList<TransportCompanyActivityKind> activities,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return DraftOperationResult<IReadOnlyList<TransportCompanyActivityKind>>.BadRequest("User ID cannot be empty.");
        }

        if (activities is null || activities.Count == 0)
        {
            return DraftOperationResult<IReadOnlyList<TransportCompanyActivityKind>>.BadRequest("At least one activity kind must be selected.");
        }

        foreach (var act in activities)
        {
            if (!ValidActivities.Contains(act))
            {
                return DraftOperationResult<IReadOnlyList<TransportCompanyActivityKind>>.BadRequest(
                    $"Activity '{(int)act}' is not an approved transport company activity.",
                    "INVALID_ACTIVITY_KIND");
            }
        }

        var userProfile = await dbContext.UserProfiles
            .Include(p => p.TransportCompanyProfile)
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (userProfile is null)
        {
            return DraftOperationResult<IReadOnlyList<TransportCompanyActivityKind>>.NotFound("User profile not found.");
        }

        if (userProfile.AccountType != UserAccountType.TransportCompany)
        {
            return DraftOperationResult<IReadOnlyList<TransportCompanyActivityKind>>.Forbidden(
                "Only TransportCompany accounts may select transport company activities.",
                "GATE_1_ACCOUNT_TYPE_MISMATCH");
        }

        // Strict Gate 1 (TC-D19): Personal identity must be verified before managing company activities
        if (!userProfile.IsIdentityApproved)
        {
            return DraftOperationResult<IReadOnlyList<TransportCompanyActivityKind>>.Forbidden(
                "Personal identity must be approved before selecting transport company activities.",
                "PERSONAL_IDENTITY_NOT_VERIFIED");
        }

        var tc = userProfile.TransportCompanyProfile;
        if (tc is null)
        {
            return DraftOperationResult<IReadOnlyList<TransportCompanyActivityKind>>.NotFound("Transport company profile not initialized.");
        }

        var distinctActivities = activities.Distinct().ToArray();
        tc.SelectedActivityKinds = distinctActivities;
        tc.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<IReadOnlyList<TransportCompanyActivityKind>>.Success(distinctActivities.ToList());
    }
}
