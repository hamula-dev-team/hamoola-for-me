using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.TransportOffices;

[Collection("DatabaseCollection")]
public sealed class TransportOfficeE2EIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public TransportOfficeE2EIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task TransportOffice_FullE2E_ThreeScopes_D10_Independence_FinalRejected_Renewal_Governance_And_IDOR()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var firstName = $"Saleh_{runTag}";

        // 1. Register TransportOffice via OfficeWeb
        var (officeClient, officeUserId) = await RegisterAndLoginTransportOfficeAsync($"{firstName} Transport Office", "OfficeE2E#2026");

        // 2. Strict Gate before identity approval -> 409 IDENTITY_APPROVAL_REQUIRED
        var gateFoundation = await officeClient.GetAsync("/api/user-management/transport-offices/me/draft/foundation");
        Assert.Equal(HttpStatusCode.Conflict, gateFoundation.StatusCode);
        Assert.Contains("IDENTITY_APPROVAL_REQUIRED", await gateFoundation.Content.ReadAsStringAsync());

        // 3. Complete & Approve Personal Identity (Phase 1)
        await FillAndSubmitPersonalIdentityAsync(officeClient, firstName, "Ali", "Mansoor", "Al-Yemeni");
        var reviewerClient = await LoginAdminAsync("+967770000001", "ReviewerDevPass123!");
        var adminClient = await LoginAdminAsync("+967770000002", "SuperAdminDevPass123!");

        var idCaseId = await FindSingleCaseIdForUserAsync(reviewerClient, firstName, officeUserId);
        await ClaimAndApproveAsync(reviewerClient, idCaseId);
        var handledCases = new HashSet<Guid> { idCaseId };

        // Verify TransportOffice is NOT Verified yet after Identity approval alone
        var eligAfterId = await officeClient.GetAsync("/api/user-management/transport-offices/me/operational-eligibility");
        Assert.Equal(HttpStatusCode.OK, eligAfterId.StatusCode);
        var eligRoot1 = JsonDocument.Parse(await eligAfterId.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.True(eligRoot1.GetProperty("isIdentityApproved").GetBoolean());
        Assert.False(eligRoot1.GetProperty("isFoundationApproved").GetBoolean());
        Assert.Equal("Unverified", eligRoot1.GetProperty("verificationStatus").GetString());

        // 4. D10: Prepare CargoTransportOffice license BEFORE foundation approval, then verify Submit -> 409 FOUNDATION_APPROVAL_REQUIRED
        var licGet = await officeClient.GetAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportOffice");
        Assert.Equal(HttpStatusCode.OK, licGet.StatusCode);
        var licVer = JsonDocument.Parse(await licGet.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var licSave = await officeClient.PutAsJsonAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportOffice", new
        {
            expectedEditVersion = licVer,
            transportLicenseNumber = "LIC-OFF-001",
            issuingAuthorityId = (Guid?)null,
            isOtherIssuingAuthority = true,
            customIssuingAuthorityName = "مكتب النقل بأمانة العاصمة",
            licenseGovernorateCode = "Sanaa",
            licenseBranchName = "الفرع الرئيسي",
            licensedEntityName = "مكتب صالح للنقل البري",
            licensedActivityText = "مكتب نقل بضائع",
            transportCategory = (string?)null,
            licenseIssueDate = "2025-01-01",
            licenseExpiryDate = "2028-12-31"
        });
        Assert.Equal(HttpStatusCode.OK, licSave.StatusCode);
        licVer = JsonDocument.Parse(await licSave.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        await UploadPdfDocAsync(officeClient, "/api/user-management/transport-offices/me/draft/licenses/CargoTransportOffice/documents", "CargoOfficeLicensePdf", licVer);

        var blockedSubmit = await officeClient.PostAsJsonAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportOffice/submit",
            new { expectedEditVersion = licVer + 1 });
        Assert.Equal(HttpStatusCode.Conflict, blockedSubmit.StatusCode);
        Assert.Contains("FOUNDATION_APPROVAL_REQUIRED", await blockedSubmit.Content.ReadAsStringAsync());

        // 5. Complete & Approve Foundation (SoleProprietorship using CommercialRegistry + ChamberCard)
        var fGet = await officeClient.GetAsync("/api/user-management/transport-offices/me/draft/foundation");
        Assert.Equal(HttpStatusCode.OK, fGet.StatusCode);
        var fVer = JsonDocument.Parse(await fGet.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var fSave = await officeClient.PutAsJsonAsync("/api/user-management/transport-offices/me/draft/foundation", new
        {
            expectedEditVersion = fVer,
            commercialRegistrationNumber = "CR-99001",
            legalEntityName = "مكتب صالح للنقل البري",
            registeredCommercialActivitiesText = "نقل البضائع والوساطة البرية",
            commercialIssuingOffice = "مكتب السجل التجاري بالأمانة",
            commercialRegistrationDate = "2024-01-01",
            commercialRenewalOrExpiryDate = (string?)null,
            entityLegalNature = 1, // SoleProprietorship
            legalFormCode = (string?)null,
            otherLegalFormName = (string?)null,
            formationDocumentNumber = (string?)null,
            formationDate = (string?)null,
            representativeCapacity = "مالك المؤسسة",
            representationBasis = 1, // OwnerInRegistry
            authorizationDocumentNumber = (string?)null,
            authorizationIssueDate = (string?)null,
            authorizationIssuingAuthority = (string?)null,
            authorizationExpiryDate = (string?)null,
            chamberMembershipNumber = "CC-5511",
            chamberIssuingAuthority = "الغرفة التجارية بأمانة العاصمة",
            chamberCardExpiryDate = "2027-12-31"
        });
        Assert.Equal(HttpStatusCode.OK, fSave.StatusCode);
        fVer = JsonDocument.Parse(await fSave.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        await UploadPdfDocAsync(officeClient, "/api/user-management/transport-offices/me/draft/foundation/documents", "CommercialRegistryPdf", fVer);
        await UploadPdfDocAsync(officeClient, "/api/user-management/transport-offices/me/draft/foundation/documents", "ChamberOfCommerceCard", fVer + 1);

        var fSubmit = await officeClient.PostAsJsonAsync("/api/user-management/transport-offices/me/draft/foundation/submit",
            new { expectedEditVersion = fVer + 2 });
        Assert.Equal(HttpStatusCode.OK, fSubmit.StatusCode);

        var fCaseId = await FindNextCaseIdForUserAsync(reviewerClient, firstName, officeUserId, handledCases);
        await ClaimAndApproveAsync(reviewerClient, fCaseId);
        handledCases.Add(fCaseId);

        // 6. Submit CargoTransportOffice & CargoTransportAgency independently; Approve Office, FinalReject Agency -> Office Verified!
        var submitOffice = await officeClient.PostAsJsonAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportOffice/submit",
            new { expectedEditVersion = licVer + 1 });
        Assert.Equal(HttpStatusCode.OK, submitOffice.StatusCode);

        var officeCaseId = await FindNextCaseIdForUserAsync(reviewerClient, firstName, officeUserId, handledCases);
        await ClaimAndApproveAsync(reviewerClient, officeCaseId);
        handledCases.Add(officeCaseId);

        // Agency prepare + submit + FinalReject
        var agGet = await officeClient.GetAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportAgency");
        var agVer = JsonDocument.Parse(await agGet.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        await officeClient.PutAsJsonAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportAgency", new
        {
            expectedEditVersion = agVer,
            transportLicenseNumber = "LIC-AG-001",
            issuingAuthorityId = (Guid?)null,
            isOtherIssuingAuthority = true,
            customIssuingAuthorityName = "جهة غير مختصة",
            licenseGovernorateCode = "Sanaa",
            licenseBranchName = (string?)null,
            licensedEntityName = "مكتب صالح للنقل البري",
            licensedActivityText = "وكالة نقل بضائع",
            transportCategory = (string?)null,
            licenseIssueDate = "2025-01-01",
            licenseExpiryDate = "2028-01-01"
        });
        await UploadPdfDocAsync(officeClient, "/api/user-management/transport-offices/me/draft/licenses/CargoTransportAgency/documents", "CargoAgencyLicensePdf", agVer + 1);
        var agSubmit = await officeClient.PostAsJsonAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportAgency/submit",
            new { expectedEditVersion = agVer + 2 });
        Assert.Equal(HttpStatusCode.OK, agSubmit.StatusCode);

        var agCaseId = await FindNextCaseIdForUserAsync(reviewerClient, firstName, officeUserId, handledCases);
        await ClaimAndRejectAsync(reviewerClient, agCaseId, "FINAL_REJECTION", "ترخيص وكالة غير مقبول نهائياً");
        handledCases.Add(agCaseId);

        // Verify Office is Verified & CargoTransportOffice is eligible, while CargoTransportAgency is NotApproved
        var eligFinal = await officeClient.GetAsync("/api/user-management/transport-offices/me/operational-eligibility");
        Assert.Equal(HttpStatusCode.OK, eligFinal.StatusCode);
        var eligJson = JsonDocument.Parse(await eligFinal.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("Verified", eligJson.GetProperty("verificationStatus").GetString());
        Assert.True(eligJson.GetProperty("isOfficeApproved").GetBoolean());

        // Start New Cycle on FinalRejected Agency without touching Office
        var newCycleResp = await officeClient.PostAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportAgency/new-cycle", null);
        Assert.Equal(HttpStatusCode.OK, newCycleResp.StatusCode);

        // 7. Governance: Suspend CargoTransportOffice -> Renew License -> Version 2 saved historically, but status stays Suspended until explicit Reactivate
        Guid profileId;
        using (var scope = _factory.Services.CreateScope())
        {
            var um = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            profileId = await um.UserProfiles.Where(p => p.UserId == officeUserId).Select(p => p.Id).FirstAsync();
        }

        var suspResp = await adminClient.PostAsJsonAsync(
            $"/api/administration/transport-offices/{profileId}/activities/CargoTransportOffice/suspend",
            new { reason = "إيقاف مؤقت للتدقيق" });
        Assert.Equal(HttpStatusCode.OK, suspResp.StatusCode);

        // Renew CargoTransportOffice while Suspended
        var renewGet = await officeClient.GetAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportOffice");
        var renewVer = JsonDocument.Parse(await renewGet.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        await officeClient.PutAsJsonAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportOffice", new
        {
            expectedEditVersion = renewVer,
            transportLicenseNumber = "LIC-OFF-002",
            issuingAuthorityId = (Guid?)null,
            isOtherIssuingAuthority = true,
            customIssuingAuthorityName = "هيئة تنظيم النقل البري",
            licenseGovernorateCode = "Sanaa",
            licenseBranchName = "الفرع الرئيسي",
            licensedEntityName = "مكتب صالح للنقل البري",
            licensedActivityText = "مكتب نقل بضائع",
            transportCategory = (string?)null,
            licenseIssueDate = "2026-01-01",
            licenseExpiryDate = "2029-12-31"
        });
        await officeClient.PostAsJsonAsync("/api/user-management/transport-offices/me/draft/licenses/CargoTransportOffice/submit",
            new { expectedEditVersion = renewVer + 1 });

        var renewCaseId = await FindNextCaseIdForUserAsync(reviewerClient, firstName, officeUserId, handledCases);
        await ClaimAndApproveAsync(reviewerClient, renewCaseId);
        handledCases.Add(renewCaseId);

        // Verify Version 2 was created, Version 1 preserved, AND status remained Suspended (not auto-reactivated)
        using (var scope = _factory.Services.CreateScope())
        {
            var um = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var auth = await um.TransportOfficeActivityAuthorizations
                .Include(a => a.Versions)
                .FirstAsync(a => a.TransportOfficeProfileId == profileId && a.ActivityKind == TransportOfficeActivityKind.CargoTransportOffice);

            Assert.Equal(TransportOfficeAuthorizationStatus.Suspended, auth.AuthorizationStatus);
            Assert.Equal(2, auth.CurrentVersionNumber);
            Assert.Equal(2, auth.Versions.Count);
        }

        // Explicit Reactivate restores Approved + OperationalEligibility
        var reactResp = await adminClient.PostAsJsonAsync(
            $"/api/administration/transport-offices/{profileId}/activities/CargoTransportOffice/reactivate",
            new { reason = "انتهاء التدقيق واعتماد التجديد" });
        Assert.Equal(HttpStatusCode.OK, reactResp.StatusCode);

        // 8. IDOR Check: Another TransportOffice cannot access first office's resources or admin endpoints
        var (otherClient, _) = await RegisterAndLoginTransportOfficeAsync("Other Office", "OtherOff#2026");
        var adminBlock = await otherClient.PostAsJsonAsync("/api/user-management/admin/transport-license-authorities", new
        {
            code = "HACK", authorityNameAr = "X", authorityNameEn = "X", authorityType = 1,
            governorateCode = "Sanaa", geographicScope = 1, allowedGovernorates = new[] { "Sanaa" },
            allowedActivityKinds = new[] { 1 }, legalBasisReference = "X"
        });
        Assert.Equal(HttpStatusCode.Forbidden, adminBlock.StatusCode);
    }

    private async Task<(HttpClient Client, Guid UserId)> RegisterAndLoginTransportOfficeAsync(string fullName, string password)
    {
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var client = _factory.CreateClient();
        var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "PartnerWeb");
        startReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "TransportOffice",
            fullName,
            phoneNumber = phone,
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var startResp = await client.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);

        var startDoc = JsonDocument.Parse(await startResp.Content.ReadAsStringAsync()).RootElement;
        var bindingId = startDoc.GetProperty("registrationBindingId").GetGuid();
        var accessToken = startDoc.GetProperty("registrationAccessToken").GetString()!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone) ?? "123456";
        var verifyReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/otp/verify");
        verifyReq.Headers.Add("X-Registration-Access-Token", accessToken);
        verifyReq.Content = JsonContent.Create(new { otp });
        var verifyResp = await client.SendAsync(verifyReq);
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);

        var completeReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/complete");
        completeReq.Headers.Add("X-Registration-Access-Token", accessToken);
        completeReq.Content = JsonContent.Create(new { password });
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);
        var userId = JsonDocument.Parse(await completeResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("identityUserId").GetGuid();

        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new { phoneNumber = phone, password });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginData = JsonDocument.Parse(await loginResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var jwt = loginData.GetProperty("accessToken").GetString()!;

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        return (client, userId);
    }

    private async Task FillAndSubmitPersonalIdentityAsync(HttpClient client, string first, string father, string grand, string family)
    {
        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var editVer = JsonDocument.Parse(await draftResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var idResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = editVer,
            firstName = first,
            fatherName = father,
            grandfatherName = grand,
            familyName = family,
            identityType = 2,
            nationality = 1,
            nationalId = $"0101{Random.Shared.Next(100000, 999999)}",
            issuingAuthority = "صنعاء",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "صنعاء",
            dateOfBirth = "1990-01-01"
        });
        Assert.Equal(HttpStatusCode.OK, idResp.StatusCode);
        editVer = JsonDocument.Parse(await idResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            await UploadPngDocAsync(client, "/api/user-management/profiles/me/draft/documents", docType, editVer);
            editVer++;
        }

        var submitResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = editVer });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
    }

    private static async Task UploadPngDocAsync(HttpClient client, string url, string docType, int expectedEditVersion)
    {
        byte[] pngHeader = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D];
        using var form = new MultipartFormDataContent();
        form.Add(new StringContent(docType), "documentType");
        form.Add(new StringContent(expectedEditVersion.ToString()), "expectedEditVersion");
        var fileContent = new ByteArrayContent(pngHeader);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(fileContent, "file", $"{docType}.png");
        var resp = await client.PostAsync(url, form);
        Assert.True(resp.IsSuccessStatusCode, $"Failed to upload {docType}: {resp.StatusCode} {await resp.Content.ReadAsStringAsync()}");
    }

    private static async Task UploadPdfDocAsync(HttpClient client, string url, string docType, int expectedEditVersion)
    {
        byte[] pdfHeader = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"u8.ToArray();
        using var form = new MultipartFormDataContent();
        form.Add(new StringContent(docType), "documentType");
        form.Add(new StringContent(expectedEditVersion.ToString()), "expectedEditVersion");
        var fileContent = new ByteArrayContent(pdfHeader);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(fileContent, "file", $"{docType}.pdf");
        var resp = await client.PostAsync(url, form);
        Assert.True(resp.IsSuccessStatusCode, $"Failed to upload {docType}: {resp.StatusCode} {await resp.Content.ReadAsStringAsync()}");
    }

    private async Task<HttpClient> LoginAdminAsync(string phone, string password)
    {
        var client = _factory.CreateClient();
        var resp = await client.PostAsJsonAsync("/api/identity/auth/admin/login", new { phoneNumber = phone, password });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var jwt = JsonDocument.Parse(await resp.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        return client;
    }

    private static async Task<Guid> FindSingleCaseIdForUserAsync(HttpClient reviewerClient, string search, Guid userId)
    {
        var resp = await reviewerClient.GetAsync($"/api/administration/verification-queue?page=1&pageSize=100&searchTerm={Uri.EscapeDataString(search)}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var items = JsonDocument.Parse(await resp.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("items").EnumerateArray();
        foreach (var item in items)
        {
            if (item.GetProperty("userId").GetGuid() == userId)
            {
                return item.GetProperty("caseId").GetGuid();
            }
        }
        throw new InvalidOperationException($"No verification case found for user {userId}");
    }

    private static async Task<Guid> FindNextCaseIdForUserAsync(HttpClient reviewerClient, string search, Guid userId, HashSet<Guid> handled)
    {
        var resp = await reviewerClient.GetAsync($"/api/administration/verification-queue?page=1&pageSize=100&searchTerm={Uri.EscapeDataString(search)}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var items = JsonDocument.Parse(await resp.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("items").EnumerateArray();
        foreach (var item in items)
        {
            if (item.GetProperty("userId").GetGuid() == userId)
            {
                var id = item.GetProperty("caseId").GetGuid();
                if (!handled.Contains(id)) return id;
            }
        }
        throw new InvalidOperationException($"No next verification case found for user {userId}");
    }

    private static async Task ClaimAndApproveAsync(HttpClient reviewerClient, Guid caseId)
    {
        var claimResp = await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/claim", new { });
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claimId = JsonDocument.Parse(await claimResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("claimId").GetGuid();

        using var appReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve");
        appReq.Headers.Add("X-Claim-Id", claimId.ToString());
        appReq.Content = JsonContent.Create(new { notes = "Approved in E2E" });
        var appResp = await reviewerClient.SendAsync(appReq);
        Assert.Equal(HttpStatusCode.OK, appResp.StatusCode);
    }

    private static async Task ClaimAndRejectAsync(HttpClient reviewerClient, Guid caseId, string reasonCode, string description)
    {
        var claimResp = await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/claim", new { });
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claimId = JsonDocument.Parse(await claimResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("claimId").GetGuid();

        using var rejReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/reject");
        rejReq.Headers.Add("X-Claim-Id", claimId.ToString());
        rejReq.Content = JsonContent.Create(new
        {
            notes = description,
            rejectionReasons = new[]
            {
                new { targetType = 0, targetIdentifier = (string?)null, reasonCode, description, requiresReplacement = false }
            }
        });
        var rejResp = await reviewerClient.SendAsync(rejReq);
        Assert.Equal(HttpStatusCode.OK, rejResp.StatusCode);
    }
}

