using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.PhaseC1;

[Collection("DatabaseCollection")]
public sealed class Phase2IndividualMerchantHardeningIntegrationTests
    : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public Phase2IndividualMerchantHardeningIntegrationTests(
        PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task IndividualMerchant_SaveAndSubmit_SucceedsWithoutCancelledActivityFields()
    {
        var (client, _, _) = await RegisterAndLoginAsync("IndividualMerchant", "Mobile", "تاجر فردي اختبار 1", "StrongPass123!");
        await FillAndSubmitPersonalIdentityAsync(client, "أحمد", "علي", "حسن", "التاجر");

        var draft = await GetCommercialDraftAsync(client);
        var ver = draft.GetProperty("editVersion").GetInt32();

        // Save without PrimaryActivityCode, BusinessActivityName, BusinessDescription, or SelectedActivityIds (AD-033..035)
        var saveResp = await client.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/individual", new
        {
            expectedEditVersion = ver,
            businessName = "متجر النور التجاري",
            commercialRegistrationNumber = "CR-IND-1001",
            issuingOffice = "مكتب الصناعة والتجارة",
            registrationDate = "2024-01-01",
            renewalOrExpiryDate = "2028-01-01",
            registeredAddress = "شارع الزبيري",
            city = "صنعاء",
            taxNumber = "TAX-IND-1001"
        });
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);
        var saveJson = JsonDocument.Parse(await saveResp.Content.ReadAsStringAsync());
        ver = saveJson.RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        (ver, _) = await UploadCommercialDocAsync(client, "CommercialRegistryPdf", ver, isPdf: true);

        var submitResp = await client.PostAsJsonAsync(
            "/api/user-management/merchants/me/draft/commercial/submit",
            new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
    }

    [Fact]
    public async Task IndividualMerchant_SaveUploadDelete_AreRejectedInSubmittedState()
    {
        var (client, docId, ver) = await SetupReadyIndividualMerchantWithSubmittedCommercialAsync();

        await AssertAllMutationsRejectedAsync(client, docId, ver, HttpStatusCode.Conflict, "ALREADY_SUBMITTED");
    }

    [Fact]
    public async Task IndividualMerchant_SaveUploadDelete_AreRejectedInUnderReviewState()
    {
        var (client, docId, ver, caseId) = await SetupSubmittedIndividualMerchantWithCaseIdAsync();

        using var reviewer = await LoginReviewerAsync();
        await ClaimCaseAsync(reviewer, caseId);

        await AssertAllMutationsRejectedAsync(client, docId, ver, HttpStatusCode.Conflict, "ALREADY_SUBMITTED");
    }

    [Fact]
    public async Task IndividualMerchant_SaveUploadDelete_AreRejectedInFrozenState()
    {
        var (client, userId, docId, ver) = await SetupEditableIndividualMerchantWithDocAsync();

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profile = await db.UserProfiles.FirstAsync(p => p.UserId == userId);
            var draft = await db.UserProfileDrafts.FirstAsync(d => d.UserProfileId == profile.Id);
            draft.DraftStatus = "Frozen";
            await db.SaveChangesAsync();
        }

        await AssertAllMutationsRejectedAsync(client, docId, ver, HttpStatusCode.Conflict, "DRAFT_FROZEN");
    }

    [Fact]
    public async Task IndividualMerchant_SaveUploadDelete_AreRejectedInApprovedState()
    {
        var (client, docId, ver, caseId) = await SetupSubmittedIndividualMerchantWithCaseIdAsync();

        using var reviewer = await LoginReviewerAsync();
        var claimId = await ClaimCaseAsync(reviewer, caseId);
        await ApproveCaseAsync(reviewer, caseId, claimId);

        await AssertAllMutationsRejectedAsync(client, docId, ver, HttpStatusCode.Conflict, "DRAFT_APPROVED");
    }

    [Fact]
    public async Task IndividualMerchant_EditableStates_AllowUploadSaveDelete_EvenWhenPersonalIdentitySubmittedOrApproved()
    {
        var (client, userId, _, ver, caseId, identityCaseId) = await SetupSubmittedIndividualMerchantWithCaseIdAndUserAsync();

        // Approve Personal Identity first so PersonalIdentity is Approved, while Commercial is rejected to ActionRequired
        using var reviewer = await LoginReviewerAsync();
        var idClaim = await ClaimCaseAsync(reviewer, identityCaseId);
        await ApproveCaseAsync(reviewer, identityCaseId, idClaim);

        var commercialClaim = await ClaimCaseAsync(reviewer, caseId);
        await RejectCaseAsync(reviewer, caseId, commercialClaim);

        // Now Personal Identity is Approved, Commercial is ActionRequired -> mutations MUST succeed
        var refreshedDraft = await GetCommercialDraftAsync(client);
        ver = refreshedDraft.GetProperty("editVersion").GetInt32();

        var saveResp = await client.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/individual", new
        {
            expectedEditVersion = ver,
            businessName = "متجر النور المحدث",
            commercialRegistrationNumber = "CR-IND-2002",
            issuingOffice = "مكتب الصناعة",
            registrationDate = "2024-02-01",
            renewalOrExpiryDate = "2029-02-01",
            registeredAddress = "شارع الملكة أروى",
            city = "عدن",
            taxNumber = "TAX-IND-2002"
        });
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);
        ver = JsonDocument.Parse(await saveResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        // Replace existing commercial document via POST
        (ver, var replacedDocId) = await UploadCommercialDocAsync(client, "CommercialRegistryPdf", ver, isPdf: true);
        Assert.NotEqual(Guid.Empty, replacedDocId);

        // Delete existing commercial document
        var delResp = await client.DeleteAsync(
            $"/api/user-management/merchants/me/draft/commercial/documents/{replacedDocId}?expectedEditVersion={ver}");
        Assert.Equal(HttpStatusCode.OK, delResp.StatusCode);
    }

    [Fact]
    public async Task IndividualMerchant_DeleteCommercialDocument_SucceedsWithValidVersion_AndIncrementsEditVersion()
    {
        var (client, _, docId, ver) = await SetupEditableIndividualMerchantWithDocAsync();

        var delResp = await client.DeleteAsync(
            $"/api/user-management/merchants/me/draft/commercial/documents/{docId}?expectedEditVersion={ver}");
        Assert.Equal(HttpStatusCode.OK, delResp.StatusCode);

        var updatedDraft = await GetCommercialDraftAsync(client);
        var newVer = updatedDraft.GetProperty("editVersion").GetInt32();
        Assert.Equal(ver + 1, newVer);

        var getDocResp = await client.GetAsync($"/api/user-management/documents/{docId}");
        Assert.Equal(HttpStatusCode.NotFound, getDocResp.StatusCode);
    }

    [Fact]
    public async Task IndividualMerchant_DeleteCommercialDocument_RejectedWith409_WhenExpectedEditVersionIsStale()
    {
        var (client, _, docId, ver) = await SetupEditableIndividualMerchantWithDocAsync();

        var staleVer = ver - 1;
        if (staleVer <= 0)
        {
            // Bump version once so staleVer > 0 passes query validation and hits service concurrency check
            (ver, docId) = await UploadCommercialDocAsync(client, "CommercialRegistryPdf", ver, isPdf: true);
            staleVer = ver - 1;
        }

        var delResp = await client.DeleteAsync(
            $"/api/user-management/merchants/me/draft/commercial/documents/{docId}?expectedEditVersion={staleVer}");
        Assert.Equal(HttpStatusCode.Conflict, delResp.StatusCode);
        var body = await delResp.Content.ReadAsStringAsync();
        Assert.Contains("CONCURRENCY_CONFLICT", body);
    }

    [Fact]
    public async Task IndividualMerchant_DeleteCommercialDocument_RejectedWith404_WhenDocumentBelongsToAnotherUser()
    {
        var (_, _, otherDocId, _) = await SetupEditableIndividualMerchantWithDocAsync();
        var (attackerClient, _, _, attackerVer) = await SetupEditableIndividualMerchantWithDocAsync();

        var delResp = await attackerClient.DeleteAsync(
            $"/api/user-management/merchants/me/draft/commercial/documents/{otherDocId}?expectedEditVersion={attackerVer}");
        Assert.Equal(HttpStatusCode.NotFound, delResp.StatusCode);
    }

    [Fact]
    public async Task IndividualMerchant_CommercialDraftStatus_IsIndependentFromPersonalIdentitySubmissionAndApproval()
    {
        var searchName = $"IndStatus {Guid.NewGuid():N}"[..20];
        var (client, userId, _) = await RegisterAndLoginAsync("IndividualMerchant", "Mobile", searchName, "StrongPass123!");

        // Before any identity or commercial work, commercial draftStatus is Draft
        var initialCommercial = await GetCommercialDraftAsync(client);
        Assert.Equal("Draft", initialCommercial.GetProperty("draftStatus").GetString());

        // 1. Submit Personal Identity only -> commercial draftStatus MUST remain Draft
        await FillAndSubmitPersonalIdentityAsync(client, searchName, "علي", "حسن", "التاجر");
        var afterIdentitySubmit = await GetCommercialDraftAsync(client);
        Assert.Equal("Draft", afterIdentitySubmit.GetProperty("draftStatus").GetString());
        Assert.False(afterIdentitySubmit.GetProperty("isCommercialApproved").GetBoolean());

        // 2. Approve Personal Identity only -> commercial draftStatus MUST remain Draft
        using var reviewer = await LoginReviewerAsync();
        var identityCaseId = await GetLatestQueueCaseIdAsync(reviewer, userId, searchName);
        var identityClaimId = await ClaimCaseAsync(reviewer, identityCaseId);
        await ApproveCaseAsync(reviewer, identityCaseId, identityClaimId);

        var afterIdentityApprove = await GetCommercialDraftAsync(client);
        Assert.Equal("Draft", afterIdentityApprove.GetProperty("draftStatus").GetString());
        Assert.False(afterIdentityApprove.GetProperty("isCommercialApproved").GetBoolean());
    }

    [Fact]
    public async Task IndividualMerchant_CommercialDraftStatus_TracksSubmitted_ActionRequired_Approved_And_Frozen()
    {
        var searchName = $"IndCycle {Guid.NewGuid():N}"[..20];
        var (client, userId, _) = await RegisterAndLoginAsync("IndividualMerchant", "Mobile", searchName, "StrongPass123!");
        await FillAndSubmitPersonalIdentityAsync(client, searchName, "علي", "حسن", "التاجر");
        using var reviewer = await LoginReviewerAsync();
        var identityCaseId = await GetLatestQueueCaseIdAsync(reviewer, userId, searchName);

        var draft = await GetCommercialDraftAsync(client);
        var ver = draft.GetProperty("editVersion").GetInt32();
        var saveResp = await client.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/individual", new
        {
            expectedEditVersion = ver,
            businessName = "متجر النور",
            commercialRegistrationNumber = "CR-1001",
            issuingOffice = "مكتب الصناعة",
            registrationDate = "2024-01-01",
            renewalOrExpiryDate = "2028-01-01",
            registeredAddress = "شارع الزبيري",
            city = "صنعاء",
            taxNumber = "TAX-1001"
        });
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);
        ver = JsonDocument.Parse(await saveResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        (ver, _) = await UploadCommercialDocAsync(client, "CommercialRegistryPdf", ver, isPdf: true);

        var submitResp = await client.PostAsJsonAsync(
            "/api/user-management/merchants/me/draft/commercial/submit",
            new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var commercialCaseId = await GetLatestQueueCaseIdAsync(reviewer, userId, searchName, excludeCaseId: identityCaseId);

        // 3. Commercial submitted -> draftStatus is Submitted
        var submittedDraft = await GetCommercialDraftAsync(client);
        Assert.Equal("Submitted", submittedDraft.GetProperty("draftStatus").GetString());

        // 4. Reviewer rejects commercial -> draftStatus is ActionRequired
        var claim1 = await ClaimCaseAsync(reviewer, commercialCaseId);
        await RejectCaseAsync(reviewer, commercialCaseId, claim1);

        var actionRequiredDraft = await GetCommercialDraftAsync(client);
        Assert.Equal("ActionRequired", actionRequiredDraft.GetProperty("draftStatus").GetString());

        // 5. Approved commercial -> draftStatus is Approved
        var (approvedClient, _, _, approvedCaseId) = await SetupSubmittedIndividualMerchantWithCaseIdAsync();
        using var reviewer2 = await LoginReviewerAsync();
        var claim2 = await ClaimCaseAsync(reviewer2, approvedCaseId);
        await ApproveCaseAsync(reviewer2, approvedCaseId, claim2);

        var approvedDraft = await GetCommercialDraftAsync(approvedClient);
        Assert.Equal("Approved", approvedDraft.GetProperty("draftStatus").GetString());
        Assert.True(approvedDraft.GetProperty("isCommercialApproved").GetBoolean());

        // 6. Frozen commercial draft -> draftStatus is Frozen
        var (frozenClient, frozenUserId, _, _) = await SetupEditableIndividualMerchantWithDocAsync();
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profile = await db.UserProfiles.FirstAsync(p => p.UserId == frozenUserId);
            var frozenDraftEntity = await db.UserProfileDrafts.FirstAsync(d => d.UserProfileId == profile.Id);
            frozenDraftEntity.CommercialDraftStatus = "Frozen";
            await db.SaveChangesAsync();
        }
        var frozenDraft = await GetCommercialDraftAsync(frozenClient);
        Assert.Equal("Frozen", frozenDraft.GetProperty("draftStatus").GetString());
    }

    [Fact]
    public async Task IndividualMerchant_DeleteCommercialDocument_RejectedWith400_WhenDocumentIsPersonalIdentityNotCommercial()
    {
        var (client, _, _, ver, identityFrontDocId) = await SetupEditableIndividualMerchantWithDocAndIdentityAsync();

        var delResp = await client.DeleteAsync(
            $"/api/user-management/merchants/me/draft/commercial/documents/{identityFrontDocId}?expectedEditVersion={ver}");
        Assert.Equal(HttpStatusCode.BadRequest, delResp.StatusCode);
    }

    private async Task AssertAllMutationsRejectedAsync(
        HttpClient client,
        Guid docId,
        int expectedEditVersion,
        HttpStatusCode expectedStatus,
        string expectedErrorCode)
    {
        var saveResp = await client.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/individual", new
        {
            expectedEditVersion,
            businessName = "محاولة تعديل",
            commercialRegistrationNumber = "CR-BLOCKED",
            issuingOffice = "جهة",
            registrationDate = "2024-01-01",
            renewalOrExpiryDate = "2028-01-01",
            registeredAddress = "شارع",
            city = "صنعاء",
            taxNumber = "TAX-BLOCKED"
        });
        Assert.Equal(expectedStatus, saveResp.StatusCode);
        Assert.Contains(expectedErrorCode, await saveResp.Content.ReadAsStringAsync());

        using var form = new MultipartFormDataContent();
        var content = new ByteArrayContent(ValidPdfBytes());
        content.Headers.ContentType = MediaTypeHeaderValue.Parse("application/pdf");
        form.Add(content, "file", "CommercialRegistryPdf.pdf");
        form.Add(new StringContent("CommercialRegistryPdf"), "documentType");
        form.Add(new StringContent(expectedEditVersion.ToString()), "expectedEditVersion");
        var upResp = await client.PostAsync("/api/user-management/merchants/me/draft/commercial/documents", form);
        Assert.Equal(expectedStatus, upResp.StatusCode);
        Assert.Contains(expectedErrorCode, await upResp.Content.ReadAsStringAsync());

        var delResp = await client.DeleteAsync(
            $"/api/user-management/merchants/me/draft/commercial/documents/{docId}?expectedEditVersion={expectedEditVersion}");
        Assert.Equal(expectedStatus, delResp.StatusCode);
        Assert.Contains(expectedErrorCode, await delResp.Content.ReadAsStringAsync());
    }

    private async Task<(HttpClient Client, Guid UserId, Guid DocId, int EditVersion)> SetupEditableIndividualMerchantWithDocAsync()
    {
        var (client, userId, docId, ver, _, _, _) = await SetupEditableIndividualMerchantWithDetailsAsync();
        return (client, userId, docId, ver);
    }

    private async Task<(HttpClient Client, Guid UserId, Guid DocId, int EditVersion, Guid IdentityFrontDocId)> SetupEditableIndividualMerchantWithDocAndIdentityAsync()
    {
        var (client, userId, docId, ver, identityFrontDocId, _, _) = await SetupEditableIndividualMerchantWithDetailsAsync();
        return (client, userId, docId, ver, identityFrontDocId);
    }

    private async Task<(HttpClient Client, Guid UserId, Guid DocId, int EditVersion, Guid IdentityFrontDocId, Guid IdentityCaseId, string SearchName)> SetupEditableIndividualMerchantWithDetailsAsync()
    {
        var searchName = $"Merchant {Guid.NewGuid():N}"[..20];
        var (client, userId, _) = await RegisterAndLoginAsync("IndividualMerchant", "Mobile", searchName, "StrongPass123!");
        var identityFrontDocId = await FillAndSubmitPersonalIdentityAsync(client, searchName, "علي", "حسن", "التاجر");
        using var reviewer = await LoginReviewerAsync();
        var identityCaseId = await GetLatestQueueCaseIdAsync(reviewer, userId, searchName);

        var draft = await GetCommercialDraftAsync(client);
        var ver = draft.GetProperty("editVersion").GetInt32();

        var saveResp = await client.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/individual", new
        {
            expectedEditVersion = ver,
            businessName = "متجر النور",
            commercialRegistrationNumber = "CR-1001",
            issuingOffice = "مكتب الصناعة",
            registrationDate = "2024-01-01",
            renewalOrExpiryDate = "2028-01-01",
            registeredAddress = "شارع الزبيري",
            city = "صنعاء",
            taxNumber = "TAX-1001"
        });
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);
        ver = JsonDocument.Parse(await saveResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        (ver, var docId) = await UploadCommercialDocAsync(client, "CommercialRegistryPdf", ver, isPdf: true);
        return (client, userId, docId, ver, identityFrontDocId, identityCaseId, searchName);
    }

    private async Task<(HttpClient Client, Guid DocId, int EditVersion)> SetupReadyIndividualMerchantWithSubmittedCommercialAsync()
    {
        var (client, _, docId, ver, _, _) = await SetupSubmittedIndividualMerchantWithCaseIdAndUserAsync();
        return (client, docId, ver);
    }

    private async Task<(HttpClient Client, Guid DocId, int EditVersion, Guid CaseId)> SetupSubmittedIndividualMerchantWithCaseIdAsync()
    {
        var (client, _, docId, ver, caseId, _) = await SetupSubmittedIndividualMerchantWithCaseIdAndUserAsync();
        return (client, docId, ver, caseId);
    }

    private async Task<(HttpClient Client, Guid UserId, Guid DocId, int EditVersion, Guid CaseId, Guid IdentityCaseId)> SetupSubmittedIndividualMerchantWithCaseIdAndUserAsync()
    {
        var (client, userId, docId, ver, _, identityCaseId, searchName) = await SetupEditableIndividualMerchantWithDetailsAsync();

        var submitResp = await client.PostAsJsonAsync(
            "/api/user-management/merchants/me/draft/commercial/submit",
            new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);

        using var reviewer = await LoginReviewerAsync();
        var caseId = await GetLatestQueueCaseIdAsync(reviewer, userId, searchName, excludeCaseId: identityCaseId);

        var refreshed = await GetCommercialDraftAsync(client);
        var currentVer = refreshed.GetProperty("editVersion").GetInt32();
        return (client, userId, docId, currentVer, caseId, identityCaseId);
    }

    private static async Task<Guid> GetLatestQueueCaseIdAsync(HttpClient reviewerClient, Guid userId, string searchName, Guid? excludeCaseId = null)
    {
        var queueResp = await reviewerClient.GetAsync($"/api/administration/verification-queue?searchTerm={Uri.EscapeDataString(searchName)}&pageSize=50");
        Assert.Equal(HttpStatusCode.OK, queueResp.StatusCode);
        var queueDoc = JsonDocument.Parse(await queueResp.Content.ReadAsStringAsync());
        var match = queueDoc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
            .Where(c => c.GetProperty("userId").GetGuid() == userId)
            .Select(c => c.GetProperty("caseId").GetGuid())
            .First(id => !excludeCaseId.HasValue || id != excludeCaseId.Value);
        return match;
    }

    private static async Task<JsonElement> GetCommercialDraftAsync(HttpClient client)
    {
        var resp = await client.GetAsync("/api/user-management/merchants/me/draft/commercial");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        return JsonDocument.Parse(await resp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").Clone();
    }

    private static async Task<(int EditVersion, Guid DocumentId)> UploadCommercialDocAsync(
        HttpClient client, string docType, int expectedVer, bool isPdf)
    {
        using var form = new MultipartFormDataContent();
        var bytes = isPdf ? ValidPdfBytes() : ValidPngBytes();
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = MediaTypeHeaderValue.Parse(isPdf ? "application/pdf" : "image/png");
        form.Add(content, "file", $"{docType}.{(isPdf ? "pdf" : "png")}");
        form.Add(new StringContent(docType), "documentType");
        form.Add(new StringContent(expectedVer.ToString()), "expectedEditVersion");
        var resp = await client.PostAsync("/api/user-management/merchants/me/draft/commercial/documents", form);
        Assert.True(resp.IsSuccessStatusCode, $"Commercial doc upload failed: {resp.StatusCode} {await resp.Content.ReadAsStringAsync()}");

        var docId = JsonDocument.Parse(await resp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("documentId").GetGuid();

        var draft = await GetCommercialDraftAsync(client);
        return (draft.GetProperty("editVersion").GetInt32(), docId);
    }

    private async Task<(HttpClient Client, Guid UserId, string Phone)> RegisterAndLoginAsync(
        string accountType, string channel, string fullName, string password)
    {
        using var client = _factory.CreateClient();
        var phone = GenerateUniquePhone();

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
        var accessToken = JsonDocument.Parse(await loginResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;

        var authedClient = _factory.CreateClient();
        authedClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return (authedClient, userId, phone);
    }

    private static async Task<Guid> FillAndSubmitPersonalIdentityAsync(
        HttpClient client, string first, string father, string grand, string family)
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
            grandfatherName = grand,
            familyName = family,
            identityType = 2,
            nationality = 1,
            nationalId = "01010112233",
            issuingAuthority = "الأحوال المدنية",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "صنعاء",
            dateOfBirth = "1990-01-01"
        });
        Assert.True(idResp.IsSuccessStatusCode);
        ver = JsonDocument.Parse(await idResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var identityFrontDocId = Guid.Empty;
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
            if (docType == "IdentityFront")
            {
                identityFrontDocId = JsonDocument.Parse(await upResp.Content.ReadAsStringAsync())
                    .RootElement.GetProperty("data").GetProperty("documentId").GetGuid();
            }
            var refreshed = await client.GetAsync("/api/user-management/profiles/me/draft");
            ver = JsonDocument.Parse(await refreshed.Content.ReadAsStringAsync())
                .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        }

        var subResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, subResp.StatusCode);
        return identityFrontDocId;
    }

    private async Task<HttpClient> LoginReviewerAsync()
    {
        using var client = _factory.CreateClient();
        var resp = await client.PostAsJsonAsync("/api/identity/auth/admin/login", new
        {
            phoneNumber = "+967770000001",
            password = "ReviewerDevPass123!"
        });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var token = JsonDocument.Parse(await resp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
        var authed = _factory.CreateClient();
        authed.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return authed;
    }

    private static async Task<Guid> ClaimCaseAsync(HttpClient reviewerClient, Guid caseId)
    {
        var claimResp = await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/claim", new { });
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        return JsonDocument.Parse(await claimResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("claimId").GetGuid();
    }

    private static async Task ApproveCaseAsync(HttpClient reviewerClient, Guid caseId, Guid claimId)
    {
        using var approveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve");
        approveReq.Headers.Add("X-Claim-Id", claimId.ToString());
        approveReq.Content = JsonContent.Create(new { notes = "Phase 2 Approval" });
        var approveResp = await reviewerClient.SendAsync(approveReq);
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);
    }

    private static async Task RejectCaseAsync(HttpClient reviewerClient, Guid caseId, Guid claimId)
    {
        using var rejectReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/reject");
        rejectReq.Headers.Add("X-Claim-Id", claimId.ToString());
        rejectReq.Content = JsonContent.Create(new
        {
            notes = "Commercial document needs update",
            rejectionReasons = new[]
            {
                new
                {
                    targetType = 0,
                    targetIdentifier = (string?)null,
                    reasonCode = "MISSING_INFO",
                    description = "Commercial document needs update",
                    requiresReplacement = false
                }
            }
        });
        var rejectResp = await reviewerClient.SendAsync(rejectReq);
        Assert.Equal(HttpStatusCode.OK, rejectResp.StatusCode);
    }

    private static string GenerateUniquePhone() =>
        "+96777" + Random.Shared.Next(1000000, 9999999);

    private static byte[] ValidPngBytes()
    {
        var bytes = new byte[1024];
        bytes[0] = 0x89; bytes[1] = 0x50; bytes[2] = 0x4E; bytes[3] = 0x47;
        return bytes;
    }

    private static byte[] ValidPdfBytes() =>
        Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
}
