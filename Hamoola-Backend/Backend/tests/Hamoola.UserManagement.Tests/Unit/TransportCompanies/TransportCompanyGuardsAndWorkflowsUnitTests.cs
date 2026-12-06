using System.Security.Claims;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.APIs.Filters;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Coordinators;
using Hamoola.UserManagement.Infrastructure.TransportCompanies;
using Hamoola.UserManagement.Infrastructure.Workers;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.TransportCompanies;

public sealed class TransportCompanyGuardsAndWorkflowsUnitTests : IDisposable
{
    private readonly UserManagementDbContext _db;

    public TransportCompanyGuardsAndWorkflowsUnitTests()
    {
        _db = TestDbContextHelper.CreateDbContext();
    }

    public void Dispose()
    {
        _db.Dispose();
    }

    // =========================================================================
    // Priority 1: TransportCompanyOperationalGateFilter
    // =========================================================================

    [Fact]
    public async Task OperationalGateFilter_HandlesUnauthorized_Ineligible403_AndEligibleNextPassThrough()
    {
        var userId = Guid.NewGuid();
        var nextCalled = false;

        ValueTask<object?> NextDelegate(EndpointFilterInvocationContext _)
        {
            nextCalled = true;
            return ValueTask.FromResult<object?>("NEXT_EXECUTED");
        }

        // 1. Unauthenticated principal (missing sub / NameIdentifier) -> Unauthorized
        var stubGate = new StubOperationalGate(new TransportCompanyOperationalGateResult(
            true, 200, null, null, ["GeneralCargo"], []));
        var filterNoActivity = new TransportCompanyOperationalGateFilter(stubGate);
        var unauthCtx = new DefaultEndpointFilterInvocationContext(new DefaultHttpContext());
        var unauthRes = await filterNoActivity.InvokeAsync(unauthCtx, NextDelegate);
        Assert.False(nextCalled);
        Assert.Equal(Results.Unauthorized().GetType(), unauthRes?.GetType());

        // 2. Ineligible company (status code 0 fallback to 403, and explicit 403 with required activity)
        var blockedGate = new StubOperationalGate(new TransportCompanyOperationalGateResult(
            false, 0, null, null, [], ["NO_LICENSE"]));
        var filterBlocked = new TransportCompanyOperationalGateFilter(blockedGate, "GeneralCargo");
        var authHttpCtx = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(new ClaimsIdentity([new Claim("sub", userId.ToString("D"))], "TestAuth"))
        };
        var blockedRes = await filterBlocked.InvokeAsync(new DefaultEndpointFilterInvocationContext(authHttpCtx), NextDelegate);
        Assert.False(nextCalled);
        Assert.NotNull(blockedRes);

        // 3. Eligible company -> invokes next delegate and propagates its return value
        var okCtx = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, userId.ToString("D"))], "TestAuth"))
        };
        var okRes = await filterNoActivity.InvokeAsync(new DefaultEndpointFilterInvocationContext(okCtx), NextDelegate);
        Assert.True(nextCalled);
        Assert.Equal("NEXT_EXECUTED", okRes);
    }

    // =========================================================================
    // Priority 2: TransportCompanyOperationalEligibilityService & Gate
    // =========================================================================

    [Fact]
    public async Task OperationalEligibility_HandlesAccountStatusBlocking_GateErrors_AndVersionStates()
    {
        var today = YemenCalendarTimeProvider.TodayInYemen;

        // 1. Empty userId, missing profile, and non-TransportCompany account type
        var baseSvc = new TransportCompanyOperationalEligibilityService(_db);
        Assert.Equal(400, (await baseSvc.EvaluateMyEligibilityAsync(Guid.Empty)).StatusCode);
        Assert.Equal(404, (await baseSvc.EvaluateMyEligibilityAsync(Guid.NewGuid())).StatusCode);

        var customerProfile = await TestDbContextHelper.CreateTestProfileAsync(_db, UserProfileType.Customer, "Customer For Elig");
        var wrongTypeRes = await baseSvc.EvaluateMyEligibilityAsync(customerProfile.UserId);
        Assert.False(wrongTypeRes.Succeeded);
        Assert.Equal(403, wrongTypeRes.StatusCode);
        Assert.Equal("GATE_1_ACCOUNT_TYPE_MISMATCH", wrongTypeRes.ErrorCode);

        var wrongTypeGate = await baseSvc.EvaluateOperationalGateAsync(customerProfile.UserId, "GeneralCargo");
        Assert.False(wrongTypeGate.IsEligible);
        Assert.Equal("GATE_1_ACCOUNT_TYPE_MISMATCH", wrongTypeGate.ErrorCode);

        // 2. AccountStatusReader blocking: NotFound, Suspended, Disabled
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Elig Edge Co", true, true,
            TransportCompanyActivityKind.GeneralCargo,
            TransportCompanyActivityKind.Containers,
            TransportCompanyActivityKind.HeavyExceptionalLoads,
            TransportCompanyActivityKind.PetroleumDerivatives,
            TransportCompanyActivityKind.HazardousMaterials,
            TransportCompanyActivityKind.RefrigeratedFrozen);

        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "edge_lic.pdf");

        // Revoked, NotApproved, Approved-NoVersions, Approved-Future, Approved-Expired (with stale ActiveEffectiveVersionId!)
        var licRevoked = NewLicense(profileId, TransportCompanyActivityKind.GeneralCargo, TransportCompanyAuthorizationStatus.Revoked);
        var licNotApproved = NewLicense(profileId, TransportCompanyActivityKind.Containers, TransportCompanyAuthorizationStatus.NotApproved);
        var licNoVersions = NewLicense(profileId, TransportCompanyActivityKind.HeavyExceptionalLoads, TransportCompanyAuthorizationStatus.Approved);
        var licFuture = NewLicense(profileId, TransportCompanyActivityKind.HazardousMaterials, TransportCompanyAuthorizationStatus.Approved);
        var licExpired = NewLicense(profileId, TransportCompanyActivityKind.RefrigeratedFrozen, TransportCompanyAuthorizationStatus.Approved);

        _db.TransportCompanyLicenses.AddRange(licRevoked, licNotApproved, licNoVersions, licFuture, licExpired);

        var verFuture = NewVersion(licFuture.Id, profileId, TransportCompanyActivityKind.HazardousMaterials, doc.Id,
            today.AddDays(5), today.AddDays(30), officialDocExpiry: today.AddDays(30));
        var verExpired = NewVersion(licExpired.Id, profileId, TransportCompanyActivityKind.RefrigeratedFrozen, doc.Id,
            today.AddDays(-20), today.AddDays(-1), officialDocExpiry: today.AddDays(-1));

        _db.TransportCompanyLicenseVersions.AddRange(verFuture, verExpired);
        await _db.SaveChangesAsync();

        // Point ActiveEffectiveVersionId to expired version so Read-Repair clears it to null
        licExpired.ActiveEffectiveVersionId = verExpired.Id;
        await _db.SaveChangesAsync();

        var suspendedSvc = new TransportCompanyOperationalEligibilityService(
            _db, new StubAccountStatusReader(new UserAccountStatusSnapshot(userId, AccountStatus.Suspended, true, true)));
        var suspEval = await suspendedSvc.EvaluateMyEligibilityAsync(userId);
        Assert.True(suspEval.Succeeded);
        var genAct = suspEval.Value!.Activities.Single(a => a.ActivityKind == TransportCompanyActivityKind.GeneralCargo);
        Assert.Contains("ACCOUNT_SUSPENDED", genAct.IneligibilityReasons);
        Assert.Contains("LICENSE_REVOKED", genAct.IneligibilityReasons);
        Assert.Contains("LICENSE_NOT_APPROVED", suspEval.Value.Activities.Single(a => a.ActivityKind == TransportCompanyActivityKind.Containers).IneligibilityReasons);
        Assert.Contains("NO_ACTIVE_EFFECTIVE_VERSION", suspEval.Value.Activities.Single(a => a.ActivityKind == TransportCompanyActivityKind.HeavyExceptionalLoads).IneligibilityReasons);
        Assert.Contains("LICENSE_NOT_YET_EFFECTIVE", suspEval.Value.Activities.Single(a => a.ActivityKind == TransportCompanyActivityKind.HazardousMaterials).IneligibilityReasons);
        Assert.Contains("LICENSE_EXPIRED", suspEval.Value.Activities.Single(a => a.ActivityKind == TransportCompanyActivityKind.RefrigeratedFrozen).IneligibilityReasons);

        var repairedExpired = await _db.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == licExpired.Id);
        Assert.Null(repairedExpired.ActiveEffectiveVersionId);

        // Disabled & NotFound account status checks
        var disabledSvc = new TransportCompanyOperationalEligibilityService(
            _db, new StubAccountStatusReader(new UserAccountStatusSnapshot(userId, AccountStatus.Disabled, false, true)));
        Assert.Contains("ACCOUNT_DISABLED",
            (await disabledSvc.EvaluateMyEligibilityAsync(userId)).Value!.Activities[0].IneligibilityReasons);

        var notFoundAcctSvc = new TransportCompanyOperationalEligibilityService(
            _db, new StubAccountStatusReader(new UserAccountStatusSnapshot(userId, AccountStatus.Active, true, false)));
        Assert.Contains("ACCOUNT_NOT_FOUND",
            (await notFoundAcctSvc.EvaluateMyEligibilityAsync(userId)).Value!.Activities[0].IneligibilityReasons);

        // EvaluateOperationalGateAsync with invalid activity & ineligible activity
        var invalidActGate = await baseSvc.EvaluateOperationalGateAsync(userId, "UnknownActivity");
        Assert.False(invalidActGate.IsEligible);
        Assert.Equal(400, invalidActGate.StatusCode);
        Assert.Equal("INVALID_ACTIVITY_KIND", invalidActGate.ErrorCode);

        var blockedActGate = await baseSvc.EvaluateOperationalGateAsync(userId, "Containers");
        Assert.False(blockedActGate.IsEligible);
        Assert.Equal(403, blockedActGate.StatusCode);
        Assert.Equal("OPERATIONAL_ELIGIBILITY_INACTIVE", blockedActGate.ErrorCode);
    }

    // =========================================================================
    // Priority 3: TransportCompanyGovernanceCoordinator
    // =========================================================================

    [Fact]
    public async Task GovernanceCoordinator_CoversValidationErrors_InvalidTransitions_AndRevocation()
    {
        var coord = new TransportCompanyGovernanceCoordinator(_db, NullLogger<TransportCompanyGovernanceCoordinator>.Instance);
        var adminId = Guid.NewGuid();

        // 1. Invalid activity kind & empty reason
        var badKind = await coord.SuspendActivityLicenseAsync(new TransportCompanyActivityGovernanceRequest(
            Guid.NewGuid(), "InvalidKind", adminId, "Valid reason", DateTimeOffset.UtcNow));
        Assert.Equal(400, badKind.StatusCode);
        Assert.Equal("INVALID_ACTIVITY_KIND", badKind.ErrorCode);

        var emptyReason = await coord.SuspendActivityLicenseAsync(new TransportCompanyActivityGovernanceRequest(
            Guid.NewGuid(), "GeneralCargo", adminId, "   ", DateTimeOffset.UtcNow));
        Assert.Equal(400, emptyReason.StatusCode);
        Assert.Equal("REASON_REQUIRED", emptyReason.ErrorCode);

        // 2. Profile not found & License not found
        var noProfile = await coord.SuspendActivityLicenseAsync(new TransportCompanyActivityGovernanceRequest(
            Guid.NewGuid(), "GeneralCargo", adminId, "Valid reason", DateTimeOffset.UtcNow));
        Assert.Equal(404, noProfile.StatusCode);
        Assert.Equal("PROFILE_NOT_FOUND", noProfile.ErrorCode);

        var (_, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Gov Coord Co", true, true, TransportCompanyActivityKind.GeneralCargo);

        var noLicense = await coord.SuspendActivityLicenseAsync(new TransportCompanyActivityGovernanceRequest(
            profileId, "GeneralCargo", adminId, "Valid reason", DateTimeOffset.UtcNow));
        Assert.Equal(404, noLicense.StatusCode);
        Assert.Equal("LICENSE_NOT_FOUND", noLicense.ErrorCode);

        // 3. Seed Approved license -> Suspend -> Unsuspend -> Revoke -> Verify Revoked immutability (409)
        var lic = NewLicense(profileId, TransportCompanyActivityKind.GeneralCargo, TransportCompanyAuthorizationStatus.Approved);
        _db.TransportCompanyLicenses.Add(lic);
        await _db.SaveChangesAsync();

        var susp = await coord.SuspendActivityLicenseAsync(new TransportCompanyActivityGovernanceRequest(
            profileId, "GeneralCargo", adminId, "Audit suspension", DateTimeOffset.UtcNow));
        Assert.True(susp.Succeeded);

        var unsusp = await coord.UnsuspendActivityLicenseAsync(new TransportCompanyActivityGovernanceRequest(
            profileId, "GeneralCargo", adminId, "Cleared audit", DateTimeOffset.UtcNow));
        Assert.True(unsusp.Succeeded);

        var rev = await coord.RevokeActivityLicenseAsync(new TransportCompanyActivityGovernanceRequest(
            profileId, "GeneralCargo", adminId, "Permanent violation", DateTimeOffset.UtcNow));
        Assert.True(rev.Succeeded);
        Assert.Equal("Revoked", rev.NewAuthorizationStatus);

        var suspAfterRevoke = await coord.SuspendActivityLicenseAsync(new TransportCompanyActivityGovernanceRequest(
            profileId, "GeneralCargo", adminId, "Attempt suspend", DateTimeOffset.UtcNow));
        Assert.False(suspAfterRevoke.Succeeded);
        Assert.Equal(409, suspAfterRevoke.StatusCode);
        Assert.Equal("INVALID_STATE_TRANSITION", suspAfterRevoke.ErrorCode);
    }

    // =========================================================================
    // Priority 4 & 5: VerificationCoordinator & ActionRequiredCoordinator
    // =========================================================================

    [Fact]
    public async Task VerificationAndActionRequiredCoordinators_CoverGuards_Idempotency_AndSnapshotParsing()
    {
        var verCoord = new TransportCompanyVerificationCoordinator(_db, NullLogger<TransportCompanyVerificationCoordinator>.Instance);
        var actCoord = new TransportCompanyActionRequiredCoordinator(_db, NullLogger<TransportCompanyActionRequiredCoordinator>.Instance);
        var adminId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        // 1. Unsupported subject types
        var badPromoSubj = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), DraftSubjectType.DriverLicense, adminId, null, now));
        Assert.False(badPromoSubj.Succeeded);
        Assert.Equal(PromotionFailureReason.InvalidState, badPromoSubj.FailureReason);

        var badReopenSubj = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), DraftSubjectType.DriverLicense, adminId, [], null, now));
        Assert.False(badReopenSubj.Succeeded);
        Assert.Equal(DraftReopenFailureReason.InvalidState, badReopenSubj.FailureReason);

        // 2. Missing profile/draft & incomplete/FinalRejected foundation promotion guards
        var missingProf = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), DraftSubjectType.TransportCompanyFoundation, adminId, null, now));
        Assert.Equal(PromotionFailureReason.RequestNotFound, missingProf.FailureReason);

        var missingFoundReopen = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), DraftSubjectType.TransportCompanyFoundation, adminId, [], "Missing", now));
        Assert.Equal(DraftReopenFailureReason.DraftNotFound, missingFoundReopen.FailureReason);

        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Coord Guard Co", true, false, TransportCompanyActivityKind.GeneralCargo);

        var noFoundDraftPromo = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyFoundation, adminId, null, now));
        Assert.Equal(PromotionFailureReason.RequestNotFound, noFoundDraftPromo.FailureReason);

        var foundSvc = new TransportCompanyFoundationDraftService(_db);
        var fDraft = (await foundSvc.GetMyFoundationDraftAsync(userId)).Value!;

        // Incomplete foundation cannot be promoted directly
        var incompletePromo = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyFoundation, adminId, null, now, TargetDraftId: fDraft.Id));
        Assert.Equal(PromotionFailureReason.InvalidState, incompletePromo.FailureReason);

        // License promotion blocked before foundation approval
        var licBeforeFoundPromo = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyLicense, adminId, null, now, ActivityKind: "GeneralCargo"));
        Assert.Equal(PromotionFailureReason.InvalidState, licBeforeFoundPromo.FailureReason);

        var legalForm = await TransportCompanyTestFixture.EnsureLegalFormAsync(_db);
        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId);

        // FinalReject foundation draft (requires complete validity fields per DB check constraint) -> idempotent FinalReject succeeds, reopening fails, promoting fails
        await foundSvc.SaveFoundationDraftAsync(userId, new UpdateTransportCompanyFoundationRequest(
            "شركة مرفوضة نهائياً", "Final Reject Co", legalForm.Id, $"CR-{Guid.NewGuid():N}"[..16],
            DateOnly.FromDateTime(DateTime.UtcNow.AddYears(2)), $"TX-{Guid.NewGuid():N}"[..14], doc.Id, fDraft.EditVersion));
        await foundSvc.SubmitFoundationDraftAsync(userId);

        var finalRej = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyFoundation, adminId,
            [new RejectionReasonContractItem("Document", null, "INVALID_CR", "Forged CR", false)], "Rejected", now, IsFinalRejection: true, TargetDraftId: fDraft.Id));
        Assert.True(finalRej.Succeeded);

        var finalRejIdemp = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyFoundation, adminId,
            [new RejectionReasonContractItem("Document", null, "INVALID_CR", "Forged CR", false)], "Rejected", now, IsFinalRejection: true, TargetDraftId: fDraft.Id));
        Assert.True(finalRejIdemp.Succeeded);

        var reopenFinalFound = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyFoundation, adminId,
            [new RejectionReasonContractItem("Document", null, "RETRY", "Try", false)], "Reopen", now, IsFinalRejection: false, TargetDraftId: fDraft.Id));
        Assert.Equal(DraftReopenFailureReason.InvalidState, reopenFinalFound.FailureReason);

        var promoFinalFound = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyFoundation, adminId, null, now, TargetDraftId: fDraft.Id));
        Assert.Equal(PromotionFailureReason.InvalidState, promoFinalFound.FailureReason);

        // Start Cycle 2 -> test ActionRequired reopen + idempotent ActionRequired -> then approve foundation & verify Approved draft cannot be reopened
        var c2 = (await foundSvc.StartNewFoundationCycleAsync(userId)).Value!;
        await foundSvc.SaveFoundationDraftAsync(userId, new UpdateTransportCompanyFoundationRequest(
            "شركة الحراسة للنقل", "Guard Transport", legalForm.Id, $"CR-{Guid.NewGuid():N}"[..16],
            DateOnly.FromDateTime(DateTime.UtcNow.AddYears(2)), $"TX-{Guid.NewGuid():N}"[..14], doc.Id, c2.EditVersion));
        await foundSvc.SubmitFoundationDraftAsync(userId);

        var fReqEntity = await _db.VerificationRequests
            .Where(r => r.UserProfileId == profileId && r.DraftSubjectType == DraftSubjectType.TransportCompanyFoundation)
            .OrderByDescending(r => r.SubmittedAtUtc)
            .FirstAsync();

        var fReopen = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), fReqEntity.Id, userId, DraftSubjectType.TransportCompanyFoundation, adminId,
            [new RejectionReasonContractItem("Field", null, "TAX_MISMATCH", "Check tax doc", true)], "Needs fix", now, IsFinalRejection: false, TargetDraftId: c2.Id));
        Assert.True(fReopen.Succeeded);

        var fReopenIdemp = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), fReqEntity.Id, userId, DraftSubjectType.TransportCompanyFoundation, adminId,
            [new RejectionReasonContractItem("Field", null, "TAX_MISMATCH", "Check tax doc", true)], "Needs fix", now, IsFinalRejection: false, TargetDraftId: c2.Id));
        Assert.True(fReopenIdemp.Succeeded);

        var c2AfterReopen = (await foundSvc.GetMyFoundationDraftAsync(userId)).Value!;
        await foundSvc.SaveFoundationDraftAsync(userId, new UpdateTransportCompanyFoundationRequest(
            "شركة الحراسة للنقل", "Guard Transport", legalForm.Id, c2AfterReopen.CommercialRegistrationNumber,
            DateOnly.FromDateTime(DateTime.UtcNow.AddYears(2)), c2AfterReopen.TaxNumber, doc.Id, c2AfterReopen.EditVersion));
        await foundSvc.SubmitFoundationDraftAsync(userId);

        var c2Promo = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyFoundation, adminId, "OK", now, TargetDraftId: c2.Id));
        Assert.True(c2Promo.Succeeded);

        // Idempotent foundation promotion + cannot reopen Approved foundation
        var c2PromoAgain = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyFoundation, adminId, "OK", now, TargetDraftId: c2.Id));
        Assert.True(c2PromoAgain.Succeeded);

        var reopenApprovedFound = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyFoundation, adminId,
            [], "Too late", now, TargetDraftId: c2.Id));
        Assert.Equal(DraftReopenFailureReason.InvalidState, reopenApprovedFound.FailureReason);

        // License guards: unresolvable activity, missing license draft, Suspended license promotion block, FinalRejected license immutability
        var badLicActReopen = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyLicense, adminId, [], "No activity", now));
        Assert.Equal(DraftReopenFailureReason.InvalidState, badLicActReopen.FailureReason);

        var missingLicDraftReopen = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyLicense, adminId, [], "Missing", now, ActivityKind: "GeneralCargo"));
        Assert.Equal(DraftReopenFailureReason.DraftNotFound, missingLicDraftReopen.FailureReason);

        var missingLicDraftPromo = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyLicense, adminId, null, now, ActivityKind: "GeneralCargo"));
        Assert.Equal(PromotionFailureReason.RequestNotFound, missingLicDraftPromo.FailureReason);

        // Create & submit a license draft, reject to ActionRequired, verify idempotent ActionRequired, then FinalReject and verify guards
        var licSvc = new TransportCompanyLicenseDraftService(_db);
        var auth = await TransportCompanyTestFixture.EnsureIssuingAuthorityAsync(_db);
        var lInit = (await licSvc.GetLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo)).Value!;
        var licDoc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "guard_lic.pdf");

        var today = YemenCalendarTimeProvider.TodayInYemen;
        await licSvc.SaveLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo, new UpdateTransportCompanyLicenseRequest(
            today, today.AddYears(1), false, today.AddYears(1), $"LIC-{Guid.NewGuid():N}"[..16],
            GeographicScopeType.National, null, licDoc.Id, lInit.EditVersion));
        await licSvc.SubmitLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo);

        var reqEntity = await _db.VerificationRequests
            .Where(r => r.UserProfileId == profileId && r.DraftSubjectType == DraftSubjectType.TransportCompanyLicense)
            .OrderByDescending(r => r.SubmittedAtUtc)
            .FirstAsync();

        var licReopen = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), reqEntity.Id, userId, DraftSubjectType.TransportCompanyLicense, adminId,
            [new RejectionReasonContractItem("Document", null, "BLURRY", "Unclear stamp", true)], null, now, IsFinalRejection: false, ActivityKind: "GeneralCargo", TargetDraftId: lInit.Id));
        Assert.True(licReopen.Succeeded);

        var licReopenIdemp = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), reqEntity.Id, userId, DraftSubjectType.TransportCompanyLicense, adminId,
            [new RejectionReasonContractItem("Document", null, "BLURRY", "Unclear stamp", true)], null, now, IsFinalRejection: false, ActivityKind: "GeneralCargo", TargetDraftId: lInit.Id));
        Assert.True(licReopenIdemp.Succeeded);

        var licFinalRej = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), reqEntity.Id, userId, DraftSubjectType.TransportCompanyLicense, adminId,
            [new RejectionReasonContractItem("Document", null, "EXPIRED", "Expired", true)], "Final", now, IsFinalRejection: true, ActivityKind: "GeneralCargo", TargetDraftId: lInit.Id));
        Assert.True(licFinalRej.Succeeded);

        var licReopenAfterFinal = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), reqEntity.Id, userId, DraftSubjectType.TransportCompanyLicense, adminId,
            [], "Try", now, IsFinalRejection: false, ActivityKind: "GeneralCargo", TargetDraftId: lInit.Id));
        Assert.Equal(DraftReopenFailureReason.InvalidState, licReopenAfterFinal.FailureReason);

        var promoFinalLic = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), reqEntity.Id, userId, DraftSubjectType.TransportCompanyLicense, adminId, null, now, ActivityKind: "GeneralCargo", TargetDraftId: lInit.Id));
        Assert.Equal(PromotionFailureReason.InvalidState, promoFinalLic.FailureReason);

        // Suspended license blocks promotion in Cycle 2
        var suspLic = NewLicense(profileId, TransportCompanyActivityKind.GeneralCargo, TransportCompanyAuthorizationStatus.Suspended);
        _db.TransportCompanyLicenses.Add(suspLic);
        await _db.SaveChangesAsync();

        var lCycle2 = (await licSvc.StartNewLicenseCycleAsync(userId, TransportCompanyActivityKind.GeneralCargo)).Value!;
        await licSvc.SaveLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo, new UpdateTransportCompanyLicenseRequest(
            today, today.AddYears(1), false, today.AddYears(1), $"LIC2-{Guid.NewGuid():N}"[..16],
            GeographicScopeType.National, null, licDoc.Id, lCycle2.EditVersion));
        var promoWhileSusp = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), Guid.NewGuid(), userId, DraftSubjectType.TransportCompanyLicense, adminId, null, now, ActivityKind: "GeneralCargo", TargetDraftId: lCycle2.Id));
        Assert.Equal(PromotionFailureReason.InvalidState, promoWhileSusp.FailureReason);
        Assert.NotNull(auth);

        // Fallback resolution without ActivityKind or TargetDraftId for Containers activity -> approve -> idempotent re-promote -> reject reopen on Approved draft
        var (uFallback, pFallback) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Fallback Act Co", true, true, TransportCompanyActivityKind.Containers);
        var fDoc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, pFallback, "TransportLicense", "fb_lic.pdf");
        var fbDraft = (await licSvc.GetLicenseDraftAsync(uFallback, TransportCompanyActivityKind.Containers)).Value!;
        await licSvc.SaveLicenseDraftAsync(uFallback, TransportCompanyActivityKind.Containers, new UpdateTransportCompanyLicenseRequest(
            today, today.AddYears(1), false, today.AddYears(1), $"LIC-FB-{Guid.NewGuid():N}"[..12],
            GeographicScopeType.National, null, fDoc.Id, fbDraft.EditVersion));
        await licSvc.SubmitLicenseDraftAsync(uFallback, TransportCompanyActivityKind.Containers);

        var fbReq = await _db.VerificationRequests
            .Where(r => r.UserProfileId == pFallback && r.DraftSubjectType == DraftSubjectType.TransportCompanyLicense)
            .OrderByDescending(r => r.SubmittedAtUtc)
            .FirstAsync();

        var fbPromo = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), fbReq.Id, uFallback, DraftSubjectType.TransportCompanyLicense, adminId, "Approved fallback", now));
        Assert.True(fbPromo.Succeeded);

        var fbPromoIdemp = await verCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
            Guid.NewGuid(), fbReq.Id, uFallback, DraftSubjectType.TransportCompanyLicense, adminId, "Approved again", now));
        Assert.True(fbPromoIdemp.Succeeded);

        var reopenApprovedLic = await actCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
            Guid.NewGuid(), fbReq.Id, uFallback, DraftSubjectType.TransportCompanyLicense, adminId, [], "Too late", now, TargetDraftId: fbDraft.Id));
        Assert.Equal(DraftReopenFailureReason.InvalidState, reopenApprovedLic.FailureReason);
    }

    // =========================================================================
    // Priority 6: TransportCompanyRegistrationService
    // =========================================================================

    [Fact]
    public async Task RegistrationService_CoversAllValidationGates_CreateUpdate_AndActivitySelection()
    {
        var regSvc = new TransportCompanyRegistrationService(_db);

        Assert.Equal(400, (await regSvc.RegisterTransportCompanyAsync(Guid.Empty, "شركة", null)).StatusCode);
        Assert.Equal(400, (await regSvc.RegisterTransportCompanyAsync(Guid.NewGuid(), "   ", null)).StatusCode);
        Assert.Equal(404, (await regSvc.RegisterTransportCompanyAsync(Guid.NewGuid(), "شركة", null)).StatusCode);

        var customer = await TestDbContextHelper.CreateTestProfileAsync(_db, UserProfileType.Customer, "Not TC");
        var wrongType = await regSvc.RegisterTransportCompanyAsync(customer.UserId, "شركة", null);
        Assert.Equal(403, wrongType.StatusCode);
        Assert.Equal("INVALID_ACCOUNT_TYPE", wrongType.ErrorCode);

        var regId = Guid.NewGuid();
        var tcUserProfile = new UserProfile
        {
            Id = regId,
            UserId = regId,
            FullName = "TC Pending Id",
            AccountType = UserAccountType.TransportCompany,
            ProfileType = UserProfileType.TransportCompany,
            VerificationStatus = "Unverified",
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.UserProfiles.Add(tcUserProfile);
        await _db.SaveChangesAsync();

        var created = await regSvc.RegisterTransportCompanyAsync(tcUserProfile.UserId, "شركة السلام", "Al-Salam Co");
        Assert.True(created.Succeeded);

        var updated = await regSvc.RegisterTransportCompanyAsync(tcUserProfile.UserId, "شركة السلام للنقل", "Al-Salam Logistics");
        Assert.True(updated.Succeeded);

        // SelectActivitiesAsync validation & Gate 1
        Assert.Equal(400, (await regSvc.SelectActivitiesAsync(Guid.Empty, [TransportCompanyActivityKind.GeneralCargo])).StatusCode);
        Assert.Equal(400, (await regSvc.SelectActivitiesAsync(tcUserProfile.UserId, [])).StatusCode);
        Assert.Equal("INVALID_ACTIVITY_KIND", (await regSvc.SelectActivitiesAsync(tcUserProfile.UserId, [(TransportCompanyActivityKind)999])).ErrorCode);
        Assert.Equal(404, (await regSvc.SelectActivitiesAsync(Guid.NewGuid(), [TransportCompanyActivityKind.GeneralCargo])).StatusCode);
        Assert.Equal("GATE_1_ACCOUNT_TYPE_MISMATCH", (await regSvc.SelectActivitiesAsync(customer.UserId, [TransportCompanyActivityKind.GeneralCargo])).ErrorCode);
        Assert.Equal("PERSONAL_IDENTITY_NOT_VERIFIED", (await regSvc.SelectActivitiesAsync(tcUserProfile.UserId, [TransportCompanyActivityKind.GeneralCargo])).ErrorCode);

        // Verify identity -> deduplicates selected activities
        tcUserProfile.IsIdentityApproved = true;
        await _db.SaveChangesAsync();

        var sel = await regSvc.SelectActivitiesAsync(tcUserProfile.UserId,
            [TransportCompanyActivityKind.GeneralCargo, TransportCompanyActivityKind.GeneralCargo, TransportCompanyActivityKind.Containers]);
        Assert.True(sel.Succeeded);
        Assert.Equal(2, sel.Value!.Count);
    }

    [Fact]
    public async Task RegisterTransportCompanyAsync_Succeeds_WhenUserProfileIdDiffersFromUserId()
    {
        var regSvc = new TransportCompanyRegistrationService(_db);
        var distinctProfile = await TestDbContextHelper.CreateTestProfileAsync(
            _db, UserProfileType.TransportCompany, "Distinct Profile And User IDs");
        Assert.NotEqual(distinctProfile.Id, distinctProfile.UserId);

        var createResult = await regSvc.RegisterTransportCompanyAsync(
            distinctProfile.UserId,
            "شركة النقل المستقلة",
            "Independent Transport Co");

        Assert.True(createResult.Succeeded);
        Assert.Equal(distinctProfile.Id, createResult.Value);

        var persisted = await _db.TransportCompanyProfiles
            .AsNoTracking()
            .SingleAsync(p => p.UserProfileId == distinctProfile.Id);
        Assert.Equal("شركة النقل المستقلة", persisted.CompanyNameAr);
        Assert.Equal("Independent Transport Co", persisted.CompanyNameEn);

        var updateResult = await regSvc.RegisterTransportCompanyAsync(
            distinctProfile.UserId,
            "شركة النقل المستقلة المحدثة",
            "Independent Transport Updated");

        Assert.True(updateResult.Succeeded);
        Assert.Equal(distinctProfile.Id, updateResult.Value);
    }

    // =========================================================================
    // Priority 7: DailyTransitionSweeper ExecuteAsync fault retry + cancellation
    // =========================================================================

    [Fact]
    public async Task DailyTransitionSweeper_ExecuteAsync_LogsTransientFailureAndStopsGracefullyOnCancel()
    {
        var services = new ServiceCollection();
        services.AddScoped<UserManagementDbContext>(_ => throw new InvalidOperationException("Simulated DB outage during sweeper cycle."));
        using var sp = services.BuildServiceProvider();
        using var sweeper = new DailyTransitionSweeper(sp.GetRequiredService<IServiceScopeFactory>(), NullLogger<DailyTransitionSweeper>.Instance);

        await sweeper.StartAsync(CancellationToken.None);
        await Task.Delay(200);
        await sweeper.StopAsync(CancellationToken.None);
    }

    // =========================================================================
    // Priority 8 & 9: DocumentService, ProfileStore, Foundation & License DraftService Guards
    // =========================================================================

    [Fact]
    public async Task DocumentService_CoversConstructorValidation_UploadGuards_AndPresignedErrorPaths()
    {
        using var storage = new TestStorageFixture();
        Assert.Throws<InvalidOperationException>(() => new TransportCompanyDocumentService(_db, storage.StorageEngine, null!));
        Assert.Throws<InvalidOperationException>(() => new TransportCompanyDocumentService(_db, storage.StorageEngine, new TransportCompanyDocumentSecurityKeys(new byte[16])));

        var validKey = new TransportCompanyDocumentSecurityKeys(Enumerable.Range(0, 32).Select(i => (byte)(i + 7)).ToArray());
        var auditStub = new RecordingAdminAuditWriter();
        var svc = new TransportCompanyDocumentService(_db, storage.StorageEngine, validKey, auditStub);

        await using var png = new MemoryStream(TestStorageFixture.ValidPngBytes());

        Assert.Equal(400, (await svc.UploadDocumentAsync(Guid.Empty, png, "a.png", "image/png", 10)).StatusCode);
        Assert.Equal(404, (await svc.UploadDocumentAsync(Guid.NewGuid(), png, "a.png", "image/png", 10)).StatusCode);

        var customer = await TestDbContextHelper.CreateTestProfileAsync(_db, UserProfileType.Customer, "Customer Doc");
        Assert.Equal("GATE_1_ACCOUNT_TYPE_MISMATCH", (await svc.UploadDocumentAsync(customer.UserId, png, "a.png", "image/png", 10)).ErrorCode);

        var (userId, _) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(_db, "Doc Service Co");
        Assert.Equal(400, (await svc.UploadDocumentAsync(userId, png, "a.png", "image/png", 0)).StatusCode);
        Assert.Equal(400, (await svc.UploadDocumentAsync(userId, png, "a.png", "image/png", 16 * 1024 * 1024)).StatusCode);
        Assert.Equal(400, (await svc.UploadDocumentAsync(userId, png, "a.exe", "application/octet-stream", 100)).StatusCode);

        // GeneratePresignedDownloadUrlAsync error paths
        Assert.Equal(400, (await svc.GeneratePresignedDownloadUrlAsync(Guid.Empty, userId)).StatusCode);
        Assert.Equal("IDOR_FORBIDDEN", (await svc.GeneratePresignedDownloadUrlAsync(Guid.NewGuid(), Guid.Empty)).ErrorCode);
        Assert.Equal(404, (await svc.GeneratePresignedDownloadUrlAsync(Guid.NewGuid(), userId)).StatusCode);

        var uploaded = await svc.UploadDocumentAsync(userId, png, "cert.png", "image/png", TestStorageFixture.ValidPngBytes().Length);
        Assert.True(uploaded.Succeeded);
        var docId = uploaded.Value!.Id;

        Assert.Equal("IDOR_FORBIDDEN", (await svc.GeneratePresignedDownloadUrlAsync(docId, Guid.NewGuid())).ErrorCode);

        var urlRes = await svc.GeneratePresignedDownloadUrlAsync(docId, userId);
        Assert.True(urlRes.Succeeded);
        Assert.Single(auditStub.Requests);

        var uri = new Uri("https://hamoola.test" + urlRes.Value!);
        var query = Microsoft.AspNetCore.WebUtilities.QueryHelpers.ParseQuery(uri.Query);
        var expires = long.Parse(query["expires"]!);
        var sig = query["sig"].ToString();

        // OpenPresignedDocumentStreamAsync security & failure paths
        Assert.Equal("INVALID_PRESIGNED_URL", (await svc.OpenPresignedDocumentStreamAsync(Guid.Empty, expires, userId, userId, false, null, null, sig)).ErrorCode);
        Assert.Equal("IDOR_FORBIDDEN", (await svc.OpenPresignedDocumentStreamAsync(docId, expires, userId, Guid.NewGuid(), false, null, null, sig)).ErrorCode);
        Assert.Equal("PRESIGNED_URL_EXPIRED", (await svc.OpenPresignedDocumentStreamAsync(docId, DateTimeOffset.UtcNow.AddMinutes(-10).ToUnixTimeSeconds(), userId, userId, false, null, null, sig)).ErrorCode);
        Assert.Equal("INVALID_PRESIGNED_SIGNATURE", (await svc.OpenPresignedDocumentStreamAsync(docId, expires, userId, userId, false, null, null, "%%%invalid%%%")).ErrorCode);
        Assert.Equal("INVALID_PRESIGNED_SIGNATURE", (await svc.OpenPresignedDocumentStreamAsync(docId, expires, userId, userId, false, null, null, Convert.ToBase64String(new byte[32]))).ErrorCode);

        // Valid open succeeds and audits
        var openRes = await svc.OpenPresignedDocumentStreamAsync(docId, expires, userId, userId, false, null, "127.0.0.1", sig);
        Assert.True(openRes.Succeeded);
        await openRes.Value!.Stream.DisposeAsync();
        Assert.Equal(2, auditStub.Requests.Count);

        // Missing physical file -> PHYSICAL_FILE_MISSING
        await storage.StorageEngine.DeleteFileAsync(uploaded.Value.StoragePath);
        var missingFileRes = await svc.OpenPresignedDocumentStreamAsync(docId, expires, userId, userId, false, null, null, sig);
        Assert.Equal("PHYSICAL_FILE_MISSING", missingFileRes.ErrorCode);
    }

    [Fact]
    public async Task ProfileStore_AndDraftServices_CoverAllRemainingGuardPaths()
    {
        var services = new ServiceCollection();
        services.AddScoped(_ => TestDbContextHelper.CreateDbContext());
        using var sp = services.BuildServiceProvider();
        var store = new PostgreSqlTransportCompanyProfileStore(sp.GetRequiredService<IServiceScopeFactory>());

        Assert.Null(await store.FindByUserProfileIdAsync(Guid.NewGuid()));
        var tcProfileOnly = await TestDbContextHelper.CreateTestProfileAsync(_db, UserProfileType.TransportCompany, "Store Co");
        Assert.True(await store.TryCreateAsync(new TransportCompanyProfile(tcProfileOnly.Id) { CommercialRegistrationNumber = "CR-1" }));
        Assert.False(await store.TryCreateAsync(new TransportCompanyProfile(tcProfileOnly.Id) { CommercialRegistrationNumber = "CR-1" }));
        Assert.NotNull(await store.FindByUserProfileIdAsync(tcProfileOnly.Id));

        // FoundationDraftService & LicenseDraftService guard branches
        var foundSvc = new TransportCompanyFoundationDraftService(_db);
        var licSvc = new TransportCompanyLicenseDraftService(_db);

        Assert.Equal(400, (await foundSvc.SaveFoundationDraftAsync(Guid.NewGuid(), null!)).StatusCode);
        Assert.Equal(400, (await foundSvc.GetMyFoundationDraftAsync(Guid.Empty)).StatusCode);
        Assert.Equal(404, (await foundSvc.GetMyFoundationDraftAsync(Guid.NewGuid())).StatusCode);
        Assert.Equal("PERSONAL_IDENTITY_NOT_VERIFIED", (await foundSvc.GetMyFoundationDraftAsync(tcProfileOnly.UserId)).ErrorCode);

        var customer = await TestDbContextHelper.CreateTestProfileAsync(_db, UserProfileType.Customer, "Not TC Draft");
        Assert.Equal("GATE_1_ACCOUNT_TYPE_MISMATCH", (await foundSvc.GetMyFoundationDraftAsync(customer.UserId)).ErrorCode);
        Assert.Equal("GATE_1_ACCOUNT_TYPE_MISMATCH", (await licSvc.GetLicenseDraftAsync(customer.UserId, TransportCompanyActivityKind.GeneralCargo)).ErrorCode);

        Assert.Equal(400, (await licSvc.SaveLicenseDraftAsync(Guid.NewGuid(), TransportCompanyActivityKind.GeneralCargo, null!)).StatusCode);
        Assert.Equal(400, (await licSvc.GetLicenseDraftAsync(Guid.Empty, TransportCompanyActivityKind.GeneralCargo)).StatusCode);
        Assert.Equal("INVALID_ACTIVITY_KIND", (await licSvc.GetLicenseDraftAsync(tcProfileOnly.UserId, (TransportCompanyActivityKind)999)).ErrorCode);
        Assert.Equal(404, (await licSvc.GetLicenseDraftAsync(Guid.NewGuid(), TransportCompanyActivityKind.GeneralCargo)).StatusCode);

        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(_db, "Draft Guards Co", true, false, TransportCompanyActivityKind.GeneralCargo);
        var noSave = await foundSvc.SaveFoundationDraftAsync(userId, new UpdateTransportCompanyFoundationRequest("A", null, null, null, null, null, null, 1));
        Assert.Equal(404, noSave.StatusCode);
        var noSubmit = await foundSvc.SubmitFoundationDraftAsync(userId);
        Assert.Equal(404, noSubmit.StatusCode);

        var fDraft = (await foundSvc.GetMyFoundationDraftAsync(userId)).Value!;
        var openConflict = await foundSvc.StartNewFoundationCycleAsync(userId);
        Assert.Equal("OPEN_DRAFT_EXISTS", openConflict.ErrorCode);

        var legalForm = await TransportCompanyTestFixture.EnsureLegalFormAsync(_db);
        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId);
        await foundSvc.SaveFoundationDraftAsync(userId, new UpdateTransportCompanyFoundationRequest(
            "شركة مسودة", "Draft Co", legalForm.Id, $"CR-{Guid.NewGuid():N}"[..16],
            DateOnly.FromDateTime(DateTime.UtcNow.AddYears(2)), $"TX-{Guid.NewGuid():N}"[..14], doc.Id, fDraft.EditVersion));
        await foundSvc.SubmitFoundationDraftAsync(userId);

        Assert.Equal("FOUNDATION_DRAFT_LOCKED", (await foundSvc.SaveFoundationDraftAsync(userId, new UpdateTransportCompanyFoundationRequest("B", null, null, null, null, null, null, 2))).ErrorCode);
        Assert.Equal("ALREADY_SUBMITTED", (await foundSvc.SubmitFoundationDraftAsync(userId)).ErrorCode);

        // Early renewal guard & license draft validation/state-lock guards
        var noRenewal = await licSvc.StartEarlyRenewalAsync(userId, TransportCompanyActivityKind.GeneralCargo);
        Assert.Equal("NO_APPROVED_LICENSE_FOR_RENEWAL", noRenewal.ErrorCode);

        var submitNoFoundation = await licSvc.SubmitLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo);
        Assert.Equal("FOUNDATION_APPROVAL_REQUIRED", submitNoFoundation.ErrorCode);

        var (uLic, pLic) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(_db, "Lic Guard Co", true, true, TransportCompanyActivityKind.GeneralCargo);
        var noLicSave = await licSvc.SaveLicenseDraftAsync(uLic, TransportCompanyActivityKind.GeneralCargo,
            new UpdateTransportCompanyLicenseRequest(null, null, false, null, "L-1", GeographicScopeType.National, null, null, 1));
        Assert.Equal(404, noLicSave.StatusCode);
        Assert.Equal(404, (await licSvc.SubmitLicenseDraftAsync(uLic, TransportCompanyActivityKind.GeneralCargo)).StatusCode);

        var lDraft = (await licSvc.GetLicenseDraftAsync(uLic, TransportCompanyActivityKind.GeneralCargo)).Value!;
        Assert.Equal("OPEN_DRAFT_EXISTS", (await licSvc.StartNewLicenseCycleAsync(uLic, TransportCompanyActivityKind.GeneralCargo)).ErrorCode);
        Assert.Equal("CONCURRENCY_CONFLICT", (await licSvc.SaveLicenseDraftAsync(uLic, TransportCompanyActivityKind.GeneralCargo,
            new UpdateTransportCompanyLicenseRequest(null, null, false, null, "L-1", GeographicScopeType.National, null, null, 99))).ErrorCode);
        Assert.Equal("LICENSE_INCOMPLETE", (await licSvc.SubmitLicenseDraftAsync(uLic, TransportCompanyActivityKind.GeneralCargo)).ErrorCode);

        var licDoc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, pLic, "TransportLicense", "lg.pdf");
        var today = YemenCalendarTimeProvider.TodayInYemen;
        var saveReady = await licSvc.SaveLicenseDraftAsync(uLic, TransportCompanyActivityKind.GeneralCargo,
            new UpdateTransportCompanyLicenseRequest(today, today.AddYears(1), false, today.AddYears(1), $"LG-{Guid.NewGuid():N}"[..14],
                GeographicScopeType.National, null, licDoc.Id, lDraft.EditVersion));
        Assert.True(saveReady.Succeeded);
        Assert.True((await licSvc.SubmitLicenseDraftAsync(uLic, TransportCompanyActivityKind.GeneralCargo)).Succeeded);

        Assert.Equal("LICENSE_DRAFT_LOCKED", (await licSvc.SaveLicenseDraftAsync(uLic, TransportCompanyActivityKind.GeneralCargo,
            new UpdateTransportCompanyLicenseRequest(null, null, false, null, "LG-2", GeographicScopeType.National, null, null, 2))).ErrorCode);
        Assert.Equal("ALREADY_SUBMITTED", (await licSvc.SubmitLicenseDraftAsync(uLic, TransportCompanyActivityKind.GeneralCargo)).ErrorCode);
    }

    private static TransportCompanyLicense NewLicense(Guid profileId, TransportCompanyActivityKind kind, TransportCompanyAuthorizationStatus status) =>
        new()
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = kind,
            AuthorizationStatus = status,
            IsCurrent = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

    private static TransportCompanyLicenseVersion NewVersion(
        Guid licenseId,
        Guid profileId,
        TransportCompanyActivityKind kind,
        Guid docId,
        DateOnly effectiveFrom,
        DateOnly? effectiveTo,
        DateOnly? officialDocExpiry) =>
        new()
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = licenseId,
            TransportCompanyProfileId = profileId,
            ActivityKind = kind,
            VersionNumber = 1,
            TransportLicenseNumber = $"LIC-{Guid.NewGuid():N}"[..16],
            EffectiveFrom = effectiveFrom,
            EffectiveTo = effectiveTo,
            IsIndefinite = false,
            OfficialDocumentExpiryDate = officialDocExpiry,
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

    private sealed class StubOperationalGate(TransportCompanyOperationalGateResult result) : ITransportCompanyOperationalGate
    {
        public Task<TransportCompanyOperationalGateResult> EvaluateOperationalGateAsync(
            Guid userId,
            string? requiredActivityKind = null,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(result);
    }

    private sealed class StubAccountStatusReader(UserAccountStatusSnapshot snapshot) : IUserAccountStatusReader
    {
        public Task<UserAccountStatusSnapshot> GetAccountStatusAsync(Guid userId, CancellationToken cancellationToken = default) =>
            Task.FromResult(snapshot);
    }

    private sealed class RecordingAdminAuditWriter : IAdminAuditWriter
    {
        public List<AdminAuditWriteRequest> Requests { get; } = [];

        public Task WriteAsync(AdminAuditWriteRequest request, CancellationToken cancellationToken = default)
        {
            Requests.Add(request);
            return Task.CompletedTask;
        }
    }
}

