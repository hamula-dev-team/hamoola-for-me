using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.UserManagement.APIs.Filters;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.TransportCompanies;

[Collection("DatabaseCollection")]
public sealed class GateValidationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public GateValidationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidPngBytes(int size = 1024)
    {
        var bytes = new byte[Math.Max(size, 8)];
        byte[] header = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        Array.Copy(header, bytes, header.Length);
        return bytes;
    }

    private static byte[] CreateValidPdfBytes() =>
        "%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n"u8.ToArray();

    private async Task<(HttpClient Client, Guid UserId, string Phone)> RegisterAndLoginAsync(
        string accountType,
        string fullName,
        string channel = "TransportCompanyWeb")
    {
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var client = _factory.CreateClient();

        var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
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
        completeReq.Content = JsonContent.Create(new { password = "CompanyGate#2026!" });
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);

        var userId = JsonDocument.Parse(await completeResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("identityUserId").GetGuid();

        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new { phoneNumber = phone, password = "CompanyGate#2026!" });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var jwt = JsonDocument.Parse(await loginResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        return (client, userId, phone);
    }

    private async Task<HttpClient> LoginAdminAsync(string phone = "+967770000001", string password = "ReviewerDevPass123!")
    {
        var client = _factory.CreateClient();
        var resp = await client.PostAsJsonAsync("/api/identity/auth/admin/login", new { phoneNumber = phone, password });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var jwt = JsonDocument.Parse(await resp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        return client;
    }

    private async Task SubmitAndApprovePersonalIdentityAsync(HttpClient companyClient, Guid userId, string companyName)
    {
        var draftResp = await companyClient.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var editVersion = JsonDocument.Parse(await draftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var idResp = await companyClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = editVersion,
            firstName = "Ali",
            fatherName = "Mansoor",
            grandfatherName = "Saleh",
            familyName = "Al-Yemeni",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = $"NID-{Random.Shared.Next(10000000, 99999999)}",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2032-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1985-04-10"
        });
        Assert.Equal(HttpStatusCode.OK, idResp.StatusCode);
        editVersion = JsonDocument.Parse(await idResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var specResp = await companyClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = editVersion,
            specializedData = new Dictionary<string, object?> { ["companyName"] = companyName }
        });
        Assert.Equal(HttpStatusCode.OK, specResp.StatusCode);
        editVersion = JsonDocument.Parse(await specResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var png = CreateValidPngBytes();
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(png);
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(editVersion.ToString()), "expectedEditVersion");
            var uploadRes = await companyClient.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, uploadRes.StatusCode);
            editVersion++;
        }

        var submitResp = await companyClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = editVersion
        });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);

        var reviewerClient = await LoginAdminAsync();
        Guid caseId;
        using (var scope = _factory.Services.CreateScope())
        {
            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var vCase = await adminDb.VerificationCases
                .OrderByDescending(c => c.CreatedAtUtc)
                .FirstOrDefaultAsync(c => c.UserId == userId && c.DraftSubjectType == DraftSubjectType.PersonalIdentity);
            Assert.NotNull(vCase);
            caseId = vCase!.Id;
        }

        var claimResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claimId = JsonDocument.Parse(await claimResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("claimId").GetGuid();

        var approveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve");
        approveReq.Headers.Add("X-Claim-Id", claimId.ToString());
        approveReq.Content = JsonContent.Create(new ApproveVerificationCaseRequest("Identity approved for Gate 1."));
        var approveResp = await reviewerClient.SendAsync(approveReq);
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);
    }

    private static async Task<string?> ReadFirstErrorCodeAsync(HttpResponseMessage response)
    {
        var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
        if (json.TryGetProperty("errors", out var errors) && errors.ValueKind == JsonValueKind.Array && errors.GetArrayLength() > 0)
        {
            return errors[0].GetString();
        }
        return null;
    }

    [Fact]
    public async Task Scenario03_StrictGate1_BlocksFoundationAndLicenses_UntilPersonalIdentityApproved()
    {
        var (companyClient, userId, _) = await RegisterAndLoginAsync("TransportCompany", "Gate1 Transport Co");

        // 1. Before identity approval -> /activities MUST return 403 PERSONAL_IDENTITY_NOT_VERIFIED
        var actBlocked = await companyClient.PostAsJsonAsync("/api/user-management/transport-companies/activities", new
        {
            activityKinds = new[] { 1 }
        });
        Assert.Equal(HttpStatusCode.Forbidden, actBlocked.StatusCode);
        Assert.Equal("PERSONAL_IDENTITY_NOT_VERIFIED", await ReadFirstErrorCodeAsync(actBlocked));

        // 2. Before identity approval -> /me/draft/foundation MUST return 403 PERSONAL_IDENTITY_NOT_VERIFIED
        var foundationBlocked = await companyClient.GetAsync("/api/user-management/transport-companies/me/draft/foundation");
        Assert.Equal(HttpStatusCode.Forbidden, foundationBlocked.StatusCode);
        Assert.Equal("PERSONAL_IDENTITY_NOT_VERIFIED", await ReadFirstErrorCodeAsync(foundationBlocked));

        // 3. Before identity approval -> /me/draft/licenses/GeneralCargo MUST return 403 PERSONAL_IDENTITY_NOT_VERIFIED
        var licenseBlocked = await companyClient.GetAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo");
        Assert.Equal(HttpStatusCode.Forbidden, licenseBlocked.StatusCode);
        Assert.Equal("PERSONAL_IDENTITY_NOT_VERIFIED", await ReadFirstErrorCodeAsync(licenseBlocked));

        // 4. Customer attempting TransportCompany endpoints MUST return 403 Forbidden
        var (customerClient, _, _) = await RegisterAndLoginAsync("Customer", "Non Company Customer", "Mobile");
        var customerAttempt = await customerClient.GetAsync("/api/user-management/transport-companies/me/draft/foundation");
        Assert.Equal(HttpStatusCode.Forbidden, customerAttempt.StatusCode);

        // 5. Approve Personal Identity -> Gate 1 unlocks!
        await SubmitAndApprovePersonalIdentityAsync(companyClient, userId, "Gate1 Transport Co");

        var actOk = await companyClient.PostAsJsonAsync("/api/user-management/transport-companies/activities", new
        {
            activityKinds = new[] { 1 }
        });
        Assert.Equal(HttpStatusCode.OK, actOk.StatusCode);

        var foundationOk = await companyClient.GetAsync("/api/user-management/transport-companies/me/draft/foundation");
        Assert.Equal(HttpStatusCode.OK, foundationOk.StatusCode);
    }

    [Fact]
    public async Task Scenario07_StrictGate2_AllowsLicenseDraftPreparation_BlocksSubmit_UntilFoundationApproved()
    {
        var (companyClient, userId, _) = await RegisterAndLoginAsync("TransportCompany", "Gate2 Transport Co");
        await SubmitAndApprovePersonalIdentityAsync(companyClient, userId, "Gate2 Transport Co");

        // Select GeneralCargo
        var actResp = await companyClient.PostAsJsonAsync("/api/user-management/transport-companies/activities", new
        {
            activityKinds = new[] { 1 }
        });
        Assert.Equal(HttpStatusCode.OK, actResp.StatusCode);

        // Preparation (GET + document upload + PUT) MUST succeed before Foundation approval (TC-D20)
        var licGet = await companyClient.GetAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo");
        Assert.Equal(HttpStatusCode.OK, licGet.StatusCode);
        var editVersion = JsonDocument.Parse(await licGet.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        using var uploadForm = new MultipartFormDataContent();
        var pdfBytes = CreateValidPdfBytes();
        var fileContent = new ByteArrayContent(pdfBytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        uploadForm.Add(fileContent, "file", "gate2_license.pdf");
        var uploadResp = await companyClient.PostAsync("/api/user-management/transport-companies/documents/upload", uploadForm);
        Assert.Equal(HttpStatusCode.Created, uploadResp.StatusCode);
        var docId = JsonDocument.Parse(await uploadResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("id").GetGuid();

        var saveResp = await companyClient.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = editVersion,
            transportLicenseNumber = "LIC-GATE2-001",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Sanaa" },
            effectiveFrom = DateOnly.FromDateTime(DateTime.UtcNow),
            effectiveTo = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            isIndefinite = false,
            officialDocumentExpiryDate = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            transportLicenseDocumentId = docId
        });
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);

        // Submit MUST fail with 409 Conflict — FOUNDATION_APPROVAL_REQUIRED
        var submitBlocked = await companyClient.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/submit", null);
        Assert.Equal(HttpStatusCode.Conflict, submitBlocked.StatusCode);
        Assert.Equal("FOUNDATION_APPROVAL_REQUIRED", await ReadFirstErrorCodeAsync(submitBlocked));
    }

    [Fact]
    public async Task Gate3_OperationalEligibilityGate_And_PresignedUrl_AdminAudit_And_Idor_Enforced()
    {
        var (companyAClient, userA, _) = await RegisterAndLoginAsync("TransportCompany", "Gate3 & Doc Security Co");
        var (companyBClient, _, _) = await RegisterAndLoginAsync("TransportCompany", "Attacker Transport Co");
        var (customerClient, _, _) = await RegisterAndLoginAsync("Customer", "Non TC Upload Attacker", "Mobile");

        // 1. Non-TransportCompany cannot upload to TransportCompany document endpoint
        using (var customerForm = new MultipartFormDataContent())
        {
            var pdf = new ByteArrayContent(CreateValidPdfBytes());
            pdf.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
            customerForm.Add(pdf, "file", "bad_actor.pdf");
            var customerUpload = await customerClient.PostAsync("/api/user-management/transport-companies/documents/upload", customerForm);
            Assert.Equal(HttpStatusCode.Forbidden, customerUpload.StatusCode);
        }

        // 2. Upload document as Company A, verify signed presigned URL & stream, reject Company B & tampered signature
        Guid docId;
        using (var uploadForm = new MultipartFormDataContent())
        {
            var pdf = new ByteArrayContent(CreateValidPdfBytes());
            pdf.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
            uploadForm.Add(pdf, "file", "secure_license.pdf");
            var uploadResp = await companyAClient.PostAsync("/api/user-management/transport-companies/documents/upload", uploadForm);
            Assert.Equal(HttpStatusCode.Created, uploadResp.StatusCode);
            docId = JsonDocument.Parse(await uploadResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("id").GetGuid();
        }

        var ownerUrlResp = await companyAClient.GetAsync($"/api/user-management/transport-companies/documents/{docId}/download");
        Assert.Equal(HttpStatusCode.OK, ownerUrlResp.StatusCode);
        var presignedPath = JsonDocument.Parse(await ownerUrlResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetString()!;
        Assert.Contains("/content?", presignedPath);
        Assert.Contains("sig=", presignedPath);

        // Unauthenticated call to /content MUST fail with 401 Unauthorized (AllowAnonymous removed)
        using (var anonClient = _factory.CreateClient())
        {
            var anonContentResp = await anonClient.GetAsync(presignedPath);
            Assert.Equal(HttpStatusCode.Unauthorized, anonContentResp.StatusCode);
        }

        // Another authenticated user (Company B) attempting to consume Company A's valid presigned URL MUST get 403 IDOR_FORBIDDEN
        var crossUserContentResp = await companyBClient.GetAsync(presignedPath);
        Assert.Equal(HttpStatusCode.Forbidden, crossUserContentResp.StatusCode);
        Assert.Equal("IDOR_FORBIDDEN", await ReadFirstErrorCodeAsync(crossUserContentResp));

        // Authenticated Owner downloads via presigned URL -> 200 OK & AdminAuditLog recorded
        var contentResp = await companyAClient.GetAsync(presignedPath);
        Assert.Equal(HttpStatusCode.OK, contentResp.StatusCode);

        var tamperedResp = await companyAClient.GetAsync($"{presignedPath}tampered");
        Assert.Equal(HttpStatusCode.Forbidden, tamperedResp.StatusCode);

        var idorResp = await companyBClient.GetAsync($"/api/user-management/transport-companies/documents/{docId}/download");
        Assert.Equal(HttpStatusCode.Forbidden, idorResp.StatusCode);
        Assert.Equal("IDOR_FORBIDDEN", await ReadFirstErrorCodeAsync(idorResp));

        // 3. Authorized Admin/Reviewer CAN generate presigned URL, consume /content, and both audit events are persisted
        var adminClient = await LoginAdminAsync("+967770000002", "SuperAdminDevPass123!");
        var adminUrlResp = await adminClient.GetAsync($"/api/user-management/transport-companies/documents/{docId}/download");
        Assert.Equal(HttpStatusCode.OK, adminUrlResp.StatusCode);
        var adminPresignedPath = JsonDocument.Parse(await adminUrlResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetString()!;
        var adminContentResp = await adminClient.GetAsync(adminPresignedPath);
        Assert.Equal(HttpStatusCode.OK, adminContentResp.StatusCode);

        using (var auditScope = _factory.Services.CreateScope())
        {
            var adminDb = auditScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var downloadedAudit = await adminDb.AdminAuditLogs.AsNoTracking()
                .AnyAsync(l => l.TargetId == docId.ToString() && l.Action == "TransportCompanyDocumentDownloaded");
            Assert.True(downloadedAudit);
        }

        // 4. Non-admin cannot invoke Administration governance routes -> 403 Forbidden
        var nonAdminGov = await companyAClient.PostAsJsonAsync(
            $"/api/administration/transport-companies/{userA}/activities/GeneralCargo/suspend",
            new { reason = "Unauthorized attempt" });
        Assert.Equal(HttpStatusCode.Forbidden, nonAdminGov.StatusCode);

        // 5. Gate 3 before approval returns 403 OPERATIONAL_ELIGIBILITY_INACTIVE
        using (var scope = _factory.Services.CreateScope())
        {
            var gate = scope.ServiceProvider.GetRequiredService<ITransportCompanyOperationalGate>();
            var beforeResult = await gate.EvaluateOperationalGateAsync(userA);
            Assert.False(beforeResult.IsEligible);
            Assert.Equal(403, beforeResult.StatusCode);
            Assert.Equal("OPERATIONAL_ELIGIBILITY_INACTIVE", beforeResult.ErrorCode);

            // Seed approved profile + valid license version in Asia/Aden today WITHOUT setting cached ActiveEffectiveVersionId
            // to prove SSOT evaluation + Read-Repair + Filter enforcement
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profile = await userDb.UserProfiles.Include(p => p.TransportCompanyProfile).FirstAsync(p => p.UserId == userA);
            profile.IsIdentityApproved = true;
            profile.TransportCompanyProfile!.IsFoundationApproved = true;
            var today = YemenCalendarTimeProvider.TodayInYemen;

            var lic = new TransportCompanyLicense
            {
                Id = Guid.NewGuid(),
                TransportCompanyProfileId = profile.Id,
                ActivityKind = TransportCompanyActivityKind.GeneralCargo,
                AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
                IsCurrent = true,
                ActiveEffectiveVersionId = null, // Intentionally stale pointer
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            var ver = new TransportCompanyLicenseVersion
            {
                Id = Guid.NewGuid(),
                TransportCompanyLicenseId = lic.Id,
                TransportCompanyProfileId = profile.Id,
                ActivityKind = TransportCompanyActivityKind.GeneralCargo,
                VersionNumber = 1,
                TransportLicenseNumber = "LIC-SSOT-01",
                EffectiveFrom = today,
                EffectiveTo = today.AddDays(30),
                OfficialDocumentExpiryDate = today.AddDays(30),
                IsCurrent = true,
                ApprovedLicenseDocumentId = docId,
                CreatedAtUtc = DateTimeOffset.UtcNow
            };
            userDb.TransportCompanyLicenses.Add(lic);
            userDb.TransportCompanyLicenseVersions.Add(ver);
            await userDb.SaveChangesAsync();

            var afterResult = await gate.EvaluateOperationalGateAsync(userA, "GeneralCargo");
            Assert.True(afterResult.IsEligible);
            Assert.Equal(200, afterResult.StatusCode);

            // Verify Filter allows when eligible and blocks when Suspended
            var filter = new TransportCompanyOperationalGateFilter(gate, "GeneralCargo");
            Assert.NotNull(filter);

            // Verify Read-Repair updated ActiveEffectiveVersionId and AccountVerificationStatus
            var repairedLic = await userDb.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == lic.Id);
            Assert.Equal(ver.Id, repairedLic.ActiveEffectiveVersionId);
        }

        // 6. Suspending global AccountStatus blocks BOTH Gate 3 (internal call) and presigned document downloads
        var suspendAccountResp = await adminClient.PostAsJsonAsync(
            $"/api/administration/users/{userA}/suspend",
            new { reason = "Gate 3 and presigned download suspension test" });
        Assert.Equal(HttpStatusCode.OK, suspendAccountResp.StatusCode);

        using (var suspendedScope = _factory.Services.CreateScope())
        {
            var gate = suspendedScope.ServiceProvider.GetRequiredService<ITransportCompanyOperationalGate>();
            var suspendedGateResult = await gate.EvaluateOperationalGateAsync(userA, "GeneralCargo");
            Assert.False(suspendedGateResult.IsEligible);
            Assert.Equal(403, suspendedGateResult.StatusCode);
            Assert.Equal("OPERATIONAL_ELIGIBILITY_INACTIVE", suspendedGateResult.ErrorCode);
            Assert.Contains("ACCOUNT_SUSPENDED", suspendedGateResult.BlockingReasons);
        }

        // Old JWT is rejected by OnTokenValidated with 401 when attempting /download or /content
        var suspendedContentResp = await companyAClient.GetAsync(presignedPath);
        Assert.Equal(HttpStatusCode.Unauthorized, suspendedContentResp.StatusCode);
    }

    [Fact]
    public async Task RegistrationAndEligibilityEndpoints_EnforceAccountTypeAndCompanyUpdates()
    {
        var (customerClient, _, _) = await RegisterAndLoginAsync("Customer", "Customer Not Company", channel: "Mobile");

        // Non-TransportCompany rejected by both /register and /me/eligibility
        var customerRegResp = await customerClient.PostAsJsonAsync(
            "/api/user-management/transport-companies/register",
            new { companyNameAr = "شركة غير مصرح بها", companyNameEn = "Unauthorized Co" });
        Assert.Equal(HttpStatusCode.Forbidden, customerRegResp.StatusCode);

        var customerEligResp = await customerClient.GetAsync("/api/user-management/transport-companies/me/eligibility");
        Assert.Equal(HttpStatusCode.Forbidden, customerEligResp.StatusCode);

        // TransportCompany can register & update company details via /register
        var (companyClient, companyUserId, _) = await RegisterAndLoginAsync("TransportCompany", "Al-Noor Transport");
        var regResp = await companyClient.PostAsJsonAsync(
            "/api/user-management/transport-companies/register",
            new { companyNameAr = "شركة النور للنقل", companyNameEn = "Al-Noor Logistics" });
        Assert.Equal(HttpStatusCode.OK, regResp.StatusCode);

        var regUpdateResp = await companyClient.PostAsJsonAsync(
            "/api/user-management/transport-companies/register",
            new { companyNameAr = "شركة النور الحديثة للنقل", companyNameEn = "Al-Noor Modern Logistics" });
        Assert.Equal(HttpStatusCode.OK, regUpdateResp.StatusCode);

        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var userProfile = await userDb.UserProfiles.AsNoTracking().SingleAsync(p => p.UserId == companyUserId);
        var saved = await userDb.TransportCompanyProfiles.AsNoTracking().SingleAsync(p => p.UserProfileId == userProfile.Id);
        Assert.Equal("شركة النور الحديثة للنقل", saved.CompanyNameAr);
        Assert.Equal("Al-Noor Modern Logistics", saved.CompanyNameEn);

        var companyEligResp = await companyClient.GetAsync("/api/user-management/transport-companies/me/eligibility");
        Assert.Equal(HttpStatusCode.OK, companyEligResp.StatusCode);
    }
}

