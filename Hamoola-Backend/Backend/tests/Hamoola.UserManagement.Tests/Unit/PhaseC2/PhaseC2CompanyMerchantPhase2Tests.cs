using System.Text;
using Hamoola.MerchantManagement.Application.Features.Commercial;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Commercial;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.PhaseC2;

public sealed class PhaseC2CompanyMerchantPhase2Tests : IDisposable
{
    private readonly TestStorageFixture _storageFixture = new();

    public void Dispose() => _storageFixture.Dispose();

    private CommercialMerchantDraftService CreateService(UserManagementDbContext db)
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

    private static async Task<(UserProfile Profile, Guid ActivityId)> CreateApprovedIdentityCompanyAsync(
        UserManagementDbContext db,
        bool isIdentityApproved = true,
        bool isCommercialApproved = false)
    {
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserAccountType.CompanyMerchant, "Khalid Company Rep");
        profile.IsIdentityApproved = isIdentityApproved;
        profile.OfficialIdentityPayload = "{\"fullName\":\"خالد عمر العمودي\",\"nationalId\":\"01010998877\"}";
        if (isCommercialApproved)
        {
            db.CompanyMerchantProfiles.Add(new CompanyMerchantProfile
            {
                UserProfileId = profile.Id,
                CompanyLegalName = "شركة العمودي",
                IsCommercialApproved = true,
                ApprovedAtUtc = DateTimeOffset.UtcNow.AddDays(-2),
                UpdatedAtUtc = DateTimeOffset.UtcNow
            });
        }

        var act = await db.CommercialActivityCatalog.FirstOrDefaultAsync(a => a.IsActive && a.IsEligibleForMerchant);
        if (act is null)
        {
            act = new CommercialActivityCatalog
            {
                Id = Guid.NewGuid(),
                Code = "TEST-LOG-" + Guid.NewGuid().ToString("N")[..6],
                NameAr = "نقل بضائع",
                NameEn = "Freight Transport",
                Category = CommercialActivityCategory.Transport,
                IsEligibleForMerchant = true,
                IsActive = true,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            db.CommercialActivityCatalog.Add(act);
        }

        await db.SaveChangesAsync();
        return (profile, act.Id);
    }

    private static UpdateCompanyMerchantDraftRequest BuildValidCompanyRequest(
        int editVersion,
        Guid activityId,
        string legalFormCode = "LimitedLiabilityCompany",
        RepresentationBasis basis = RepresentationBasis.CompanyDocuments,
        string? otherLegalFormName = null,
        string? proofDocumentType = null,
        DateOnly? registrationDate = null,
        DateOnly? renewalOrExpiryDate = null,
        DateOnly? repIssueDate = null,
        DateOnly? repValidityStart = null,
        DateOnly? repExpiryDate = null)
    {
        return new UpdateCompanyMerchantDraftRequest(
            ExpectedEditVersion: editVersion,
            CompanyLegalName: "شركة العمودي للتجارة المحدودة",
            TradeName: null, // Optional
            LegalForm: null,
            CommercialRegistrationNumber: "CR-2026-001",
            TaxNumber: null, // Optional
            PrimaryActivityCode: null,
            SecondaryActivitySummary: null,
            IssuingOffice: "وزارة الصناعة والتجارة - عدن",
            RegistrationDate: registrationDate ?? new DateOnly(2022, 1, 15),
            RenewalOrExpiryDate: renewalOrExpiryDate,
            Governorate: "عدن",
            RegisteredAddress: "المنصورة - شارع القصر",
            OfficialEmail: null, // Optional
            OfficialPhone: null, // Optional
            BusinessDescription: null,
            RepresentativeCapacity: "المدير العام المفوض",
            RepresentativeFullName: null, // Not required from user
            RepresentativeIdentityDocumentType: null,
            RepresentativeIdentityDocumentNumber: null,
            RepresentativeAuthorizationExpiryDate: repExpiryDate,
            SelectedActivityIds: [activityId],
            LegalFormCode: legalFormCode,
            OtherLegalFormName: otherLegalFormName,
            District: "المنصورة",
            CompanyPurpose: "استيراد وتوزيع المواد الغذائية واللوجستيات",
            RegisteredActivitiesText: "نقل وتخزين البضائع والتجارة العامة",
            RegisteredCapital: null, // Optional
            RepresentationBasis: basis,
            ProofDocumentType: proofDocumentType,
            RepresentativeDocumentNumber: null,
            RepresentativeIssuingAuthority: basis == RepresentationBasis.CompanyDocuments ? null : "مجلس الإدارة",
            RepresentativeIssueDate: basis == RepresentationBasis.CompanyDocuments ? null : (repIssueDate ?? new DateOnly(2023, 5, 1)),
            RepresentativeValidityStartDate: repValidityStart,
            RepresentativeScopeOfPowers: basis is RepresentationBasis.CompanyAuthorization or RepresentationBasis.LegalPowerOfAttorney
                ? "إدارة حساب الشركة والتوقيع على عقود النقل"
                : null);
    }

    // Group 1: Strict Gate
    [Fact]
    public async Task Group1_StrictGate_BlocksAllCompanyCommercialOperations_WhenIdentityNotApproved()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var (profile, actId) = await CreateApprovedIdentityCompanyAsync(db, isIdentityApproved: false);
        var svc = CreateService(db);

        var getRes = await svc.GetMyCommercialDraftAsync(profile.UserId);
        Assert.False(getRes.Succeeded);
        Assert.Equal(409, getRes.StatusCode);
        Assert.Equal("IDENTITY_APPROVAL_REQUIRED", getRes.ErrorCode);

        var saveRes = await svc.SaveCompanyMerchantDraftAsync(profile.UserId, BuildValidCompanyRequest(1, actId));
        Assert.False(saveRes.Succeeded);
        Assert.Equal(409, saveRes.StatusCode);
        Assert.Equal("IDENTITY_APPROVAL_REQUIRED", saveRes.ErrorCode);

        var uploadRes = await svc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.CommercialRegistryPdf, 1, CreatePdfFormFile());
        Assert.False(uploadRes.Succeeded);
        Assert.Equal(409, uploadRes.StatusCode);
        Assert.Equal("IDENTITY_APPROVAL_REQUIRED", uploadRes.ErrorCode);

        var readyRes = await svc.GetCommercialReadinessAsync(profile.UserId);
        Assert.False(readyRes.Succeeded);
        Assert.Equal(409, readyRes.StatusCode);
        Assert.Equal("IDENTITY_APPROVAL_REQUIRED", readyRes.ErrorCode);

        var submitRes = await svc.SubmitCommercialDraftAsync(profile.UserId, new SubmitDraftRequest(1));
        Assert.False(submitRes.Succeeded);
        Assert.Equal(409, submitRes.StatusCode);
        Assert.Equal("IDENTITY_APPROVAL_REQUIRED", submitRes.ErrorCode);
    }

    // Group 2 & 3 & 4: LegalForm Matrix, Combined Document, Optional Tax/Contact
    [Fact]
    public async Task Group2_3_4_LegalFormMatrix_CombinedDoc_And_OptionalFields_WorkPerAD032()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var catalogSvc = new CompanyLegalFormCatalogService(db);
        var catalog = await catalogSvc.GetActiveLegalFormsAsync();
        Assert.Equal(6, catalog.Count);

        var svc = CreateService(db);

        // 1. GeneralPartnership: ArticlesOfAssociation only (no Bylaws, no TaxCard, no TaxNumber, no OfficialEmail/Phone)
        var (gpProfile, gpActId) = await CreateApprovedIdentityCompanyAsync(db);
        var gpSave = await svc.SaveCompanyMerchantDraftAsync(gpProfile.UserId, BuildValidCompanyRequest(1, gpActId, "GeneralPartnership"));
        Assert.True(gpSave.Succeeded);
        var v = gpSave.Value!.EditVersion;
        v = (await svc.UploadCommercialDocumentAsync(gpProfile.UserId, CompanyMerchantDocumentTypes.CommercialRegistryPdf, v, CreatePdfFormFile("cr.pdf"))).Value!.DocumentStatus == "Uploaded" ? v + 1 : v;
        await svc.UploadCommercialDocumentAsync(gpProfile.UserId, CompanyMerchantDocumentTypes.ArticlesOfAssociation, v, CreatePdfFormFile("aoa.pdf"));

        var gpReady = await svc.GetCommercialReadinessAsync(gpProfile.UserId);
        Assert.True(gpReady.Succeeded);
        Assert.True(gpReady.Value!.IsReady, string.Join(", ", gpReady.Value.MissingFields.Concat(gpReady.Value.MissingDocuments).Concat(gpReady.Value.ValidationErrors)));

        // 2. LimitedPartnership: requires ArticlesOfAssociation + Bylaws OR CombinedFormationDocument
        var (lpProfile, lpActId) = await CreateApprovedIdentityCompanyAsync(db);
        var lpSave = await svc.SaveCompanyMerchantDraftAsync(lpProfile.UserId, BuildValidCompanyRequest(1, lpActId, "LimitedPartnership"));
        var lpVer = lpSave.Value!.EditVersion;
        await svc.UploadCommercialDocumentAsync(lpProfile.UserId, CompanyMerchantDocumentTypes.CommercialRegistryPdf, lpVer++, CreatePdfFormFile("cr.pdf"));
        await svc.UploadCommercialDocumentAsync(lpProfile.UserId, CompanyMerchantDocumentTypes.ArticlesOfAssociation, lpVer++, CreatePdfFormFile("aoa.pdf"));

        var lpNotReady = await svc.GetCommercialReadinessAsync(lpProfile.UserId);
        Assert.False(lpNotReady.Value!.IsReady);
        Assert.Contains(CompanyMerchantDocumentTypes.Bylaws, lpNotReady.Value.MissingDocuments);

        // Upload CombinedFormationDocument -> now Ready!
        await svc.UploadCommercialDocumentAsync(lpProfile.UserId, CompanyMerchantDocumentTypes.CombinedFormationDocument, lpVer++, CreatePdfFormFile("combined.pdf"));
        var lpReady = await svc.GetCommercialReadinessAsync(lpProfile.UserId);
        Assert.True(lpReady.Value!.IsReady);

        // 3. OtherRegisteredLegalForm: requires OtherLegalFormName + at least 1 formation doc
        var (othProfile, othActId) = await CreateApprovedIdentityCompanyAsync(db);
        var othSave = await svc.SaveCompanyMerchantDraftAsync(othProfile.UserId, BuildValidCompanyRequest(1, othActId, "OtherRegisteredLegalForm", otherLegalFormName: null));
        var othVer = othSave.Value!.EditVersion;
        await svc.UploadCommercialDocumentAsync(othProfile.UserId, CompanyMerchantDocumentTypes.CommercialRegistryPdf, othVer++, CreatePdfFormFile("cr.pdf"));
        var othNotReady = await svc.GetCommercialReadinessAsync(othProfile.UserId);
        Assert.Contains("OtherLegalFormName", othNotReady.Value!.MissingFields);
        Assert.Contains(CompanyMerchantDocumentTypes.OtherFormationDocument, othNotReady.Value.MissingDocuments);

        // 4. Reject Sole / SinglePersonLLC / محاصة
        var badSole = await svc.SaveCompanyMerchantDraftAsync(othProfile.UserId, BuildValidCompanyRequest(othVer, othActId, "SinglePersonLLC"));
        Assert.False(badSole.Succeeded);
        Assert.Equal(400, badSole.StatusCode);
        Assert.Equal("INVALID_LEGAL_FORM", badSole.ErrorCode);
    }

    // Group 5: Commercial Activities & AD-013 non-mutation of approved activities
    [Fact]
    public async Task Group5_CommercialActivities_Required_And_DoNotMutateApprovedTableInDraft()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var (profile, actId) = await CreateApprovedIdentityCompanyAsync(db, isIdentityApproved: true, isCommercialApproved: true);
        var secondAct = new CommercialActivityCatalog
        {
            Id = Guid.NewGuid(),
            Code = "TEST-SHIP-" + Guid.NewGuid().ToString("N")[..6],
            NameAr = "شحن بحري",
            NameEn = "Sea Shipping",
            Category = CommercialActivityCategory.Shipping,
            IsEligibleForMerchant = true,
            IsActive = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.CommercialActivityCatalog.Add(secondAct);
        db.MerchantSelectedActivities.Add(new MerchantSelectedActivity
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            ActivityCatalogId = actId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync();

        var svc = CreateService(db);
        var req = BuildValidCompanyRequest(1, secondAct.Id);
        var saveRes = await svc.SaveCompanyMerchantDraftAsync(profile.UserId, req);
        Assert.True(saveRes.Succeeded);

        // Official MerchantSelectedActivities table must still hold ONLY actId (NOT secondAct.Id)
        var officialIds = await db.MerchantSelectedActivities
            .Where(x => x.UserProfileId == profile.Id)
            .Select(x => x.ActivityCatalogId)
            .ToListAsync();
        Assert.Single(officialIds);
        Assert.Equal(actId, officialIds[0]);
        Assert.Equal([secondAct.Id], saveRes.Value!.SelectedActivityIds);
    }

    // Group 6: RepresentationBasis & Non-Duplication
    [Fact]
    public async Task Group6_RepresentationBasis_DynamicRules_And_NonDuplication_Work()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var (profile, actId) = await CreateApprovedIdentityCompanyAsync(db);
        var svc = CreateService(db);

        // CompanyAuthorization without RepresentativeAuthorization doc -> Missing
        var saveRes = await svc.SaveCompanyMerchantDraftAsync(profile.UserId, BuildValidCompanyRequest(
            1, actId, "GeneralPartnership", RepresentationBasis.CompanyAuthorization));
        var ver = saveRes.Value!.EditVersion;
        await svc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.CommercialRegistryPdf, ver++, CreatePdfFormFile("cr.pdf"));
        await svc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.ArticlesOfAssociation, ver++, CreatePdfFormFile("aoa.pdf"));

        var missingAuth = await svc.GetCommercialReadinessAsync(profile.UserId);
        Assert.Contains(CompanyMerchantDocumentTypes.RepresentativeAuthorization, missingAuth.Value!.MissingDocuments);

        // Set ProofDocumentType = CommercialRegistryPdf (accepted official doc already uploaded) -> no duplicate upload required!
        var saveWithProof = await svc.SaveCompanyMerchantDraftAsync(profile.UserId, BuildValidCompanyRequest(
            ver, actId, "GeneralPartnership", RepresentationBasis.CompanyAuthorization, proofDocumentType: CompanyMerchantDocumentTypes.CommercialRegistryPdf));
        Assert.True(saveWithProof.Succeeded);
        var readyWithExistingProof = await svc.GetCommercialReadinessAsync(profile.UserId);
        Assert.True(readyWithExistingProof.Value!.IsReady);
    }

    // Group 7: Date Logical Consistency
    [Fact]
    public async Task Group7_DateValidation_ChecksLogicalConsistency_WithoutBlockingExpiredDocs()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var (profile, actId) = await CreateApprovedIdentityCompanyAsync(db);
        var svc = CreateService(db);

        // Future RegistrationDate -> 400
        var futureRes = await svc.SaveCompanyMerchantDraftAsync(profile.UserId, BuildValidCompanyRequest(
            1, actId, registrationDate: DateOnly.FromDateTime(DateTime.UtcNow.AddDays(5))));
        Assert.False(futureRes.Succeeded);
        Assert.Equal("INVALID_DATE_CONSISTENCY", futureRes.ErrorCode);

        // Expiry before RegistrationDate -> 400
        var invertedRes = await svc.SaveCompanyMerchantDraftAsync(profile.UserId, BuildValidCompanyRequest(
            1, actId, registrationDate: new DateOnly(2023, 5, 1), renewalOrExpiryDate: new DateOnly(2022, 1, 1)));
        Assert.False(invertedRes.Succeeded);
        Assert.Equal("INVALID_DATE_CONSISTENCY", invertedRes.ErrorCode);

        // Past (expired) RenewalOrExpiryDate & AuthorizationExpiryDate (after issue date) -> ALLOWED
        var expiredAllowed = await svc.SaveCompanyMerchantDraftAsync(profile.UserId, BuildValidCompanyRequest(
            1, actId,
            basis: RepresentationBasis.AdministrativeAppointment,
            registrationDate: new DateOnly(2020, 1, 1),
            renewalOrExpiryDate: new DateOnly(2021, 1, 1),
            repIssueDate: new DateOnly(2020, 6, 1),
            repExpiryDate: new DateOnly(2021, 6, 1)));
        Assert.True(expiredAllowed.Succeeded);
    }

    // Group 8: Readiness, Submit & PersonalIdentity Isolation
    [Fact]
    public async Task Group8_Submit_EnforcesReadiness_And_IsolatesPersonalIdentityEditVersion()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var (profile, actId) = await CreateApprovedIdentityCompanyAsync(db);
        var svc = CreateService(db);

        // Initial GET initializes draft
        var init = await svc.GetMyCommercialDraftAsync(profile.UserId);
        Assert.True(init.Succeeded);
        var ver = init.Value!.EditVersion;

        // Submit before ready -> 422
        var notReadySubmit = await svc.SubmitCommercialDraftAsync(profile.UserId, new SubmitDraftRequest(ver));
        Assert.False(notReadySubmit.Succeeded);
        Assert.Equal(422, notReadySubmit.StatusCode);
        Assert.Equal("DRAFT_NOT_READY", notReadySubmit.ErrorCode);

        var saved = await svc.SaveCompanyMerchantDraftAsync(profile.UserId, BuildValidCompanyRequest(ver, actId, "GeneralPartnership"));
        ver = saved.Value!.EditVersion;
        await svc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.CommercialRegistryPdf, ver++, CreatePdfFormFile("cr.pdf"));
        await svc.UploadCommercialDocumentAsync(profile.UserId, CompanyMerchantDocumentTypes.ArticlesOfAssociation, ver++, CreatePdfFormFile("aoa.pdf"));

        var submitted = await svc.SubmitCommercialDraftAsync(profile.UserId, new SubmitDraftRequest(ver));
        Assert.True(submitted.Succeeded);
        Assert.Equal("Submitted", submitted.Value!.RequestStatus);

        var dbDraft = await db.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);
        Assert.Equal("Submitted", dbDraft.CommercialDraftStatus);
        Assert.Equal(ver + 1, dbDraft.CommercialEditVersion);
        // Personal Identity DraftStatus & EditVersion remain untouched!
        Assert.Equal("Draft", dbDraft.DraftStatus);
        Assert.Equal(1, dbDraft.EditVersion);
    }
}

