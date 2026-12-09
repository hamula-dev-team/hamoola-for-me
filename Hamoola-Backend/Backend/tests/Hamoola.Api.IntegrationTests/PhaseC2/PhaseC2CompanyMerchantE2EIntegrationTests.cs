using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.PhaseC2;

[Collection("DatabaseCollection")]
public sealed class PhaseC2CompanyMerchantE2EIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public PhaseC2CompanyMerchantE2EIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task CompanyMerchant_FullLiveE2E_ActionRequired_AD013_Governance_And_IDOR()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];

        // 1. Register CompanyMerchant via CompanyWeb
        var (compClient, compUserId) = await RegisterAndLoginCompanyMerchantAsync($"Tariq {runTag} Legal Rep", "CompE2E#2026");

        // 2. Strict Gate before identity approval -> 409 IDENTITY_APPROVAL_REQUIRED
        var gateResp = await compClient.GetAsync("/api/user-management/merchants/me/draft/commercial");
        Assert.Equal(HttpStatusCode.Conflict, gateResp.StatusCode);
        Assert.Contains("IDENTITY_APPROVAL_REQUIRED", await gateResp.Content.ReadAsStringAsync());

        // 3. Submit Personal Identity & Approve by VerificationReviewer
        await FillAndSubmitPersonalIdentityAsync(compClient, "Tariq", runTag, "Ali", "Al-Harthi");
        var reviewerClient = await LoginAdminAsync("+967770000001", "ReviewerDevPass123!");

        var idCaseId = await FindSingleCaseIdForUserAsync(reviewerClient, compUserId.ToString(), compUserId);
        await ClaimAndApproveAsync(reviewerClient, idCaseId);
        var handledCases = new HashSet<Guid> { idCaseId };

        // 4. Fetch eligible activities & legal forms
        var actResp = await compClient.GetAsync("/api/user-management/commercial-activities");
        Assert.Equal(HttpStatusCode.OK, actResp.StatusCode);
        var activities = JsonDocument.Parse(await actResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").EnumerateArray().ToList();
        Assert.True(activities.Count >= 2);
        var act1Id = activities[0].GetProperty("id").GetGuid();
        var act2Id = activities[1].GetProperty("id").GetGuid();

        var legalFormsResp = await compClient.GetAsync("/api/user-management/company-legal-forms");
        Assert.Equal(HttpStatusCode.OK, legalFormsResp.StatusCode);
        var legalForms = JsonDocument.Parse(await legalFormsResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").EnumerateArray().ToList();
        Assert.Equal(6, legalForms.Count);

        // 5. Save CompanyMerchant draft (LimitedPartnership + LegalPowerOfAttorney) & upload docs
        var draftResp = await compClient.GetAsync("/api/user-management/merchants/me/draft/commercial");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var editVer = JsonDocument.Parse(await draftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var saveResp = await compClient.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/company", new
        {
            expectedEditVersion = editVer,
            companyLegalName = "شركة الحارثي للتوصية البسيطة",
            legalFormCode = "LimitedPartnership",
            commercialRegistrationNumber = "CR-E2E-9001",
            issuingOffice = "وزارة الصناعة والتجارة - عدن",
            registrationDate = "2021-06-01",
            governorate = "عدن",
            district = "كريتر",
            registeredAddress = "كريتر - شارع أروى",
            companyPurpose = "خدمات النقل والشحن",
            registeredActivitiesText = "نقل وشحن البضائع",
            representativeCapacity = "وكيل قانوني",
            representationBasis = 4, // LegalPowerOfAttorney
            representativeIssuingAuthority = "محكمة صيرة",
            representativeIssueDate = "2023-02-01",
            representativeScopeOfPowers = "إدارة حساب الشركة والتعاقد",
            selectedActivityIds = new[] { act1Id }
        });
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);
        editVer = JsonDocument.Parse(await saveResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var (crVer, crDocId) = await UploadCommercialDocAsync(compClient, "CommercialRegistryPdf", editVer);
        var (aoaVer, _) = await UploadCommercialDocAsync(compClient, "ArticlesOfAssociation", crVer);
        var (bylawsVer, _) = await UploadCommercialDocAsync(compClient, "Bylaws", aoaVer);
        var (poaVer, _) = await UploadCommercialDocAsync(compClient, "LegalPowerOfAttorney", bylawsVer);

        // IDOR check: another user cannot download CompanyMerchant's uploaded document -> 403
        var (otherClient, _) = await RegisterAndLoginIndividualAsync("Other User", "Other#2026");
        var idorDocResp = await otherClient.GetAsync($"/api/user-management/documents/{crDocId}");
        Assert.Equal(HttpStatusCode.Forbidden, idorDocResp.StatusCode);

        // Readiness & Submit
        var readyResp = await compClient.GetAsync("/api/user-management/merchants/me/draft/commercial/readiness");
        Assert.Equal(HttpStatusCode.OK, readyResp.StatusCode);
        Assert.True(JsonDocument.Parse(await readyResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("isReady").GetBoolean());

        var subResp1 = await compClient.PostAsJsonAsync("/api/user-management/merchants/me/draft/commercial/submit", new { expectedEditVersion = poaVer });
        Assert.Equal(HttpStatusCode.OK, subResp1.StatusCode);

        // 6. ActionRequired rejecting LegalPowerOfAttorney -> Re-upload -> Resubmit -> Approve -> Verified
        reviewerClient = await LoginAdminAsync("+967770000001", "ReviewerDevPass123!");
        var commCase1 = await FindSingleCaseIdForUserAsync(reviewerClient, compUserId.ToString(), compUserId, handledCases);
        handledCases.Add(commCase1);
        await ClaimAndRejectAsync(reviewerClient, commCase1, "LegalPowerOfAttorney", "الوكالة غير واضحة");

        var afterReopen = await compClient.GetAsync("/api/user-management/merchants/me/draft/commercial");
        var reopenVer = JsonDocument.Parse(await afterReopen.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        var (poa2Ver, _) = await UploadCommercialDocAsync(compClient, "LegalPowerOfAttorney", reopenVer);
        var subResp2 = await compClient.PostAsJsonAsync("/api/user-management/merchants/me/draft/commercial/submit", new { expectedEditVersion = poa2Ver });
        Assert.Equal(HttpStatusCode.OK, subResp2.StatusCode);

        reviewerClient = await LoginAdminAsync("+967770000001", "ReviewerDevPass123!");
        var commCase2 = await FindSingleCaseIdForUserAsync(reviewerClient, compUserId.ToString(), compUserId, handledCases);
        handledCases.Add(commCase2);
        await ClaimAndApproveAsync(reviewerClient, commCase2);

        Guid profileId;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profile = await db.UserProfiles.AsNoTracking()
                .Include(p => p.CompanyMerchantProfile)
                .ThenInclude(c => c!.Representative)
                .FirstAsync(p => p.UserId == compUserId);
            profileId = profile.Id;
            Assert.Equal("Verified", profile.VerificationStatus);
            Assert.True(profile.CompanyMerchantProfile!.IsCommercialApproved);
            Assert.Equal("LimitedPartnership", profile.CompanyMerchantProfile.LegalFormCode);
            Assert.Equal(RepresentativeStatus.Active, profile.CompanyMerchantProfile.Representative!.RepresentativeStatus);
        }

        // 7. AD-013 Post-Verification Update: submit update -> Verified & old data intact -> Reject -> still Verified & old data intact -> Resubmit & Approve
        var postVerifyDraft = await compClient.GetAsync("/api/user-management/merchants/me/draft/commercial");
        var postVer = JsonDocument.Parse(await postVerifyDraft.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var updateResp = await compClient.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/company", new
        {
            expectedEditVersion = postVer,
            companyLegalName = "شركة الحارثي المحدثة",
            legalFormCode = "LimitedPartnership",
            commercialRegistrationNumber = "CR-E2E-9001",
            issuingOffice = "وزارة الصناعة والتجارة - عدن",
            registrationDate = "2021-06-01",
            governorate = "عدن",
            district = "المعلا",
            registeredAddress = "المعلا - الشارع الرئيسي",
            companyPurpose = "خدمات النقل واللوجستيات المتكاملة",
            registeredActivitiesText = "نقل وشحن وتخليص",
            representativeCapacity = "وكيل قانوني",
            representationBasis = 4,
            representativeIssuingAuthority = "محكمة صيرة",
            representativeIssueDate = "2023-02-01",
            representativeScopeOfPowers = "إدارة حساب الشركة والتعاقد",
            selectedActivityIds = new[] { act2Id }
        });
        Assert.Equal(HttpStatusCode.OK, updateResp.StatusCode);
        var updVer = JsonDocument.Parse(await updateResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var subUpd = await compClient.PostAsJsonAsync("/api/user-management/merchants/me/draft/commercial/submit", new { expectedEditVersion = updVer });
        Assert.Equal(HttpStatusCode.OK, subUpd.StatusCode);

        // During review: still Verified and old data (كريتر, act1Id) intact
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profile = await db.UserProfiles.AsNoTracking().Include(p => p.CompanyMerchantProfile).FirstAsync(p => p.Id == profileId);
            Assert.Equal("Verified", profile.VerificationStatus);
            Assert.Equal("كريتر", profile.CompanyMerchantProfile!.District);
            Assert.Equal([act1Id], await db.MerchantSelectedActivities.Where(x => x.UserProfileId == profileId).Select(x => x.ActivityCatalogId).ToListAsync());
        }

        // Reject update -> still Verified and old data intact
        reviewerClient = await LoginAdminAsync("+967770000001", "ReviewerDevPass123!");
        var updCase1 = await FindSingleCaseIdForUserAsync(reviewerClient, compUserId.ToString(), compUserId, handledCases);
        handledCases.Add(updCase1);
        await ClaimAndRejectAsync(reviewerClient, updCase1, "District", "يرجى التحقق من العنوان");
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profile = await db.UserProfiles.AsNoTracking().Include(p => p.CompanyMerchantProfile).FirstAsync(p => p.Id == profileId);
            Assert.Equal("Verified", profile.VerificationStatus);
            Assert.Equal("كريتر", profile.CompanyMerchantProfile!.District);
        }

        // Resubmit & Approve update -> NOW المعلا & act2Id active
        var afterRejDraft = await compClient.GetAsync("/api/user-management/merchants/me/draft/commercial");
        var rejVer = JsonDocument.Parse(await afterRejDraft.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        var subUpd2 = await compClient.PostAsJsonAsync("/api/user-management/merchants/me/draft/commercial/submit", new { expectedEditVersion = rejVer });
        Assert.Equal(HttpStatusCode.OK, subUpd2.StatusCode);

        reviewerClient = await LoginAdminAsync("+967770000001", "ReviewerDevPass123!");
        var updCase2 = await FindSingleCaseIdForUserAsync(reviewerClient, compUserId.ToString(), compUserId, handledCases);
        handledCases.Add(updCase2);
        await ClaimAndApproveAsync(reviewerClient, updCase2);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var company = await db.CompanyMerchantProfiles.AsNoTracking().FirstAsync(c => c.UserProfileId == profileId);
            Assert.Equal("المعلا", company.District);
            Assert.Equal([act2Id], await db.MerchantSelectedActivities.Where(x => x.UserProfileId == profileId).Select(x => x.ActivityCatalogId).ToListAsync());
        }

        // 8. Governance Security: VerificationReviewer -> 403 Forbidden; SuperAdmin -> 200 OK + AdminAuditLogs
        reviewerClient = await LoginAdminAsync("+967770000001", "ReviewerDevPass123!");
        var revSuspendResp = await reviewerClient.PostAsJsonAsync(
            $"/api/administration/company-merchants/{profileId}/representative/suspend",
            new { reasonCode = "REVOKED", reasonNotes = "Attempt by reviewer" });
        Assert.Equal(HttpStatusCode.Forbidden, revSuspendResp.StatusCode);

        var superAdminClient = await LoginAdminAsync("+967770000002", "SuperAdminDevPass123!");
        var saSuspendResp = await superAdminClient.PostAsJsonAsync(
            $"/api/administration/company-merchants/{profileId}/representative/suspend",
            new { reasonCode = "AUTHORITY_REVOKED", reasonNotes = "تم سحب الوكالة" });
        Assert.Equal(HttpStatusCode.OK, saSuspendResp.StatusCode);

        var saReactivateResp = await superAdminClient.PostAsJsonAsync(
            $"/api/administration/company-merchants/{profileId}/representative/reactivate",
            new { reasonNotes = "تم تجديد الصلاحية" });
        Assert.Equal(HttpStatusCode.OK, saReactivateResp.StatusCode);

        using (var scope = _factory.Services.CreateScope())
        {
            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var auditActions = await adminDb.AdminAuditLogs
                .Where(a => a.Action == "CompanyRepresentativeSuspended" || a.Action == "CompanyRepresentativeReactivated")
                .Select(a => a.Action)
                .ToListAsync();
            Assert.Contains("CompanyRepresentativeSuspended", auditActions);
            Assert.Contains("CompanyRepresentativeReactivated", auditActions);
        }
    }

    private async Task<(HttpClient Client, Guid UserId)> RegisterAndLoginCompanyMerchantAsync(string fullName, string password)
        => await RegisterAndLoginAsync("CompanyMerchant", "WebPlatform", fullName, password);

    private async Task<(HttpClient Client, Guid UserId)> RegisterAndLoginIndividualAsync(string fullName, string password)
        => await RegisterAndLoginAsync("Customer", "Mobile", fullName, password);

    private async Task<(HttpClient Client, Guid UserId)> RegisterAndLoginAsync(string accountType, string channel, string fullName, string password)
    {
        using var client = _factory.CreateClient();
        var phone = "+96777" + Random.Shared.Next(1000000, 9999999);

        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", channel);
        startReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType,
            fullName,
            phoneNumber = phone,
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var startResp = await client.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startDoc = JsonDocument.Parse(await startResp.Content.ReadAsStringAsync());
        var bindingId = startDoc.RootElement.GetProperty("registrationBindingId").GetGuid();
        var regToken = startDoc.RootElement.GetProperty("registrationAccessToken").GetString()!;
        var otp = _factory.LogSink.ExtractLatestDevOtp(phone) ?? "123456";

        using var verifyReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/otp/verify");
        verifyReq.Headers.Add("X-Registration-Access-Token", regToken);
        verifyReq.Content = JsonContent.Create(new { otp });
        var verifyResp = await client.SendAsync(verifyReq);
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);

        using var completeReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/complete");
        completeReq.Headers.Add("X-Registration-Access-Token", regToken);
        completeReq.Content = JsonContent.Create(new { password });
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);
        var userId = JsonDocument.Parse(await completeResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("identityUserId").GetGuid();

        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new { phoneNumber = phone, password });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginDoc = JsonDocument.Parse(await loginResp.Content.ReadAsStringAsync());
        var token = loginDoc.RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;

        var authed = _factory.CreateClient();
        authed.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return (authed, userId);
    }

    private static async Task FillAndSubmitPersonalIdentityAsync(HttpClient client, string first, string father, string grandfather, string family)
    {
        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var ver = JsonDocument.Parse(await draftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var idResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = ver,
            firstName = first,
            fatherName = father,
            grandfatherName = grandfather,
            familyName = family,
            identityType = 2,
            nationality = 1,
            nationalId = "01010556677",
            issuingAuthority = "الأحوال المدنية",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "عدن",
            dateOfBirth = "1990-01-01"
        });
        var idRespBody = await idResp.Content.ReadAsStringAsync();
        Assert.True(idResp.IsSuccessStatusCode, $"Identity update failed: {idResp.StatusCode} {idRespBody}");
        ver = JsonDocument.Parse(idRespBody)
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            var content = new ByteArrayContent(ValidPngBytes());
            content.Headers.ContentType = MediaTypeHeaderValue.Parse("image/png");
            form.Add(content, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(ver.ToString()), "expectedEditVersion");
            var upResp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.True(upResp.IsSuccessStatusCode);
            var refreshed = await client.GetAsync("/api/user-management/profiles/me/draft");
            ver = JsonDocument.Parse(await refreshed.Content.ReadAsStringAsync())
                .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        }

        var subResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, subResp.StatusCode);
    }

    private static async Task<(int NextEditVersion, Guid DocumentId)> UploadCommercialDocAsync(HttpClient client, string docType, int expectedVer)
    {
        using var form = new MultipartFormDataContent();
        var content = new ByteArrayContent(ValidPdfBytes());
        content.Headers.ContentType = MediaTypeHeaderValue.Parse("application/pdf");
        form.Add(content, "file", $"{docType}.pdf");
        form.Add(new StringContent(docType), "documentType");
        form.Add(new StringContent(expectedVer.ToString()), "expectedEditVersion");
        var resp = await client.PostAsync("/api/user-management/merchants/me/draft/commercial/documents", form);
        Assert.True(resp.IsSuccessStatusCode, $"Commercial doc upload failed: {resp.StatusCode}");
        var docId = JsonDocument.Parse(await resp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("documentId").GetGuid();

        var draftResp = await client.GetAsync("/api/user-management/merchants/me/draft/commercial");
        var nextVer = JsonDocument.Parse(await draftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        return (nextVer, docId);
    }

    private async Task<HttpClient> LoginAdminAsync(string phone, string password)
    {
        using var client = _factory.CreateClient();
        var resp = await client.PostAsJsonAsync("/api/identity/auth/admin/login", new { phoneNumber = phone, password });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var token = JsonDocument.Parse(await resp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
        var authed = _factory.CreateClient();
        authed.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return authed;
    }

    private static async Task<Guid> FindSingleCaseIdForUserAsync(
        HttpClient reviewerClient,
        string searchTerm,
        Guid userId,
        HashSet<Guid>? excludeCaseIds = null)
    {
        var queueResp = await reviewerClient.GetAsync($"/api/administration/verification-queue?searchTerm={Uri.EscapeDataString(searchTerm)}&pageSize=50");
        var queueBody = await queueResp.Content.ReadAsStringAsync();
        Assert.True(queueResp.IsSuccessStatusCode, $"Queue failed: {queueResp.StatusCode} {queueBody} WWW-Auth={queueResp.Headers.WwwAuthenticate}");
        var items = JsonDocument.Parse(queueBody)
            .RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
            .Where(c => c.GetProperty("userId").GetGuid() == userId &&
                        (excludeCaseIds is null || !excludeCaseIds.Contains(c.GetProperty("caseId").GetGuid())))
            .ToList();
        Assert.Single(items);
        return items[0].GetProperty("caseId").GetGuid();
    }

    private static async Task ClaimAndApproveAsync(HttpClient reviewerClient, Guid caseId)
    {
        var claimResp = await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/claim", new { });
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claimId = JsonDocument.Parse(await claimResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("claimId").GetGuid();

        using var approveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve");
        approveReq.Headers.Add("X-Claim-Id", claimId.ToString());
        approveReq.Content = JsonContent.Create(new { notes = "Phase C2 E2E Approval" });
        var approveResp = await reviewerClient.SendAsync(approveReq);
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);
    }

    private static async Task ClaimAndRejectAsync(HttpClient reviewerClient, Guid caseId, string targetIdentifier, string description)
    {
        var claimResp = await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/claim", new { });
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claimId = JsonDocument.Parse(await claimResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("claimId").GetGuid();

        using var rejectReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/reject");
        rejectReq.Headers.Add("X-Claim-Id", claimId.ToString());
        rejectReq.Content = JsonContent.Create(new
        {
            notes = description,
            rejectionReasons = new[]
            {
                new
                {
                    targetType = 0,
                    targetIdentifier,
                    reasonCode = "ACTION_REQUIRED",
                    description,
                    requiresReplacement = true
                }
            }
        });
        var rejectResp = await reviewerClient.SendAsync(rejectReq);
        Assert.Equal(HttpStatusCode.OK, rejectResp.StatusCode);
    }

    private static byte[] ValidPngBytes()
    {
        var bytes = new byte[1024];
        bytes[0] = 0x89; bytes[1] = 0x50; bytes[2] = 0x4E; bytes[3] = 0x47;
        return bytes;
    }

    private static byte[] ValidPdfBytes() =>
        Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
}

