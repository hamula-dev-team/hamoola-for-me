using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.TransportCompanies;

public sealed class TransportCompanyDomainGuardsUnitTests
{
    [Fact]
    public void BuildingBlocks_AccountStatus_And_TransportCompanyEnums_MatchDesignSpecifications()
    {
        Assert.Equal(1, (int)AccountStatus.Active);
        Assert.Equal(2, (int)AccountStatus.Suspended);
        Assert.Equal(3, (int)AccountStatus.Disabled);

        Assert.Equal(1, (int)TransportCompanyAuthorizationStatus.NotApproved);
        Assert.Equal(2, (int)TransportCompanyAuthorizationStatus.Approved);
        Assert.Equal(3, (int)TransportCompanyAuthorizationStatus.Suspended);
        Assert.Equal(4, (int)TransportCompanyAuthorizationStatus.Revoked);

        Assert.Equal(1, (int)TransportCompanyDraftStatus.Draft);
        Assert.Equal(2, (int)TransportCompanyDraftStatus.Submitted);
        Assert.Equal(3, (int)TransportCompanyDraftStatus.ActionRequired);
        Assert.Equal(4, (int)TransportCompanyDraftStatus.Approved);
        Assert.Equal(5, (int)TransportCompanyDraftStatus.FinalRejected);

        Assert.Equal(11, (int)DraftSubjectType.TransportCompanyFoundation);
        Assert.Equal(12, (int)DraftSubjectType.TransportCompanyLicense);
        Assert.NotNull(typeof(IAdminAuditWriter).GetMethod(nameof(IAdminAuditWriter.WriteAsync)));
    }

    [Fact]
    public void LicenseStateTransitionGuard_EnforcesRevokedTerminalState_AndValidTransitions()
    {
        Assert.True(LicenseStateTransitionGuard.CanTransition(TransportCompanyAuthorizationStatus.NotApproved, TransportCompanyAuthorizationStatus.Approved));
        Assert.True(LicenseStateTransitionGuard.CanTransition(TransportCompanyAuthorizationStatus.Approved, TransportCompanyAuthorizationStatus.Suspended));
        Assert.True(LicenseStateTransitionGuard.CanTransition(TransportCompanyAuthorizationStatus.Suspended, TransportCompanyAuthorizationStatus.Approved));
        Assert.True(LicenseStateTransitionGuard.CanTransition(TransportCompanyAuthorizationStatus.Approved, TransportCompanyAuthorizationStatus.Revoked));
        Assert.True(LicenseStateTransitionGuard.CanTransition(TransportCompanyAuthorizationStatus.Suspended, TransportCompanyAuthorizationStatus.Revoked));

        Assert.False(LicenseStateTransitionGuard.CanTransition(TransportCompanyAuthorizationStatus.Revoked, TransportCompanyAuthorizationStatus.Approved));
        Assert.False(LicenseStateTransitionGuard.CanTransition(TransportCompanyAuthorizationStatus.Revoked, TransportCompanyAuthorizationStatus.Suspended));
        Assert.False(LicenseStateTransitionGuard.CanTransition(TransportCompanyAuthorizationStatus.Revoked, TransportCompanyAuthorizationStatus.NotApproved));
        Assert.Throws<InvalidOperationException>(() =>
            LicenseStateTransitionGuard.AssertCanTransition(TransportCompanyAuthorizationStatus.Revoked, TransportCompanyAuthorizationStatus.Approved));
    }

    [Fact]
    public void DraftReadinessValidator_EnforcesTC_D3_AndDateConsistencyRules()
    {
        var today = YemenCalendarTimeProvider.TodayInYemen;

        // Definite draft missing OfficialDocumentExpiryDate is rejected
        var missingDocExpiryDraft = new TransportCompanyLicenseDraft
        {
            TransportLicenseNumber = "LIC-001",
            TransportLicenseDocumentId = Guid.NewGuid(),
            EffectiveFrom = today,
            EffectiveTo = today.AddDays(30),
            IsIndefinite = false,
            OfficialDocumentExpiryDate = null
        };
        Assert.False(DraftReadinessValidator.ValidateSubmission(missingDocExpiryDraft, isFoundationApproved: true).IsValid);

        // Definite draft with EffectiveTo > OfficialDocumentExpiryDate is rejected
        var exceedingExpiryDraft = new TransportCompanyLicenseDraft
        {
            TransportLicenseNumber = "LIC-002",
            TransportLicenseDocumentId = Guid.NewGuid(),
            EffectiveFrom = today,
            EffectiveTo = today.AddDays(60),
            IsIndefinite = false,
            OfficialDocumentExpiryDate = today.AddDays(30)
        };
        var exceedResult = DraftReadinessValidator.ValidateSubmission(exceedingExpiryDraft, isFoundationApproved: true);
        Assert.False(exceedResult.IsValid);
        Assert.Equal(DraftReadinessValidator.InvalidDateRange, exceedResult.ErrorCode);

        // TC-D3: Expired official document is allowed for submission when EffectiveTo <= OfficialDocumentExpiryDate
        var expiredDocDraft = new TransportCompanyLicenseDraft
        {
            TransportLicenseNumber = "LIC-003",
            TransportLicenseDocumentId = Guid.NewGuid(),
            EffectiveFrom = today.AddDays(-60),
            EffectiveTo = today.AddDays(-1),
            IsIndefinite = false,
            OfficialDocumentExpiryDate = today.AddDays(-1)
        };
        Assert.True(DraftReadinessValidator.ValidateSubmission(expiredDocDraft, isFoundationApproved: true).IsValid);

        // Indefinite draft must have null EffectiveTo and OfficialDocumentExpiryDate and catalog authorization
        var validIndefiniteDraft = new TransportCompanyLicenseDraft
        {
            TransportLicenseNumber = "LIC-004",
            TransportLicenseDocumentId = Guid.NewGuid(),
            EffectiveFrom = today,
            EffectiveTo = null,
            IsIndefinite = true,
            OfficialDocumentExpiryDate = null
        };
        Assert.False(DraftReadinessValidator.ValidateSubmission(validIndefiniteDraft, isFoundationApproved: true, authorityAllowsIndefinite: false).IsValid);
        Assert.True(DraftReadinessValidator.ValidateSubmission(validIndefiniteDraft, isFoundationApproved: true, authorityAllowsIndefinite: true).IsValid);
    }

    [Fact]
    public void AccountVerificationStatusCalculator_ExcludesLegacyRecordsFromOperationalEligibility()
    {
        var today = new DateOnly(2026, 11, 28);
        var legacyVersion = new TransportCompanyLicenseVersion
        {
            EffectiveFrom = today.AddDays(-10),
            EffectiveTo = today.AddDays(30),
            IsIndefinite = false,
            IsCurrent = true
        };
        typeof(TransportCompanyLicenseVersion)
            .GetProperty(nameof(TransportCompanyLicenseVersion.IsLegacyRecord))!
            .SetValue(legacyVersion, true);

        var license = new TransportCompanyLicense
        {
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            IsCurrent = true,
            ActiveEffectiveVersionId = legacyVersion.Id,
            ActiveEffectiveVersion = legacyVersion
        };

        var resultWithLegacyOnly = AccountVerificationStatusCalculator.Calculate(
            hasPersonalIdentityApproved: true,
            currentFoundationDraft: null,
            isFoundationApproved: true,
            licenses: [license],
            today: today);

        Assert.NotEqual(TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense, resultWithLegacyOnly);

        // New non-legacy version grants OperationalWithActiveLicense
        var activeVersion = new TransportCompanyLicenseVersion
        {
            EffectiveFrom = today.AddDays(-10),
            EffectiveTo = today.AddDays(30),
            OfficialDocumentExpiryDate = today.AddDays(30),
            IsIndefinite = false,
            IsCurrent = true
        };
        Assert.False(activeVersion.IsLegacyRecord);

        license.ActiveEffectiveVersionId = activeVersion.Id;
        license.ActiveEffectiveVersion = activeVersion;

        var resultWithVerifiedVersion = AccountVerificationStatusCalculator.Calculate(
            hasPersonalIdentityApproved: true,
            currentFoundationDraft: null,
            isFoundationApproved: true,
            licenses: [license],
            today: today);

        Assert.Equal(TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense, resultWithVerifiedVersion);
    }

    [Fact]
    public void DraftImmutabilityGuard_ThrowsForTerminalStates_AndAllowsAuthoringStates()
    {
        var foundationApproved = new TransportCompanyFoundationDraft { DraftStatus = TransportCompanyDraftStatus.Approved, CycleNumber = 1 };
        var foundationRejected = new TransportCompanyFoundationDraft { DraftStatus = TransportCompanyDraftStatus.FinalRejected, CycleNumber = 1 };
        var licenseApproved = new TransportCompanyLicenseDraft { DraftStatus = TransportCompanyDraftStatus.Approved, CycleNumber = 1 };
        var licenseRejected = new TransportCompanyLicenseDraft { DraftStatus = TransportCompanyDraftStatus.FinalRejected, CycleNumber = 2 };
        var licenseActionReq = new TransportCompanyLicenseDraft { DraftStatus = TransportCompanyDraftStatus.ActionRequired, CycleNumber = 1 };

        Assert.Throws<DraftImmutabilityException>(() => foundationApproved.EnsureMutable());
        Assert.Throws<DraftImmutabilityException>(() => foundationRejected.EnsureMutable());
        Assert.Throws<DraftImmutabilityException>(() => licenseApproved.EnsureMutable());
        Assert.Throws<DraftImmutabilityException>(() => licenseRejected.EnsureMutable());

        licenseActionReq.EnsureMutable(); // Must not throw
    }

    [Fact]
    public void AccountVerificationStatusCalculator_ExcludesArchivedNonCurrentApprovedLicenses()
    {
        var today = new DateOnly(2026, 11, 28);
        var archivedApprovedLicense = new TransportCompanyLicense
        {
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            IsCurrent = false
        };

        var result = AccountVerificationStatusCalculator.Calculate(
            hasPersonalIdentityApproved: true,
            currentFoundationDraft: null,
            isFoundationApproved: true,
            licenses: [archivedApprovedLicense],
            today: today);

        Assert.Equal(TransportCompanyAccountVerificationStatus.FoundationVerified, result);
    }

    [Fact]
    public void Scenario20_YemenTimezoneBoundary_LicenseValidUntilEndOfDayAsiaAden()
    {
        // 2026-12-30 20:59:59 UTC == 2026-12-30 23:59:59 Asia/Aden (UTC+3) -> still Dec 30
        var beforeAdenMidnightUtc = new DateTimeOffset(2026, 12, 30, 20, 59, 59, TimeSpan.Zero);
        // 2026-12-30 21:00:00 UTC == 2026-12-31 00:00:00 Asia/Aden (UTC+3) -> rolls over to Dec 31
        var atAdenMidnightUtc = new DateTimeOffset(2026, 12, 30, 21, 0, 0, TimeSpan.Zero);

        var yemenDateBefore = YemenCalendarTimeProvider.ToYemenDate(beforeAdenMidnightUtc);
        var yemenDateAt = YemenCalendarTimeProvider.ToYemenDate(atAdenMidnightUtc);

        Assert.Equal(new DateOnly(2026, 12, 30), yemenDateBefore);
        Assert.Equal(new DateOnly(2026, 12, 31), yemenDateAt);

        var version = new TransportCompanyLicenseVersion
        {
            EffectiveFrom = new DateOnly(2026, 1, 1),
            EffectiveTo = new DateOnly(2026, 12, 30),
            OfficialDocumentExpiryDate = new DateOnly(2026, 12, 30),
            IsIndefinite = false,
            IsCurrent = true
        };
        var license = new TransportCompanyLicense
        {
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            IsCurrent = true,
            ActiveEffectiveVersionId = version.Id,
            ActiveEffectiveVersion = version
        };

        var beforeStatus = AccountVerificationStatusCalculator.Calculate(true, null, true, [license], yemenDateBefore);
        var afterStatus = AccountVerificationStatusCalculator.Calculate(true, null, true, [license], yemenDateAt);

        Assert.Equal(TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense, beforeStatus);
        Assert.Equal(TransportCompanyAccountVerificationStatus.NonOperationalAllLicensesSuspendedOrExpired, afterStatus);
    }

    [Fact]
    public void Scenario10_to_14_GoldenRule_VerifiedOnFirstActiveLicense_PreservedAcrossSubsequentRejections()
    {
        var today = new DateOnly(2026, 11, 28);
        var validVer = new TransportCompanyLicenseVersion
        {
            EffectiveFrom = today.AddDays(-5),
            EffectiveTo = today.AddDays(30),
            OfficialDocumentExpiryDate = today.AddDays(30),
            IsCurrent = true
        };
        var approvedCargo = new TransportCompanyLicense
        {
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            IsCurrent = true,
            ActiveEffectiveVersionId = validVer.Id,
            ActiveEffectiveVersion = validVer
        };
        var rejectedContainers = new TransportCompanyLicense
        {
            ActivityKind = TransportCompanyActivityKind.Containers,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.NotApproved,
            IsCurrent = true
        };

        // Scenario 10: Active cargo license grants OperationalWithActiveLicense
        var status = AccountVerificationStatusCalculator.Calculate(true, null, true, [approvedCargo], today);
        Assert.Equal(TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense, status);

        // Scenarios 12-14: Subsequent unapproved/rejected activity does NOT revoke company operational verification
        var statusWithSecond = AccountVerificationStatusCalculator.Calculate(true, null, true, [approvedCargo, rejectedContainers], today);
        Assert.Equal(TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense, statusWithSecond);
    }
}

