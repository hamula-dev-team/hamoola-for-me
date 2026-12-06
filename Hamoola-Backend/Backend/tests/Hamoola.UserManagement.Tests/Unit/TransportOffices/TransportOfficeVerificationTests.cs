using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Coordinators;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Infrastructure.TransportOffices;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.TransportOffices;

public sealed class TransportOfficeVerificationTests : IDisposable
{
    private readonly UserManagementDbContext _db;
    private readonly FixedTimeProvider _time = new(new DateTimeOffset(2026, 11, 26, 12, 0, 0, TimeSpan.Zero));
    private readonly TestStorageFixture _storageFixture = new();

    public TransportOfficeVerificationTests()
    {
        _db = TestDbContextHelper.CreateDbContext();
    }

    public void Dispose()
    {
        _db.Dispose();
        _storageFixture.Dispose();
    }

    [Fact]
    public async Task StrictGate_BlocksFoundationAndLicenseDrafts_UntilIdentityApproved()
    {
        var userId = await SeedTransportOfficeUserAsync(isIdentityApproved: false);
        var (foundationSvc, licenseSvc, _, _, _) = CreateServices();

        var fRes = await foundationSvc.GetMyFoundationDraftAsync(userId);
        Assert.False(fRes.Succeeded);
        Assert.Equal(409, fRes.StatusCode);
        Assert.Equal("IDENTITY_APPROVAL_REQUIRED", fRes.ErrorCode);

        var lRes = await licenseSvc.GetLicenseDraftAsync(userId, TransportOfficeActivityKind.CargoTransportOffice);
        Assert.False(lRes.Succeeded);
        Assert.Equal(409, lRes.StatusCode);
        Assert.Equal("IDENTITY_APPROVAL_REQUIRED", lRes.ErrorCode);
    }

    [Fact]
    public async Task StrictGate_D10_AllowsLicensePreparation_ButBlocksSubmitUntilFoundationApproved()
    {
        var userId = await SeedTransportOfficeUserAsync(isIdentityApproved: true);
        var (_, licenseSvc, _, _, _) = CreateServices();

        // Preparation (Get + Save + Upload) is allowed after Identity approval
        var getRes = await licenseSvc.GetLicenseDraftAsync(userId, TransportOfficeActivityKind.CargoTransportOffice);
        Assert.True(getRes.Succeeded);

        var saveRes = await licenseSvc.SaveLicenseDraftAsync(
            userId,
            TransportOfficeActivityKind.CargoTransportOffice,
            new UpdateTransportOfficeLicenseRequest(
                getRes.Value!.EditVersion,
                "LIC-1001", null, true, "هيئة تنظيم النقل البري",
                "Sanaa", null, "مكتب اليمن للشحن", "مكتب نقل بضائع", null,
                new DateOnly(2025, 1, 1), new DateOnly(2027, 1, 1)));
        Assert.True(saveRes.Succeeded);

        // Submit must fail with 409 FOUNDATION_APPROVAL_REQUIRED
        var submitRes = await licenseSvc.SubmitLicenseDraftAsync(
            userId,
            TransportOfficeActivityKind.CargoTransportOffice,
            new SubmitDraftRequest(saveRes.Value!.EditVersion));
        Assert.False(submitRes.Succeeded);
        Assert.Equal(409, submitRes.StatusCode);
        Assert.Equal("FOUNDATION_APPROVAL_REQUIRED", submitRes.ErrorCode);
    }

    [Fact]
    public async Task IssuingAuthorityCatalog_RequiresLegalBasis_AndValidatesJurisdiction()
    {
        var (_, _, authoritySvc, _, _) = CreateServices();
        var adminId = Guid.NewGuid();

        var code = "LTA-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
        var invalidRes = await authoritySvc.CreateAuthorityAsync(adminId, new CreateTransportLicenseAuthorityRequest(
            code, "فرع صنعاء", "Sanaa Branch", IssuingAuthorityType.GovernorateBranch,
            "صنعاء", "Sanaa", IssuingAuthorityGeographicScope.Governorate,
            ["Sanaa"], [TransportOfficeActivityKind.CargoTransportOffice], ""));
        Assert.False(invalidRes.Succeeded);
        Assert.Equal("LEGAL_BASIS_REFERENCE_REQUIRED", invalidRes.ErrorCode);

        var validRes = await authoritySvc.CreateAuthorityAsync(adminId, new CreateTransportLicenseAuthorityRequest(
            code, "فرع صنعاء", "Sanaa Branch", IssuingAuthorityType.GovernorateBranch,
            "صنعاء", "Sanaa", IssuingAuthorityGeographicScope.Governorate,
            ["Sanaa"], [TransportOfficeActivityKind.CargoTransportOffice], "قرار رقم 12 لسنة 2024"));
        Assert.True(validRes.Succeeded);

        var filtered = await authoritySvc.GetActiveAuthoritiesAsync("Sanaa", TransportOfficeActivityKind.CargoTransportAgency);
        Assert.DoesNotContain(filtered, a => a.Code == code);
    }

    [Fact]
    public async Task OperationalEligibility_DistinguishesAuthorizationStatus_FromExpiryAndGovernance()
    {
        var userId = await SeedTransportOfficeUserAsync(isIdentityApproved: true);
        var profile = await _db.UserProfiles.Include(p => p.TransportOfficeProfile).FirstAsync(p => p.UserId == userId);
        profile.VerificationStatus = "Verified";
        profile.VerifiedVersion = 1;
        profile.TransportOfficeProfile!.IsFoundationApproved = true;
        profile.TransportOfficeProfile.ApprovedFoundationSnapshotId = Guid.NewGuid();
        profile.TransportOfficeProfile.FoundationVerifiedVersion = 1;

        var versionId = Guid.NewGuid();
        var auth = new TransportOfficeActivityAuthorization
        {
            Id = Guid.NewGuid(),
            TransportOfficeProfileId = profile.Id,
            ActivityKind = TransportOfficeActivityKind.CargoTransportOffice,
            AuthorizationStatus = TransportOfficeAuthorizationStatus.Approved,
            CurrentApprovedVersionId = versionId,
            CurrentVersionNumber = 1,
            LicenseExpiryDate = new DateOnly(2026, 11, 20), // Expired relative to 2026-11-26
            CreatedAtUtc = _time.GetUtcNow(),
            UpdatedAtUtc = _time.GetUtcNow()
        };
        _db.TransportOfficeActivityAuthorizations.Add(auth);
        await _db.SaveChangesAsync();

        var (_, _, _, eligibilitySvc, governance) = CreateServices();

        // Expired license: AuthorizationStatus remains Approved, but OperationalEligibility is false (LICENSE_EXPIRED)
        var resExpired = await eligibilitySvc.EvaluateMyEligibilityAsync(userId);
        Assert.True(resExpired.Succeeded);
        var officeAct = resExpired.Value!.Activities.Single(a => a.ActivityKind == TransportOfficeActivityKind.CargoTransportOffice);
        Assert.Equal(TransportOfficeAuthorizationStatus.Approved, officeAct.AuthorizationStatus);
        Assert.True(officeAct.IsApproved);
        Assert.False(officeAct.IsOperationallyEligible);
        Assert.Contains("LICENSE_EXPIRED", officeAct.BlockingReasons);

        // Renewed expiry but Suspended: still blocked by ACTIVITY_SUSPENDED
        auth.LicenseExpiryDate = new DateOnly(2028, 1, 1);
        await _db.SaveChangesAsync();
        var suspRes = await governance.SuspendActivityAsync(new TransportOfficeActivityGovernanceRequest(
            profile.Id, "CargoTransportOffice", Guid.NewGuid(), "مخالفة تنظيمية", _time.GetUtcNow()));
        Assert.True(suspRes.Succeeded);

        var resSuspended = await eligibilitySvc.EvaluateMyEligibilityAsync(userId);
        var suspAct = resSuspended.Value!.Activities.Single(a => a.ActivityKind == TransportOfficeActivityKind.CargoTransportOffice);
        Assert.Equal(TransportOfficeAuthorizationStatus.Suspended, suspAct.AuthorizationStatus);
        Assert.False(suspAct.IsOperationallyEligible);
        Assert.Contains("ACTIVITY_SUSPENDED", suspAct.BlockingReasons);
    }

    [Fact]
    public async Task Governance_SuspendRevokeReactivate_UpdatesVerifiedStatus_Per_D2()
    {
        var userId = await SeedTransportOfficeUserAsync(isIdentityApproved: true);
        var profile = await _db.UserProfiles.Include(p => p.TransportOfficeProfile).FirstAsync(p => p.UserId == userId);
        profile.VerificationStatus = "Verified";
        profile.VerifiedVersion = 1;
        profile.TransportOfficeProfile!.IsFoundationApproved = true;
        profile.TransportOfficeProfile.ApprovedFoundationSnapshotId = Guid.NewGuid();
        profile.TransportOfficeProfile.FoundationVerifiedVersion = 1;

        var auth = new TransportOfficeActivityAuthorization
        {
            Id = Guid.NewGuid(),
            TransportOfficeProfileId = profile.Id,
            ActivityKind = TransportOfficeActivityKind.CargoTransportOffice,
            AuthorizationStatus = TransportOfficeAuthorizationStatus.Approved,
            CurrentApprovedVersionId = Guid.NewGuid(),
            CurrentVersionNumber = 1,
            LicenseExpiryDate = new DateOnly(2028, 1, 1),
            CreatedAtUtc = _time.GetUtcNow(),
            UpdatedAtUtc = _time.GetUtcNow()
        };
        _db.TransportOfficeActivityAuthorizations.Add(auth);
        await _db.SaveChangesAsync();

        var (_, _, _, _, governance) = CreateServices();

        var susp = await governance.SuspendActivityAsync(new TransportOfficeActivityGovernanceRequest(
            profile.Id, "CargoTransportOffice", Guid.NewGuid(), "إيقاف مؤقت", _time.GetUtcNow()));
        Assert.True(susp.Succeeded);

        await _db.Entry(profile).ReloadAsync();
        Assert.Equal("Unverified", profile.VerificationStatus);

        var react = await governance.ReactivateActivityAsync(new TransportOfficeActivityGovernanceRequest(
            profile.Id, "CargoTransportOffice", Guid.NewGuid(), "استيفاء المتطلبات", _time.GetUtcNow()));
        Assert.True(react.Succeeded);

        await _db.Entry(profile).ReloadAsync();
        Assert.Equal("Verified", profile.VerificationStatus);

        var rev = await governance.RevokeActivityAsync(new TransportOfficeActivityGovernanceRequest(
            profile.Id, "CargoTransportOffice", Guid.NewGuid(), "إلغاء نهائي", _time.GetUtcNow()));
        Assert.True(rev.Succeeded);

        await _db.Entry(profile).ReloadAsync();
        Assert.Equal("Unverified", profile.VerificationStatus);
    }

    [Fact]
    public async Task Coordinator_FoundationVersionChangedDuringReview_RequiresConfirm_AndPreservesSubmittedAgainst()
    {
        var userId = await SeedTransportOfficeUserAsync(isIdentityApproved: true);
        var profile = await _db.UserProfiles.Include(p => p.TransportOfficeProfile).FirstAsync(p => p.UserId == userId);
        var fSnap1 = Guid.NewGuid();
        var fSnap2 = Guid.NewGuid();

        // Foundation starts at v1, then updated to v2 with substantial LegalEntityName change
        var fSnap1Entity = new VerificationSnapshot
        {
            Id = fSnap1,
            UserProfileId = profile.Id,
            SubmissionNumber = 1,
            AccountType = "TransportOffice",
            DraftSubjectType = DraftSubjectType.TransportOfficeFoundation,
            SnapshotDataPayload = "{\"foundation\":{\"legalEntityName\":\"مكتب النجم القديم\",\"entityLegalNature\":1,\"commercialRegistrationNumber\":\"CR-111\"}}",
            SnapshotSha256 = Guid.NewGuid().ToString("N"),
            CapturedAtUtc = _time.GetUtcNow()
        };
        _db.VerificationSnapshots.Add(fSnap1Entity);

        profile.TransportOfficeProfile!.IsFoundationApproved = true;
        profile.TransportOfficeProfile.ApprovedFoundationSnapshotId = fSnap2;
        profile.TransportOfficeProfile.FoundationVerifiedVersion = 2;
        profile.TransportOfficeProfile.LegalEntityName = "شركة النجم الجديد";
        profile.TransportOfficeProfile.EntityLegalNature = EntityLegalNature.Company;
        profile.TransportOfficeProfile.CommercialRegistrationNumber = "CR-222";

        var licSnap = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 2,
            AccountType = "TransportOffice",
            DraftSubjectType = DraftSubjectType.TransportOfficeCargoOfficeLicense,
            SnapshotDataPayload = "{\"license\":{\"transportLicenseNumber\":\"LIC-9001\",\"isAuthorityListed\":true,\"customIssuingAuthorityName\":\"هيئة تنظيم النقل البري\",\"licenseGovernorateCode\":\"Sanaa\",\"licensedEntityName\":\"مكتب النجم\",\"licensedActivityText\":\"نقل بضائع\",\"licenseIssueDate\":\"2026-01-01\",\"licenseExpiryDate\":\"2028-01-01\"},\"submittedAgainstFoundationSnapshotId\":\"" + fSnap1 + "\",\"submittedAgainstFoundationVersion\":1}",
            SnapshotSha256 = Guid.NewGuid().ToString("N"),
            CapturedAtUtc = _time.GetUtcNow()
        };
        _db.VerificationSnapshots.Add(licSnap);

        _db.VerificationSnapshotDocuments.Add(new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = licSnap.Id,
            DocumentId = Guid.NewGuid(),
            DocumentType = "CargoTransportOfficeLicensePdf",
            FileName = "lic.pdf",
            MimeType = "application/pdf",
            FileSizeBytes = 1024,
            StoragePath = "temp/lic.pdf",
            Sha256Hash = Guid.NewGuid().ToString("N"),
            CapturedAtUtc = _time.GetUtcNow()
        });

        var licReq = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DraftSubjectType = DraftSubjectType.TransportOfficeCargoOfficeLicense,
            SnapshotId = licSnap.Id,
            RequestStatus = "Submitted",
            SubmittedAtUtc = _time.GetUtcNow(),
            CreatedAtUtc = _time.GetUtcNow(),
            UpdatedAtUtc = _time.GetUtcNow()
        };
        _db.VerificationRequests.Add(licReq);

        _db.TransportOfficeLicenseDrafts.Add(new TransportOfficeLicenseDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            ActivityKind = TransportOfficeActivityKind.CargoTransportOffice,
            DraftStatus = "PendingReview",
            CreatedAtUtc = _time.GetUtcNow(),
            UpdatedAtUtc = _time.GetUtcNow()
        });
        await _db.SaveChangesAsync();

        var coordinator = new TransportOfficeVerificationCoordinator(_db, NullLogger<TransportOfficeVerificationCoordinator>.Instance);

        // Without confirmation -> must block with InvalidState (FOUNDATION_VERSION_CHANGED_SUBSTANTIALLY)
        var blocked = await coordinator.PromoteTransportOfficeAsync(new TransportOfficePromotionRequest(
            Guid.NewGuid(), licReq.Id, userId, DraftSubjectType.TransportOfficeCargoOfficeLicense,
            Guid.NewGuid(), "Approve", _time.GetUtcNow(), ConfirmFoundationVersionChange: false));
        Assert.False(blocked.Succeeded);
        Assert.Contains("FOUNDATION_VERSION_CHANGED_SUBSTANTIALLY", blocked.ErrorMessage);

        // With confirmation -> succeeds, preserves SubmittedAgainst=v1, sets LastReviewed=v2
        var ok = await coordinator.PromoteTransportOfficeAsync(new TransportOfficePromotionRequest(
            Guid.NewGuid(), licReq.Id, userId, DraftSubjectType.TransportOfficeCargoOfficeLicense,
            Guid.NewGuid(), "Approve confirmed", _time.GetUtcNow(), ConfirmFoundationVersionChange: true));
        Assert.True(ok.Succeeded);

        var version = await _db.TransportOfficeActivityLicenseVersions
            .FirstAsync(v => v.VerificationRequestId == licReq.Id);
        Assert.Equal(fSnap1, version.SubmittedAgainstFoundationSnapshotId);
        Assert.Equal(1, version.SubmittedAgainstFoundationVersion);
        Assert.Equal(fSnap2, version.LastReviewedFoundationSnapshotId);
        Assert.Equal(2, version.LastReviewedFoundationVersion);
    }

    private async Task<Guid> SeedTransportOfficeUserAsync(bool isIdentityApproved)
    {
        var userId = Guid.NewGuid();
        var profile = new UserProfile
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            FullName = "أحمد محمد علي صالح",
            AccountType = UserAccountType.TransportOffice,
            ProfileType = UserProfileType.TransportOffice,
            IsIdentityApproved = isIdentityApproved,
            VerificationStatus = "Unverified",
            CreatedAtUtc = _time.GetUtcNow(),
            UpdatedAtUtc = _time.GetUtcNow()
        };
        _db.UserProfiles.Add(profile);
        _db.TransportOfficeProfiles.Add(new TransportOfficeProfile(profile.Id) { UpdatedAtUtc = _time.GetUtcNow() });
        await _db.SaveChangesAsync();
        return userId;
    }

    private (
        ITransportOfficeFoundationDraftService Foundation,
        ITransportOfficeLicenseDraftService License,
        ITransportLicenseAuthorityService Authority,
        ITransportOfficeOperationalEligibilityService Eligibility,
        ITransportOfficeGovernanceCoordinator Governance) CreateServices()
    {
        var refGuard = new DocumentReferenceGuard(_db);
        var coordinator = new DocumentUploadCoordinator(_db, _storageFixture.StorageEngine, refGuard, _time, NullLogger<DocumentUploadCoordinator>.Instance);

        return (
            new TransportOfficeFoundationDraftService(_db, _storageFixture.StorageEngine, refGuard, _time, coordinator),
            new TransportOfficeLicenseDraftService(_db, _storageFixture.StorageEngine, refGuard, _time, coordinator),
            new TransportLicenseAuthorityService(_db, _time),
            new TransportOfficeOperationalEligibilityService(_db, _time),
            new TransportOfficeGovernanceCoordinator(_db));
    }

    private sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}

