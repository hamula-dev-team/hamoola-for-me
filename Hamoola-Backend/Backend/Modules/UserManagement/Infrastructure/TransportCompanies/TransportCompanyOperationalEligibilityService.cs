using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.TransportCompanies;

public sealed class TransportCompanyOperationalEligibilityService(
    UserManagementDbContext dbContext,
    IUserAccountStatusReader? accountStatusReader = null)
    : ITransportCompanyOperationalEligibilityService, ITransportCompanyOperationalGate
{
    private static readonly TransportCompanyActivityKind[] AllActivities =
    [
        TransportCompanyActivityKind.GeneralCargo,
        TransportCompanyActivityKind.RefrigeratedFrozen,
        TransportCompanyActivityKind.Containers,
        TransportCompanyActivityKind.PetroleumDerivatives,
        TransportCompanyActivityKind.HazardousMaterials,
        TransportCompanyActivityKind.HeavyExceptionalLoads
    ];

    public async Task<DraftOperationResult<TransportCompanyOperationalEligibilityDto>> EvaluateMyEligibilityAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return DraftOperationResult<TransportCompanyOperationalEligibilityDto>.BadRequest("User ID cannot be empty.");
        }

        string? accountBlockingReason = null;
        if (accountStatusReader is not null)
        {
            var accountSnapshot = await accountStatusReader.GetAccountStatusAsync(userId, cancellationToken);
            if (!accountSnapshot.IsFound)
            {
                accountBlockingReason = "ACCOUNT_NOT_FOUND";
            }
            else if (accountSnapshot.AccountStatus == AccountStatus.Suspended)
            {
                accountBlockingReason = "ACCOUNT_SUSPENDED";
            }
            else if (accountSnapshot.AccountStatus == AccountStatus.Disabled || !accountSnapshot.IsEnabled)
            {
                accountBlockingReason = "ACCOUNT_DISABLED";
            }
        }

        var profile = await dbContext.UserProfiles
            .Include(p => p.TransportCompanyProfile)
                .ThenInclude(tcp => tcp!.Licenses)
                    .ThenInclude(l => l.Versions)
            .Include(p => p.TransportCompanyProfile)
                .ThenInclude(tcp => tcp!.Licenses)
                    .ThenInclude(l => l.ActiveEffectiveVersion)
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<TransportCompanyOperationalEligibilityDto>.NotFound("User profile not found.");
        }

        if (profile.AccountType != UserAccountType.TransportCompany)
        {
            return DraftOperationResult<TransportCompanyOperationalEligibilityDto>.Forbidden(
                "Operational eligibility is for TransportCompany accounts only.",
                "GATE_1_ACCOUNT_TYPE_MISMATCH");
        }

        var tc = profile.TransportCompanyProfile;
        var today = YemenCalendarTimeProvider.TodayInYemen;
        var now = DateTimeOffset.UtcNow;
        var needsReadRepairSave = false;

        var licensesByActivity = tc?.Licenses
            .Where(l => l.IsCurrent)
            .ToDictionary(l => l.ActivityKind) ?? [];

        var activityDtos = new List<TransportCompanyActivityEligibilityDto>();

        foreach (var activity in AllActivities)
        {
            licensesByActivity.TryGetValue(activity, out var license);

            var reasons = new List<string>();
            if (accountBlockingReason is not null)
            {
                reasons.Add(accountBlockingReason);
            }

            var status = license?.AuthorizationStatus ?? TransportCompanyAuthorizationStatus.NotApproved;
            var isApproved = status == TransportCompanyAuthorizationStatus.Approved;

            if (!profile.IsIdentityApproved)
            {
                reasons.Add("IDENTITY_NOT_APPROVED");
            }

            if (tc is null || !tc.IsFoundationApproved)
            {
                reasons.Add("FOUNDATION_NOT_APPROVED");
            }

            DateOnly? effFrom = null;
            DateOnly? effTo = null;
            var isIndefinite = false;
            Guid? activeVersionId = null;

            if (license is null)
            {
                reasons.Add("NO_LICENSE");
            }
            else
            {
                switch (license.AuthorizationStatus)
                {
                    case TransportCompanyAuthorizationStatus.Suspended:
                        reasons.Add("LICENSE_SUSPENDED");
                        break;
                    case TransportCompanyAuthorizationStatus.Revoked:
                        reasons.Add("LICENSE_REVOKED");
                        break;
                    case TransportCompanyAuthorizationStatus.NotApproved:
                        reasons.Add("LICENSE_NOT_APPROVED");
                        break;
                    case TransportCompanyAuthorizationStatus.Approved:
                        // SSOT evaluation strictly from current approved non-legacy Versions in Asia/Aden today
                        var currentVersions = license.Versions
                            .Where(v => v.IsCurrent)
                            .OrderByDescending(v => v.VersionNumber)
                            .ToList();

                        if (currentVersions.Count == 0 && license.ActiveEffectiveVersion is not null)
                        {
                            currentVersions = [license.ActiveEffectiveVersion];
                        }

                        var ssotEffectiveVersion = currentVersions.FirstOrDefault(v =>
                            !v.IsLegacyRecord &&
                            v.EffectiveFrom <= today &&
                            (v.IsIndefinite || (v.EffectiveTo.HasValue && v.EffectiveTo.Value >= today)));

                        if (ssotEffectiveVersion is not null)
                        {
                            activeVersionId = ssotEffectiveVersion.Id;
                            effFrom = ssotEffectiveVersion.EffectiveFrom;
                            effTo = ssotEffectiveVersion.EffectiveTo;
                            isIndefinite = ssotEffectiveVersion.IsIndefinite;

                            // Read-Repair: sync cached pointer if sweeper hasn't switched it yet
                            if (license.ActiveEffectiveVersionId != ssotEffectiveVersion.Id)
                            {
                                license.ActiveEffectiveVersionId = ssotEffectiveVersion.Id;
                                license.ActiveEffectiveVersion = ssotEffectiveVersion;
                                license.UpdatedAtUtc = now;
                                needsReadRepairSave = true;
                            }
                        }
                        else
                        {
                            if (license.ActiveEffectiveVersionId.HasValue)
                            {
                                license.ActiveEffectiveVersionId = null;
                                license.ActiveEffectiveVersion = null;
                                license.UpdatedAtUtc = now;
                                needsReadRepairSave = true;
                            }

                            var latestVersion = currentVersions.FirstOrDefault();
                            if (latestVersion is null)
                            {
                                reasons.Add("NO_ACTIVE_EFFECTIVE_VERSION");
                            }
                            else
                            {
                                effFrom = latestVersion.EffectiveFrom;
                                effTo = latestVersion.EffectiveTo;
                                isIndefinite = latestVersion.IsIndefinite;

                                if (latestVersion.IsLegacyRecord)
                                {
                                    reasons.Add("LEGACY_LICENSE_NOT_VERIFIED");
                                }
                                else if (latestVersion.EffectiveFrom > today)
                                {
                                    reasons.Add("LICENSE_NOT_YET_EFFECTIVE");
                                }
                                else if (!latestVersion.IsIndefinite && latestVersion.EffectiveTo.HasValue && latestVersion.EffectiveTo.Value < today)
                                {
                                    reasons.Add("LICENSE_EXPIRED");
                                }
                                else
                                {
                                    reasons.Add("NO_ACTIVE_EFFECTIVE_VERSION");
                                }
                            }
                        }
                        break;
                }
            }

            var isOperationallyEligible = reasons.Count == 0;

            activityDtos.Add(new TransportCompanyActivityEligibilityDto(
                ActivityKind: activity,
                AuthorizationStatus: status,
                IsOperationallyEligible: isOperationallyEligible,
                IsApproved: isApproved,
                ActiveEffectiveVersionId: activeVersionId,
                EffectiveFrom: effFrom,
                EffectiveTo: effTo,
                IsIndefinite: isIndefinite,
                IneligibilityReasons: reasons));
        }

        var accountVerificationStatus = AccountVerificationStatusCalculator.Calculate(
            profile.IsIdentityApproved,
            null,
            tc?.IsFoundationApproved ?? false,
            tc?.Licenses.ToList() ?? [],
            today);

        // Read-Repair: Sync account_verification_status if cached value diverged
        if (tc is not null && tc.AccountVerificationStatus != accountVerificationStatus)
        {
            tc.AccountVerificationStatus = accountVerificationStatus;
            tc.UpdatedAtUtc = now;
            needsReadRepairSave = true;
        }

        if (needsReadRepairSave)
        {
            try
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException)
            {
                // Best-effort Read-Repair: reset modified entries in ChangeTracker so stale updates
                // never linger or fail GET /me/eligibility with 500; SSOT DTO remains authoritative.
                foreach (var entry in dbContext.ChangeTracker.Entries().Where(e => e.State == EntityState.Modified))
                {
                    entry.CurrentValues.SetValues(entry.OriginalValues);
                    entry.State = EntityState.Unchanged;
                }
            }
        }

        return DraftOperationResult<TransportCompanyOperationalEligibilityDto>.Success(
            new TransportCompanyOperationalEligibilityDto(
                UserId: profile.UserId,
                TransportCompanyProfileId: tc?.UserProfileId ?? profile.UserId,
                IsIdentityApproved: profile.IsIdentityApproved,
                IsFoundationApproved: tc?.IsFoundationApproved ?? false,
                AccountVerificationStatus: accountVerificationStatus,
                Activities: activityDtos));
    }

    public async Task<TransportCompanyOperationalGateResult> EvaluateOperationalGateAsync(
        Guid userId,
        string? requiredActivityKind = null,
        CancellationToken cancellationToken = default)
    {
        var eval = await EvaluateMyEligibilityAsync(userId, cancellationToken);
        if (!eval.Succeeded || eval.Value is null)
        {
            return new TransportCompanyOperationalGateResult(
                IsEligible: false,
                StatusCode: eval.StatusCode,
                ErrorCode: eval.ErrorCode ?? "OPERATIONAL_ELIGIBILITY_INACTIVE",
                ErrorMessage: eval.ErrorMessage ?? "Transport company operational eligibility check failed.",
                EligibleActivities: [],
                BlockingReasons: [eval.ErrorCode ?? "ELIGIBILITY_CHECK_FAILED"]);
        }

        var dto = eval.Value;
        var eligibleActivities = dto.Activities
            .Where(a => a.IsOperationallyEligible)
            .Select(a => a.ActivityKind.ToString())
            .ToList();

        if (!string.IsNullOrWhiteSpace(requiredActivityKind))
        {
            if (!Enum.TryParse<TransportCompanyActivityKind>(requiredActivityKind.Trim(), ignoreCase: true, out var parsedKind))
            {
                return new TransportCompanyOperationalGateResult(
                    IsEligible: false,
                    StatusCode: 400,
                    ErrorCode: "INVALID_ACTIVITY_KIND",
                    ErrorMessage: $"Unknown transport company activity '{requiredActivityKind}'.",
                    EligibleActivities: eligibleActivities,
                    BlockingReasons: ["INVALID_ACTIVITY_KIND"]);
            }

            var targetActivity = dto.Activities.FirstOrDefault(a => a.ActivityKind == parsedKind);
            if (targetActivity is null || !targetActivity.IsOperationallyEligible)
            {
                return new TransportCompanyOperationalGateResult(
                    IsEligible: false,
                    StatusCode: 403,
                    ErrorCode: "OPERATIONAL_ELIGIBILITY_INACTIVE",
                    ErrorMessage: $"Transport company is not operationally eligible for activity '{parsedKind}'.",
                    EligibleActivities: eligibleActivities,
                    BlockingReasons: targetActivity?.IneligibilityReasons ?? ["NO_LICENSE"]);
            }

            return new TransportCompanyOperationalGateResult(
                IsEligible: true,
                StatusCode: 200,
                ErrorCode: null,
                ErrorMessage: null,
                EligibleActivities: eligibleActivities,
                BlockingReasons: []);
        }

        if (eligibleActivities.Count == 0)
        {
            var topReasons = dto.Activities
                .SelectMany(a => a.IneligibilityReasons)
                .Distinct(StringComparer.Ordinal)
                .ToList();

            return new TransportCompanyOperationalGateResult(
                IsEligible: false,
                StatusCode: 403,
                ErrorCode: "OPERATIONAL_ELIGIBILITY_INACTIVE",
                ErrorMessage: "Transport company does not have any operationally active approved activity license.",
                EligibleActivities: [],
                BlockingReasons: topReasons);
        }

        return new TransportCompanyOperationalGateResult(
            IsEligible: true,
            StatusCode: 200,
            ErrorCode: null,
            ErrorMessage: null,
            EligibleActivities: eligibleActivities,
            BlockingReasons: []);
    }
}
