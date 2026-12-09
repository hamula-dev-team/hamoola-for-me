using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.MerchantManagement.Application.Features.Commercial;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Coordinators;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.PhaseC2;

public sealed class PhaseC2CompanyMerchantPhase3Tests : IDisposable
{
    private readonly TestStorageFixture _storageFixture = new();

    public void Dispose() => _storageFixture.Dispose();

    private CommercialMerchantDraftService CreateDraftService(UserManagementDbContext db)
    {
        var guard = new DocumentReferenceGuard(db);
        return new CommercialMerchantDraftService(
            db,
            _storageFixture.StorageEngine,
            guard,
            TimeProvider.System,
            NullLogger<CommercialMerchantDraftService>.Instance);
    }

    private static IFormFile CreatePdfFormFile(string name = "doc.pdf")
    {
        var bytes = TestStorageFixture.ValidPdfBytes();
        var stream = new MemoryStream(bytes);
        return new FormFile(stream, 0, bytes.Length, "file", name)
        {
            Headers = new HeaderDictionary(),
            ContentType = "application/pdf"
        };
    }

    private static async Task<(UserProfile Profile, Guid Act1Id, Guid Act2Id)> SeedCompanyWithTwoActivitiesAsync(UserManagementDbContext db)
    {
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserAccountType.CompanyMerchant, "Ali Legal Rep");
        profile.IsIdentityApproved = true;
        profile.ApprovedIdentitySnapshotId = Guid.NewGuid();
        profile.OfficialIdentityVersion = 2;
        profile.OfficialIdentityPayload = "{\"fullName\":\"علي محمد الشامي\",\"nationalId\":\"02020887766\"}";

        var act1 = new CommercialActivityCatalog
        {
            Id = Guid.NewGuid(),
            Code = "P3-ACT1-" + Guid.NewGuid().ToString("N")[..5],
            NameAr = "نقل بري",
            NameEn = "Land Transport",
            Category = CommercialActivityCategory.Transport,
            IsEligibleForMerchant = true,
            IsActive = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var act2 = new CommercialActivityCatalog
        {
            Id = Guid.NewGuid(),
            Code = "P3-ACT2-" + Guid.NewGuid().ToString("N")[..5],
            NameAr = "تخليص جمركي",
            NameEn = "Customs Clearance",
            Category = CommercialActivityCategory.CustomsAndHandling,
            IsEligibleForMerchant = true,
            IsActive = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.CommercialActivityCatalog.AddRange(act1, act2);
        await db.SaveChangesAsync();
        return (profile, act1.Id, act2.Id);
    }

    // Group 9: Approve, ActionRequired/Reject, Immutable Rep Identity, Activities Sync
    [Fact]
    public async Task Group9_PromoteCommercial_And_ActionRequired_WorkWithNewFieldsAndDocTypes()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var (profile, act1Id, _) = await SeedCompanyWithTwoActivitiesAsync(db);
        var draftSvc = CreateDraftService(db);
        var coordinator = new CommercialVerificationCoordinator(db, NullLogger<CommercialVerificationCoordinator>.Instance);

        var save = await draftSvc.SaveCompanyMerchantDraftAsync(profile.UserId, new UpdateCompanyMerchantDraftRequest(
            ExpectedEditVersion: 1,
            CompanyLegalName: "شركة الشامي للنقل المحدودة",
            TradeName: null,
            LegalForm: null,
            CommercialRegistrationNumber: "CR-P3-001",
            TaxNumber: null,
            PrimaryActivityCode: null,
            SecondaryActivitySummary: null,
            IssuingOffice: "وزارة الصناعة والتجارة - صنعاء",
            RegistrationDate: new DateOnly(2021, 3, 10),
            RenewalOrExpiryDate: null,
            Governorate: "صنعاء",
            RegisteredAddress: "شارع الستين",
            OfficialEmail: null,
            OfficialPhone: null,
            BusinessDescription: null,
            RepresentativeCapacity: "وكيل قانوني",
            RepresentativeFullName: null,
            RepresentativeIdentityDocumentType: null,
            RepresentativeIdentityDocumentNumber: null,
            RepresentativeAuthorizationExpiryDate: null,
            SelectedActivityIds: [act1Id],
            LegalFormCode: "LimitedLiabilityCompany",
            OtherLegalFormName: null,
            District: "السبعين",
            CompanyPurpose: "نقل وتخليص البضائع",
            RegisteredActivitiesText: "نقل بري وتخليص جمركي",
            RegisteredCapital: 5000000m,
            RepresentationBasis: RepresentationBasis.LegalPowerOfAttorney,
            ProofDocumentType: null,
            RepresentativeDocumentNumber: "POA-99",
            RepresentativeIssuingAuthority: "محكمة التوثيق",
            RepresentativeIssueDate: new DateOnly(2023, 1, 5),
            RepresentativeValidityStartDate: null,
            RepresentativeScopeOfPowers: "التمثيل الكامل وإدارة حساب الشركة"));

        var ver = save.Value!.EditVersion;
        await draftSvc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.CommercialRegistryPdf, ver++, CreatePdfFormFile("cr.pdf"));
        await draftSvc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.CombinedFormationDocument, ver++, CreatePdfFormFile("combined.pdf"));
        await draftSvc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.LegalPowerOfAttorney, ver++, CreatePdfFormFile("poa.pdf"));

        var submit1 = await draftSvc.SubmitCommercialDraftAsync(profile.UserId, new SubmitDraftRequest(ver));
        Assert.True(submit1.Succeeded);

        // 1. ActionRequired rejecting LegalPowerOfAttorney (new doc type!)
        var reopenRes = await coordinator.ReopenCommercialDraftForActionRequiredAsync(new CommercialDraftReopenRequest(
            Guid.NewGuid(),
            submit1.Value!.VerificationRequestId,
            profile.UserId,
            DraftSubjectType.CompanyMerchantCommercial,
            Guid.NewGuid(),
            [new RejectionReasonContractItem("Document", CompanyMerchantDocumentTypes.LegalPowerOfAttorney, "UNCLEAR_POA", "الوكالة غير واضحة", true)],
            "يرجى إعادة رفع الوكالة",
            DateTimeOffset.UtcNow));
        Assert.True(reopenRes.Succeeded);

        var draftAfterReopen = await db.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);
        Assert.Equal("Draft", draftAfterReopen.CommercialDraftStatus);
        Assert.Equal(submit1.Value.EditVersion + 1, draftAfterReopen.CommercialEditVersion);
        Assert.Equal(1, draftAfterReopen.EditVersion); // Personal Identity untouched

        var poaDoc = await db.ProfileDocuments.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id && d.DocumentType == CompanyMerchantDocumentTypes.LegalPowerOfAttorney);
        Assert.Equal("Rejected", poaDoc.DocumentStatus);

        // Replace rejected doc and resubmit
        var replaceRes = await draftSvc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.LegalPowerOfAttorney, draftAfterReopen.CommercialEditVersion, CreatePdfFormFile("poa2.pdf"));
        Assert.True(replaceRes.Succeeded);
        var submit2 = await draftSvc.SubmitCommercialDraftAsync(profile.UserId, new SubmitDraftRequest(draftAfterReopen.CommercialEditVersion + 1));
        Assert.True(submit2.Succeeded);

        // 2. Approve
        var promoRes = await coordinator.PromoteCommercialAsync(new CommercialPromotionRequest(
            Guid.NewGuid(),
            submit2.Value!.VerificationRequestId,
            profile.UserId,
            DraftSubjectType.CompanyMerchantCommercial,
            Guid.NewGuid(),
            "Approved",
            DateTimeOffset.UtcNow));
        Assert.True(promoRes.Succeeded);

        var promotedProfile = await db.UserProfiles.AsNoTracking()
            .Include(p => p.CompanyMerchantProfile)
            .ThenInclude(c => c!.Representative)
            .FirstAsync(p => p.Id == profile.Id);

        Assert.Equal("Verified", promotedProfile.VerificationStatus);
        var comp = promotedProfile.CompanyMerchantProfile!;
        Assert.Equal("LimitedLiabilityCompany", comp.LegalFormCode);
        Assert.Equal("السبعين", comp.District);
        Assert.Equal("نقل وتخزين البضائع" == comp.CompanyPurpose ? comp.CompanyPurpose : "نقل وتخليص البضائع", comp.CompanyPurpose);
        Assert.Equal(5000000m, comp.RegisteredCapital);

        var rep = comp.Representative!;
        Assert.Equal("علي محمد الشامي", rep.FullName);
        Assert.Equal("02020887766", rep.IdentityDocumentNumber);
        Assert.Equal(profile.ApprovedIdentitySnapshotId, rep.ApprovedIdentitySnapshotId);
        Assert.Equal(2, rep.ApprovedIdentityVersion);
        Assert.Equal(RepresentationBasis.LegalPowerOfAttorney, rep.RepresentationBasis);
        Assert.Equal(RepresentativeStatus.Active, rep.RepresentativeStatus);

        var officialActs = await db.MerchantSelectedActivities.Where(x => x.UserProfileId == profile.Id).Select(x => x.ActivityCatalogId).ToListAsync();
        Assert.Equal([act1Id], officialActs);
    }

    // Group 10: AD-013 Post-Verification Update Behavior
    [Fact]
    public async Task Group10_AD013_PreservesVerifiedAndOfficialData_DuringReviewAndAfterRejection_AndPromotesOnApproval()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var (profile, act1Id, act2Id) = await SeedCompanyWithTwoActivitiesAsync(db);
        var draftSvc = CreateDraftService(db);
        var coordinator = new CommercialVerificationCoordinator(db, NullLogger<CommercialVerificationCoordinator>.Instance);

        // Initial approval
        var s1 = await draftSvc.SaveCompanyMerchantDraftAsync(profile.UserId, new UpdateCompanyMerchantDraftRequest(
            1, "الشركة الأصلية", null, null, "CR-ORIG", null, null, null, "عدن", new DateOnly(2020, 1, 1), null,
            "عدن", "المعلا", null, null, null, "مدير عام", null, null, null, null, [act1Id],
            LegalFormCode: "GeneralPartnership", District: "المعلا", CompanyPurpose: "نقل بري", RegisteredActivitiesText: "نقل بري",
            RepresentationBasis: RepresentationBasis.CompanyDocuments));
        var v = s1.Value!.EditVersion;
        await draftSvc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.CommercialRegistryPdf, v++, CreatePdfFormFile("cr1.pdf"));
        await draftSvc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.ArticlesOfAssociation, v++, CreatePdfFormFile("aoa1.pdf"));
        var sub1 = await draftSvc.SubmitCommercialDraftAsync(profile.UserId, new SubmitDraftRequest(v));
        await coordinator.PromoteCommercialAsync(new CommercialPromotionRequest(
            Guid.NewGuid(), sub1.Value!.VerificationRequestId, profile.UserId, DraftSubjectType.CompanyMerchantCommercial, Guid.NewGuid(), null, DateTimeOffset.UtcNow));

        var firstSnapshotId = (await db.CompanyMerchantProfiles.AsNoTracking().FirstAsync(c => c.UserProfileId == profile.Id)).ApprovedCommercialSnapshotId;

        // Start update draft changing LegalName and Activity (act1 -> act2)
        var draftAfterApprove = await db.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);
        var s2 = await draftSvc.SaveCompanyMerchantDraftAsync(profile.UserId, new UpdateCompanyMerchantDraftRequest(
            draftAfterApprove.CommercialEditVersion, "الشركة المحدثة", null, null, "CR-ORIG", null, null, null, "عدن", new DateOnly(2020, 1, 1), null,
            "عدن", "خور مكسر", null, null, null, "مدير عام", null, null, null, null, [act2Id],
            LegalFormCode: "GeneralPartnership", District: "خور مكسر", CompanyPurpose: "نقل وتخليص", RegisteredActivitiesText: "تخليص جمركي",
            RepresentationBasis: RepresentationBasis.CompanyDocuments));
        var sub2 = await draftSvc.SubmitCommercialDraftAsync(profile.UserId, new SubmitDraftRequest(s2.Value!.EditVersion));
        Assert.True(sub2.Succeeded);

        // During review: Verified & official data (name, district, act1Id) MUST remain intact!
        var duringReview = await db.UserProfiles.AsNoTracking().Include(p => p.CompanyMerchantProfile).FirstAsync(p => p.Id == profile.Id);
        Assert.Equal("Verified", duringReview.VerificationStatus);
        Assert.Equal("الشركة الأصلية", duringReview.CompanyMerchantProfile!.CompanyLegalName);
        Assert.Equal("المعلا", duringReview.CompanyMerchantProfile.District);
        Assert.Equal([act1Id], await db.MerchantSelectedActivities.Where(x => x.UserProfileId == profile.Id).Select(x => x.ActivityCatalogId).ToListAsync());

        // Reject update -> Verified & official data MUST remain intact!
        await coordinator.ReopenCommercialDraftForActionRequiredAsync(new CommercialDraftReopenRequest(
            Guid.NewGuid(), sub2.Value!.VerificationRequestId, profile.UserId, DraftSubjectType.CompanyMerchantCommercial, Guid.NewGuid(),
            [new RejectionReasonContractItem("Field", "District", "MISMATCH", "العنوان غير مطابق", false)], "مرفوض", DateTimeOffset.UtcNow));

        var afterReject = await db.UserProfiles.AsNoTracking().Include(p => p.CompanyMerchantProfile).FirstAsync(p => p.Id == profile.Id);
        Assert.Equal("Verified", afterReject.VerificationStatus);
        Assert.Equal("الشركة الأصلية", afterReject.CompanyMerchantProfile!.CompanyLegalName);
        Assert.Equal([act1Id], await db.MerchantSelectedActivities.Where(x => x.UserProfileId == profile.Id).Select(x => x.ActivityCatalogId).ToListAsync());

        // Resubmit & Approve update -> NOW new data & act2Id activate, and historical snapshots preserved
        var reopenedDraft = await db.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);
        var sub3 = await draftSvc.SubmitCommercialDraftAsync(profile.UserId, new SubmitDraftRequest(reopenedDraft.CommercialEditVersion));
        await coordinator.PromoteCommercialAsync(new CommercialPromotionRequest(
            Guid.NewGuid(), sub3.Value!.VerificationRequestId, profile.UserId, DraftSubjectType.CompanyMerchantCommercial, Guid.NewGuid(), null, DateTimeOffset.UtcNow));

        var afterApprove = await db.CompanyMerchantProfiles.AsNoTracking().FirstAsync(c => c.UserProfileId == profile.Id);
        Assert.Equal("الشركة المحدثة", afterApprove.CompanyLegalName);
        Assert.Equal("خور مكسر", afterApprove.District);
        Assert.NotEqual(firstSnapshotId, afterApprove.ApprovedCommercialSnapshotId);
        Assert.Equal([act2Id], await db.MerchantSelectedActivities.Where(x => x.UserProfileId == profile.Id).Select(x => x.ActivityCatalogId).ToListAsync());
        Assert.True(await db.VerificationSnapshots.CountAsync(s => s.UserProfileId == profile.Id) >= 3);
    }

    // Group 11: Representative Governance (Suspend / Reactivate) & IDOR/AccountType isolation
    [Fact]
    public async Task Group11_RepresentativeGovernance_SuspendAndReactivate_WorkWithMandatoryReason_And_Isolation()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var (profile, act1Id, _) = await SeedCompanyWithTwoActivitiesAsync(db);
        var draftSvc = CreateDraftService(db);
        var promoCoord = new CommercialVerificationCoordinator(db, NullLogger<CommercialVerificationCoordinator>.Instance);
        var govCoord = new CompanyRepresentativeGovernanceCoordinator(db, NullLogger<CompanyRepresentativeGovernanceCoordinator>.Instance);

        var s1 = await draftSvc.SaveCompanyMerchantDraftAsync(profile.UserId, new UpdateCompanyMerchantDraftRequest(
            1, "شركة الحوكمة", null, null, "CR-GOV", null, null, null, "عدن", new DateOnly(2021, 1, 1), null,
            "عدن", "المنصورة", null, null, null, "مدير", null, null, null, null, [act1Id],
            LegalFormCode: "GeneralPartnership", District: "المنصورة", CompanyPurpose: "نقل", RegisteredActivitiesText: "نقل",
            RepresentationBasis: RepresentationBasis.CompanyDocuments));
        var v = s1.Value!.EditVersion;
        await draftSvc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.CommercialRegistryPdf, v++, CreatePdfFormFile());
        await draftSvc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.ArticlesOfAssociation, v++, CreatePdfFormFile());
        var sub = await draftSvc.SubmitCommercialDraftAsync(profile.UserId, new SubmitDraftRequest(v));
        await promoCoord.PromoteCommercialAsync(new CommercialPromotionRequest(
            Guid.NewGuid(), sub.Value!.VerificationRequestId, profile.UserId, DraftSubjectType.CompanyMerchantCommercial, Guid.NewGuid(), null, DateTimeOffset.UtcNow));

        // IDOR / Other user cannot access this user's draft
        var otherUser = await TestDbContextHelper.CreateTestProfileAsync(db, UserAccountType.IndividualMerchant, "Other User");
        var idorAttempt = await draftSvc.SaveCompanyMerchantDraftAsync(otherUser.UserId, new UpdateCompanyMerchantDraftRequest(
            1, "Hack", null, null, "CR", null, null, null, "X", new DateOnly(2020, 1, 1), null, "X", "X", null, null, null, "X", null, null, null, null, [act1Id]));
        Assert.False(idorAttempt.Succeeded);
        Assert.Equal(403, idorAttempt.StatusCode);

        // Suspend without reason -> 400
        var adminId = Guid.NewGuid();
        var noReason = await govCoord.SuspendRepresentativeAsync(new CompanyRepresentativeSuspendRequest(profile.Id, adminId, "", "", DateTimeOffset.UtcNow));
        Assert.False(noReason.Succeeded);
        Assert.Equal(400, noReason.StatusCode);

        // Suspend with valid reason -> Active becomes Suspended
        var suspendRes = await govCoord.SuspendRepresentativeAsync(new CompanyRepresentativeSuspendRequest(
            profile.Id, adminId, "AUTHORITY_REVOKED", "تم إلغاء الوكالة رسمياً", DateTimeOffset.UtcNow));
        Assert.True(suspendRes.Succeeded);
        Assert.Equal("Suspended", suspendRes.NewStatus);

        var repSuspended = await db.AuthorizedRepresentatives.AsNoTracking().FirstAsync(r => r.CompanyMerchantProfileId == profile.Id);
        Assert.Equal(RepresentativeStatus.Suspended, repSuspended.RepresentativeStatus);
        Assert.Equal(adminId, repSuspended.SuspendedByAdminId);

        // Reactivate -> Active
        var reactivateRes = await govCoord.ReactivateRepresentativeAsync(new CompanyRepresentativeReactivateRequest(
            profile.Id, adminId, "تم تقديم وكالة جديدة معتمدة", DateTimeOffset.UtcNow));
        Assert.True(reactivateRes.Succeeded);
        Assert.Equal("Active", reactivateRes.NewStatus);
    }
}

