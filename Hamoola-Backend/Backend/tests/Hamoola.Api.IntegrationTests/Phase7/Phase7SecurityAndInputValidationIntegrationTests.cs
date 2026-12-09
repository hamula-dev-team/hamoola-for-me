using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Phase7;

[Collection("DatabaseCollection")]
public sealed class Phase7SecurityAndInputValidationIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private const string ReviewerPhone = "+967770000001";
    private const string ReviewerPassword = "ReviewerDevPass123!";
    private const string SuperAdminPhone = "+967770000002";
    private const string SuperAdminPassword = "SuperAdminDevPass123!";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public Phase7SecurityAndInputValidationIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] ValidPngBytes(int size = 1024)
    {
        var bytes = new byte[Math.Max(size, 8)];
        byte[] header = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        Array.Copy(header, bytes, header.Length);
        return bytes;
    }

    private async Task<(HttpClient Client, Guid UserId, string Phone, string AccessToken, string RefreshToken)>
        RegisterAndLoginUserAsync(string accountType, string fullName)
    {
        var anon = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var password = "SecurityUserPass#2026";

        var channel = accountType switch { "CompanyMerchant" => "WebPlatform", "TransportOffice" or "TransportCompany" => "PartnerWeb", _ => "Mobile" };
        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", channel);
        startReq.Content = JsonContent.Create(new StartRegistrationRequest(
            Guid.NewGuid(), accountType, fullName, phone, true, "local-test-v1"));
        var startResp = await anon.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startData = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone)!;
        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startData.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startData.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(verifyReq)).StatusCode);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startData.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startData.RegistrationAccessToken);
        var completeResp = await anon.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);
        var completeData = (await completeResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))!;

        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var authed = _factory.CreateClient();
        authed.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return (authed, completeData.IdentityUserId!.Value, phone, tokens.AccessToken, tokens.RefreshToken);
    }

    private async Task<HttpClient> LoginAdminAsync(string phone, string password)
    {
        var anon = _factory.CreateClient();
        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/admin/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var authed = _factory.CreateClient();
        authed.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return authed;
    }

    [Fact]
    public async Task Section12_1_Authentication_Missing_Tampered_ReusedRefresh_RevokedSession_Rejected()
    {
        var unauthed = _factory.CreateClient();

        // 1. Missing token across protected endpoints -> 401
        Assert.Equal(HttpStatusCode.Unauthorized, (await unauthed.GetAsync("/api/identity/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await unauthed.GetAsync("/api/user-management/profiles/me/draft")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await unauthed.GetAsync("/api/administration/verification-queue")).StatusCode);

        // 2. Malformed / tampered JWT -> 401
        var tamperedClient = _factory.CreateClient();
        tamperedClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIn0.invalid_sig");
        Assert.Equal(HttpStatusCode.Unauthorized, (await tamperedClient.GetAsync("/api/identity/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await tamperedClient.GetAsync("/api/user-management/profiles/me")).StatusCode);

        // 3. Refresh token rotation & replay detection
        var (userClient, _, _, accessToken, initialRefresh) = await RegisterAndLoginUserAsync("Customer", "Auth Security User");
        var refreshResp1 = await unauthed.PostAsJsonAsync("/api/identity/auth/refresh", new RefreshTokenRequest(initialRefresh));
        Assert.Equal(HttpStatusCode.OK, refreshResp1.StatusCode);
        var rotated = (await refreshResp1.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        // Replay of already-rotated refresh token -> 401 and revokes active session!
        var replayRefreshResp = await unauthed.PostAsJsonAsync("/api/identity/auth/refresh", new RefreshTokenRequest(initialRefresh));
        Assert.Equal(HttpStatusCode.Unauthorized, replayRefreshResp.StatusCode);

        // Even newly issued accessToken for the compromised session MUST now fail OnTokenValidated -> 401
        var compromisedClient = _factory.CreateClient();
        compromisedClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", rotated.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, (await compromisedClient.GetAsync("/api/identity/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await compromisedClient.GetAsync("/api/user-management/profiles/me/draft")).StatusCode);

        // 4. Logout / session revocation invalidates existing Bearer token immediately
        var (_, _, phone2, _, _) = await RegisterAndLoginUserAsync("Customer", "Logout Revoke User");
        var reloginResp = await unauthed.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone2, "SecurityUserPass#2026"));
        var tokens2 = (await reloginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;
        var client2 = _factory.CreateClient();
        client2.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens2.AccessToken);

        Assert.Equal(HttpStatusCode.NoContent, (await client2.PostAsync("/api/identity/auth/logout", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client2.GetAsync("/api/identity/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client2.GetAsync("/api/user-management/profiles/me/draft")).StatusCode);
    }

    [Fact]
    public async Task Section12_2_Authorization_CrossUserIsolation_And_AdminRoleBoundaries()
    {
        var (userAClient, userAId, _, _, _) = await RegisterAndLoginUserAsync("Customer", "User A Owner");
        var (userBClient, _, _, _, _) = await RegisterAndLoginUserAsync("Driver", "User B Stranger");
        var reviewerClient = await LoginAdminAsync(ReviewerPhone, ReviewerPassword);
        var superAdminClient = await LoginAdminAsync(SuperAdminPhone, SuperAdminPassword);

        // 1. User A prepares & submits draft with document
        Assert.Equal(HttpStatusCode.OK, (await userAClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = "User",
            fatherName = "A",
            grandfatherName = "Ali",
            familyName = "Owner",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "1231231230",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1990-01-01"
        })).StatusCode);

        var uploadedDocs = new List<DraftDocumentViewDto>();
        int version = 2;
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(ValidPngBytes());
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(version.ToString()), "expectedEditVersion");
            var upRes = await userAClient.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, upRes.StatusCode);
            uploadedDocs.Add((await upRes.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!);
            version++;
        }

        var submitRes = await userAClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = version });
        Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);
        var submitData = (await submitRes.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        // 2. Cross-User document & snapshot isolation: User B cannot stream, replace, or delete User A's doc or snapshot
        var docAId = uploadedDocs[0].DocumentId;
        Assert.Equal(HttpStatusCode.Forbidden, (await userBClient.GetAsync($"/api/user-management/profiles/me/draft/documents/{docAId}/stream")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await userBClient.GetAsync($"/api/user-management/snapshots/{submitData.SnapshotId}/documents/{docAId}/stream")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await userBClient.DeleteAsync($"/api/user-management/profiles/me/draft/documents/{docAId}?expectedEditVersion=1")).StatusCode);

        // 3. AccountType boundary enforcement (Driver cannot submit Commercial CR/tax fields or TransportResources vehicles/fleet)
        Assert.Equal(HttpStatusCode.BadRequest, (await userBClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = 1,
            specializedData = new Dictionary<string, object?> { ["vehicles"] = new[] { "Plate-999" } }
        })).StatusCode);

        // 4. Role isolation: Regular user blocked from all Administration routes -> 403
        Assert.Equal(HttpStatusCode.Forbidden, (await userBClient.GetAsync("/api/administration/verification-queue")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await userBClient.GetAsync("/api/administration/audit/logs")).StatusCode);

        Guid caseId;
        using (var scope = _factory.Services.CreateScope())
        {
            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            caseId = (await adminDb.VerificationCases.AsNoTracking().FirstAsync(c => c.VerificationRequestId == submitData.RequestId)).Id;
        }

        // 5. Reviewer blocked from SuperAdmin-only endpoints (reopen, force-release, stuck recovery, audit query) -> 403
        Assert.Equal(HttpStatusCode.Forbidden, (await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/reopen", new CaseReopenRequest("Reviewer try"))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/force-release-claim", new ForceReleaseClaimRequest("Reviewer try"))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await reviewerClient.GetAsync("/api/administration/audit/logs")).StatusCode);

        // 6. Reviewer attempting decision without Claim -> 400 (no header) or 409 (unclaimed/invalid claim)
        var bogusClaimApprove = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve");
        bogusClaimApprove.Headers.Add("X-Claim-Id", Guid.NewGuid().ToString());
        Assert.Equal(HttpStatusCode.Conflict, (await reviewerClient.SendAsync(bogusClaimApprove)).StatusCode);

        // SuperAdmin can access audit summary & logs -> 200
        Assert.Equal(HttpStatusCode.OK, (await superAdminClient.GetAsync("/api/administration/audit/summary")).StatusCode);
    }

    [Fact]
    public async Task Section12_3_And_12_4_InputValidation_MaliciousFiles_Injection_And_ZeroSecretExposure()
    {
        var (client, _, phone, _, refresh) = await RegisterAndLoginUserAsync("Customer", "Input Validation User");
        var reviewerClient = await LoginAdminAsync(ReviewerPhone, ReviewerPassword);

        // 1. Disallowed executable disguised as image or .exe extension -> 400
        using (var exeForm = new MultipartFormDataContent())
        {
            var mz = new ByteArrayContent([0x4D, 0x5A, 0x90, 0x00, 0x03, 0x00]);
            mz.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
            exeForm.Add(mz, "file", "payload.exe");
            exeForm.Add(new StringContent("IdentityFront"), "documentType");
            exeForm.Add(new StringContent("1"), "expectedEditVersion");
            var res = await client.PostAsync("/api/user-management/profiles/me/draft/documents", exeForm);
            Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        }

        // 2. Spoofed MIME & Signature Extension Mismatch (%PDF header named as .png) -> 400
        using (var spoofForm = new MultipartFormDataContent())
        {
            var pdfInPng = new ByteArrayContent(Encoding.UTF8.GetBytes("%PDF-1.7\nmalicious"));
            pdfInPng.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            spoofForm.Add(pdfInPng, "file", "spoofed.png");
            spoofForm.Add(new StringContent("IdentityFront"), "documentType");
            spoofForm.Add(new StringContent("1"), "expectedEditVersion");
            var res = await client.PostAsync("/api/user-management/profiles/me/draft/documents", spoofForm);
            Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
            var body = await res.Content.ReadAsStringAsync();
            // Zero physical storage root disclosure in error body!
            Assert.DoesNotContain("HamoolaStorage", body, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain(@"C:\", body, StringComparison.OrdinalIgnoreCase);
        }

        // 3. Path traversal rejection in FileIntegrityValidator / PhysicalStorageEngine
        var storageOptions = Options.Create(new PhysicalStorageOptions
        {
            RootPath = Path.Combine(Path.GetTempPath(), "HamoolaSecTest_" + Guid.NewGuid().ToString("N")),
            TempDirectoryName = "temp"
        });
        try
        {
            var validator = new FileIntegrityValidator(storageOptions);
            var engine = new PhysicalStorageEngine(storageOptions, validator, NullLogger<PhysicalStorageEngine>.Instance);
            Assert.ThrowsAny<SecurityException>(() => engine.ResolveAndValidatePath("../../appsettings.json"));
            Assert.ThrowsAny<SecurityException>(() => engine.ResolveAndValidatePath(@"..\\..\\Windows\\win.ini"));
        }
        finally
        {
            if (Directory.Exists(storageOptions.Value.RootPath)) Directory.Delete(storageOptions.Value.RootPath, true);
        }

        // 4. Unsupported AccountType rejected -> 400
        var anon = _factory.CreateClient();
        anon.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "Mobile");
        var badStart = await anon.PostAsJsonAsync("/api/user-management/registrations", new StartRegistrationRequest(
            Guid.NewGuid(), "ServiceRequester", "Bad Type", $"+96777{Random.Shared.Next(1000000, 9999999)}", true, "local-test-v1"));
        Assert.Equal(HttpStatusCode.BadRequest, badStart.StatusCode);

        // 5. Malformed searchTerm injection against VerificationQueue -> safely parameterized 200 OK, zero SQL/stack trace leak
        var injectionQuery = WebUtility.UrlEncode("'; DROP TABLE administration.verification_cases; -- <script>alert(1)</script>");
        var searchResp = await reviewerClient.GetAsync($"/api/administration/verification-queue?searchTerm={injectionQuery}");
        Assert.Equal(HttpStatusCode.OK, searchResp.StatusCode);
        var searchRaw = await searchResp.Content.ReadAsStringAsync();
        Assert.DoesNotContain("Npgsql", searchRaw, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("Exception", searchRaw, StringComparison.OrdinalIgnoreCase);

        // 6. Zero Secret Exposure across /me, draft, and profile responses
        var meBody = await (await client.GetAsync("/api/identity/auth/me")).Content.ReadAsStringAsync();
        var draftBody = await (await client.GetAsync("/api/user-management/profiles/me/draft")).Content.ReadAsStringAsync();
        Assert.DoesNotContain("passwordHash", meBody, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(refresh, meBody, StringComparison.Ordinal);
        Assert.DoesNotContain("HamoolaStorage", draftBody, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("storagePath", draftBody, StringComparison.OrdinalIgnoreCase);
    }
}

