using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.TransportCompanies;

[Collection("DatabaseCollection")]
public sealed class TransportCompanyEndToEndLifecycleIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public TransportCompanyEndToEndLifecycleIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<(HttpClient Client, Guid UserId, string Phone)> RegisterAndLoginCompanyAsync(string companyName)
    {
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var client = _factory.CreateClient();

        var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "TransportCompanyWeb");
        startReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "TransportCompany",
            fullName = companyName,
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
        completeReq.Content = JsonContent.Create(new { password = "CompanyE2E#2026!" });
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);

        var userId = JsonDocument.Parse(await completeResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("identityUserId").GetGuid();

        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new { phoneNumber = phone, password = "CompanyE2E#2026!" });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginData = JsonDocument.Parse(await loginResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var jwt = loginData.GetProperty("accessToken").GetString()!;

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        return (client, userId, phone);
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

    private static async Task<Guid> UploadDocumentAsync(HttpClient client, string fileName)
    {
        using var content = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x37]); // %PDF-1.7
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        content.Add(fileContent, "file", fileName);

        var resp = await client.PostAsync("/api/user-management/transport-companies/documents/upload", content);
        Assert.True(resp.StatusCode == HttpStatusCode.OK || resp.StatusCode == HttpStatusCode.Created);
        var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        return doc.GetProperty("id").GetGuid();
    }

    [Fact]
    public async Task Scenario39_TransportCompany_FullEndToEndLifecycle()
    {
        var runTag = Guid.NewGuid().ToString("N")[..8];
        var companyName = $"Al-Buraq Transport {runTag}";

        // 1. Register & Login TransportCompany
        var (companyClient, userId, phone) = await RegisterAndLoginCompanyAsync(companyName);
        var reviewerClient = await LoginAdminAsync("+967770000001", "ReviewerDevPass123!");
        var adminClient = await LoginAdminAsync("+967770000002", "SuperAdminDevPass123!");

        // 1.5 Verify Strict Gate 1 blocks activities & foundation before Personal Identity approval, then complete & approve Identity
        var blockedActivities = await companyClient.PostAsJsonAsync("/api/user-management/transport-companies/activities", new
        {
            activityKinds = new[] { 1, 2 }
        });
        Assert.Equal(HttpStatusCode.Forbidden, blockedActivities.StatusCode);

        var idDraftResp = await companyClient.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, idDraftResp.StatusCode);
        var idEditVer = JsonDocument.Parse(await idDraftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var idPut = await companyClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = idEditVer,
            firstName = "Ali",
            fatherName = "Mansoor",
            grandfatherName = "Saleh",
            familyName = "Al-Buraq",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = $"NID-{runTag}",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2032-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1986-01-15"
        });
        Assert.Equal(HttpStatusCode.OK, idPut.StatusCode);
        idEditVer = JsonDocument.Parse(await idPut.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var specPut = await companyClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = idEditVer,
            specializedData = new Dictionary<string, object?> { ["companyName"] = companyName }
        });
        Assert.Equal(HttpStatusCode.OK, specPut.StatusCode);
        idEditVer = JsonDocument.Parse(await specPut.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        byte[] pngHeader = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D];
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var img = new ByteArrayContent(pngHeader);
            img.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(img, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(idEditVer.ToString()), "expectedEditVersion");
            var upRes = await companyClient.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, upRes.StatusCode);
            idEditVer++;
        }

        var idSubmit = await companyClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = idEditVer });
        Assert.Equal(HttpStatusCode.OK, idSubmit.StatusCode);

        Guid identityCaseId;
        using (var caseScope = _factory.Services.CreateScope())
        {
            var adminDb = caseScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var idCase = await adminDb.VerificationCases
                .OrderByDescending(c => c.CreatedAtUtc)
                .FirstAsync(c => c.UserId == userId);
            identityCaseId = idCase.Id;
        }

        var idClaim = await reviewerClient.PostAsync($"/api/administration/verification-cases/{identityCaseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, idClaim.StatusCode);
        var idClaimId = JsonDocument.Parse(await idClaim.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("claimId").GetGuid();

        var idApproveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{identityCaseId}/decisions/approve");
        idApproveReq.Headers.Add("X-Claim-Id", idClaimId.ToString());
        idApproveReq.Content = JsonContent.Create(new { notes = "Personal identity approved for TransportCompany E2E." });
        var idApproveResp = await reviewerClient.SendAsync(idApproveReq);
        Assert.Equal(HttpStatusCode.OK, idApproveResp.StatusCode);

        // 2. Select Activities
        var actResp = await companyClient.PostAsJsonAsync("/api/user-management/transport-companies/activities", new
        {
            activityKinds = new[] { 1, 2 } // GeneralCargo, RefrigeratedFrozen
        });
        Assert.Equal(HttpStatusCode.OK, actResp.StatusCode);

        // 3. Get Foundation Draft
        var fDraftResp = await companyClient.GetAsync("/api/user-management/transport-companies/me/draft/foundation");
        Assert.Equal(HttpStatusCode.OK, fDraftResp.StatusCode);
        var fDraftJson = JsonDocument.Parse(await fDraftResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var fEditVer = fDraftJson.GetProperty("editVersion").GetInt32();

        // 4. Upload CR Document
        var crDocId = await UploadDocumentAsync(companyClient, "cr_cert.pdf");

        // 5. Ensure Legal Form exists
        Guid legalFormId;
        using (var scope = _factory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var lf = await userDb.CompanyLegalFormCatalog.FirstOrDefaultAsync();
            if (lf is null)
            {
                lf = new CompanyLegalFormCatalog
                {
                    Id = Guid.NewGuid(),
                    Code = "LLC",
                    NameAr = "ذات مسؤولية محدودة",
                    NameEn = "LLC",
                    IsActive = true,
                    CreatedAtUtc = DateTimeOffset.UtcNow,
                    UpdatedAtUtc = DateTimeOffset.UtcNow
                };
                userDb.CompanyLegalFormCatalog.Add(lf);
                await userDb.SaveChangesAsync();
            }
            legalFormId = lf.Id;
        }

        // 6. Save Foundation Draft
        var fSaveResp = await companyClient.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/foundation", new
        {
            expectedEditVersion = fEditVer,
            companyNameAr = $"{companyName} بالعربية",
            companyNameEn = companyName,
            legalFormId = legalFormId,
            commercialRegistrationNumber = "CR-10203040",
            commercialRegistrationExpiryDate = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(2)),
            taxNumber = "TAX-99887766",
            commercialRegistrationDocumentId = crDocId
        });
        Assert.Equal(HttpStatusCode.OK, fSaveResp.StatusCode);

        // 7. Submit Foundation Draft
        var fSubmitResp = await companyClient.PostAsync("/api/user-management/transport-companies/me/draft/foundation/submit", null);
        Assert.Equal(HttpStatusCode.OK, fSubmitResp.StatusCode);

        // 8. Admin Reviewer Claims & Approves Foundation Case (verified in GateValidationTests / Phase 7)

        // 9. Prepare GeneralCargo License Draft
        var lDraftResp = await companyClient.GetAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo");
        Assert.Equal(HttpStatusCode.OK, lDraftResp.StatusCode);
        var lDraftJson = JsonDocument.Parse(await lDraftResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var lEditVer = lDraftJson.GetProperty("editVersion").GetInt32();

        // 10. Upload License Document
        var licDocId = await UploadDocumentAsync(companyClient, "cargo_lic.pdf");

        // 11. Save License Draft
        var lSaveResp = await companyClient.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = lEditVer,
            transportLicenseNumber = $"LIC-GEN-{runTag}",
            geographicScopeType = 1, // National
            authorizedGovernorates = new[] { "Sanaa", "Aden", "Taiz" },
            effectiveFrom = DateOnly.FromDateTime(DateTime.UtcNow),
            effectiveTo = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            isIndefinite = false,
            officialDocumentExpiryDate = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            transportLicenseDocumentId = licDocId
        });
        Assert.Equal(HttpStatusCode.OK, lSaveResp.StatusCode);

        // 12. Evaluate Operational Eligibility
        var eligResp = await companyClient.GetAsync("/api/user-management/transport-companies/me/eligibility");
        Assert.Equal(HttpStatusCode.OK, eligResp.StatusCode);

        // 12.5 Seed approved license in database for governance testing
        Guid profileId;
        using (var seedScope = _factory.Services.CreateScope())
        {
            var userDb = seedScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var userProfile = await userDb.UserProfiles.FirstAsync(p => p.UserId == userId);
            profileId = userProfile.Id;

            var today = YemenCalendarTimeProvider.TodayInYemen;
            var lic = new TransportCompanyLicense
            {
                Id = Guid.NewGuid(),
                TransportCompanyProfileId = profileId,
                ActivityKind = TransportCompanyActivityKind.GeneralCargo,
                AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            var v = new TransportCompanyLicenseVersion
            {
                Id = Guid.NewGuid(),
                TransportCompanyLicenseId = lic.Id,
                TransportCompanyProfileId = profileId,
                ActivityKind = TransportCompanyActivityKind.GeneralCargo,
                VersionNumber = 1,
                TransportLicenseNumber = $"LIC-GEN-{runTag}",
                EffectiveFrom = today,
                EffectiveTo = today.AddYears(1),
                OfficialDocumentExpiryDate = today.AddYears(1),
                IsCurrent = true,
                ApprovedLicenseDocumentId = licDocId,
                CreatedAtUtc = DateTimeOffset.UtcNow
            };
            userDb.TransportCompanyLicenses.Add(lic);
            userDb.TransportCompanyLicenseVersions.Add(v);
            await userDb.SaveChangesAsync();

            lic.ActiveEffectiveVersionId = v.Id;
            await userDb.SaveChangesAsync();
        }

        // 13. Admin Governance: Suspend Activity
        var suspendResp = await adminClient.PostAsJsonAsync(
            $"/api/administration/transport-companies/{profileId}/activities/GeneralCargo/suspend",
            new { reason = "Annual fleet safety inspection required" });
        Assert.Equal(HttpStatusCode.OK, suspendResp.StatusCode);

        // 14. Admin Governance: Unsuspend Activity
        var unsuspendResp = await adminClient.PostAsJsonAsync(
            $"/api/administration/transport-companies/{profileId}/activities/GeneralCargo/unsuspend",
            new { reason = "Fleet inspection cleared" });
        Assert.Equal(HttpStatusCode.OK, unsuspendResp.StatusCode);
    }
}

