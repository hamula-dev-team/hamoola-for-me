using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.APIs.Controllers;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.Extensions.Configuration;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Infrastructure;
using Hamoola.TransportResources;
using Hamoola.TransportResources.Application.DTOs;
using Hamoola.TransportResources.Domain.Entities;
using Hamoola.TransportResources.Domain.Enums;
using Hamoola.TransportResources.Infrastructure;
using Hamoola.UserManagement;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.DriverManagement.Application.DTOs;
using Hamoola.DriverManagement.Domain.Enums;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Drivers;

[Collection("DatabaseCollection")]
public sealed class DriverVerificationHttpIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public DriverVerificationHttpIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidPngBytes()
    {
        var bytes = new byte[512];
        bytes[0] = 0x89;
        bytes[1] = 0x50;
        bytes[2] = 0x4E;
        bytes[3] = 0x47;
        return bytes;
    }

    private static byte[] CreateValidPdfBytes() =>
        Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");

    private async Task<(HttpClient Client, Guid UserId, Guid ProfileId, string Phone)> RegisterAndLoginUserAsync(
        string accountType,
        string fullName)
    {
        var anon = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        const string password = "StrongPassword#2026";

        var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations")
        {
            Content = JsonContent.Create(new StartRegistrationRequest(
                Guid.NewGuid(), accountType, fullName, phone, true, "local-test-v1"))
        };
        startReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
        var startResp = await anon.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startData = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone);
        Assert.NotNull(otp);

        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startData.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startData.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(verifyReq)).StatusCode);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startData.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startData.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(completeReq)).StatusCode);

        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);

        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var profile = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.FullName == fullName);

        return (client, profile.UserId, profile.Id, phone);
    }

    private async Task<HttpClient> CreateReviewerClientAsync()
    {
        var anon = _factory.CreateClient();
        var loginResp = await anon.PostAsJsonAsync(
            "/api/identity/auth/admin/login",
            new LoginRequest("+967770000001", "ReviewerDevPass123!"));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return client;
    }

    private static async Task ClaimAndApproveAsync(HttpClient reviewerClient, Guid caseId)
    {
        var claimResp = await reviewerClient.PostAsJsonAsync(
            $"/api/administration/verification-cases/{caseId}/claim",
            new { });
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claim = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!;

        var approveReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve")
        {
            Content = JsonContent.Create(new ApproveVerificationCaseRequest("Approved in Phase 1 HTTP test"))
        };
        approveReq.Headers.Add("X-Claim-Id", claim.ClaimId.ToString());
        var approveResp = await reviewerClient.SendAsync(approveReq);
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);
        var decision = (await approveResp.Content.ReadFromJsonAsync<ApiResponse<VerificationDecisionResultDto>>(JsonOptions))!.Data!;
        Assert.Equal(VerificationProcessingStatus.Completed, decision.ProcessingStatus);
    }

    private static MultipartFormDataContent CreateUploadForm(
        string documentType,
        int expectedEditVersion,
        string fileName,
        string mediaType,
        byte[] bytes)
    {
        var form = new MultipartFormDataContent();
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = new MediaTypeHeaderValue(mediaType);
        form.Add(content, "file", fileName);
        form.Add(new StringContent(documentType), "documentType");
        form.Add(new StringContent(expectedEditVersion.ToString()), "expectedEditVersion");
        return form;
    }

    [Fact]
    public void EndpointRegistration_DriverLicenseAndVehicleRoutes_HaveNoDuplicates_AndModuleRegistrationIncludesLicense()
    {
        using var scope = _factory.Services.CreateScope();
        var endpointDataSource = scope.ServiceProvider.GetRequiredService<EndpointDataSource>();
        var routeEndpoints = endpointDataSource.Endpoints.OfType<RouteEndpoint>().ToList();

        var driverRoutes = routeEndpoints
            .SelectMany(ep => ep.Metadata.OfType<HttpMethodMetadata>()
                .SelectMany(m => m.HttpMethods)
                .Select(method => $"{method} {ep.RoutePattern.RawText?.TrimEnd('/')}"))
            .Where(r => r.Contains("/api/user-management/drivers/me", StringComparison.OrdinalIgnoreCase)
                     || r.Contains("/api/transport-resources/drivers/me", StringComparison.OrdinalIgnoreCase))
            .ToList();

        Assert.Contains("GET /api/user-management/drivers/me/draft/license", driverRoutes);
        Assert.Contains("PUT /api/user-management/drivers/me/draft/license", driverRoutes);
        Assert.Contains("GET /api/user-management/drivers/me/draft/license/readiness", driverRoutes);
        Assert.Contains("POST /api/user-management/drivers/me/draft/license/documents", driverRoutes);
        Assert.Contains("PUT /api/user-management/drivers/me/draft/license/documents/{documentId:guid}", driverRoutes);
        Assert.Contains("DELETE /api/user-management/drivers/me/draft/license/documents/{documentId:guid}", driverRoutes);
        Assert.Contains("GET /api/user-management/drivers/me/draft/license/documents/{documentId:guid}/stream", driverRoutes);
        Assert.Contains("POST /api/user-management/drivers/me/draft/license/submit", driverRoutes);
        Assert.Contains("GET /api/user-management/drivers/me/operational-eligibility", driverRoutes);
        Assert.Contains("POST /api/transport-resources/drivers/me/vehicle-drafts", driverRoutes);
        Assert.Contains("POST /api/transport-resources/drivers/me/vehicle-drafts/{draftId:guid}/documents", driverRoutes);
        Assert.Contains("PUT /api/transport-resources/drivers/me/vehicle-drafts/{draftId:guid}/documents/{documentId:guid}", driverRoutes);
        Assert.Contains("DELETE /api/transport-resources/drivers/me/vehicle-drafts/{draftId:guid}/documents/{documentId:guid}", driverRoutes);
        Assert.Contains("GET /api/transport-resources/drivers/me/vehicle-drafts/{draftId:guid}/documents/{documentId:guid}/stream", driverRoutes);

        // Verify zero duplicate routes
        Assert.Equal(driverRoutes.Count, driverRoutes.Distinct(StringComparer.OrdinalIgnoreCase).Count());

        // Verify ModuleRegistration.MapUserManagementModuleEndpoints explicitly maps DriverLicenseDraftEndpoints
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = "Development" });
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = PostgreSqlHamoolaWebApplicationFactory.TestConnectionString,
            ["IdentitySecurity:OtpHmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            ["IdentitySecurity:OtpEncryptionKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            ["IdentitySecurity:OtpKeyVersion"] = "test-otp-v1",
            ["IdentitySecurity:ProvisioningHmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            ["RegistrationSecurity:HmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            ["RegistrationSecurity:EncryptionKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
            ["RegistrationSecurity:KeyVersion"] = "test-reg-v1",
            ["DocumentSecurity:PresignedUrlHmacKey"] = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32))
        });
        builder.Services.AddAuthorization();
        builder.Services.AddAntiforgery();
        builder.Services.AddHamoolaLocalization();
        builder.Services.AddIdentityModule(builder.Configuration, builder.Environment);
        builder.Services.RegisterUserManagementModule(builder.Configuration, builder.Environment);
        builder.Services.AddAdministrationModule(builder.Configuration, builder.Environment);
        builder.Services.RegisterTransportResourcesModule(builder.Configuration, builder.Environment);

        using var app = builder.Build();
        app.MapUserManagementModuleEndpoints();

        var moduleRoutes = ((IEndpointRouteBuilder)app).DataSources
            .SelectMany(ds => ds.Endpoints.OfType<RouteEndpoint>())
            .SelectMany(ep => ep.Metadata.OfType<HttpMethodMetadata>()
                .SelectMany(m => m.HttpMethods)
                .Select(method => $"{method} {ep.RoutePattern.RawText?.TrimEnd('/')}"))
            .Where(r => r.Contains("/api/user-management/drivers/me/draft/license", StringComparison.OrdinalIgnoreCase)
                     || r.Contains("/api/user-management/drivers/me/operational-eligibility", StringComparison.OrdinalIgnoreCase))
            .ToList();

        Assert.Contains("GET /api/user-management/drivers/me/draft/license", moduleRoutes);
        Assert.Contains("PUT /api/user-management/drivers/me/draft/license", moduleRoutes);
        Assert.Contains("GET /api/user-management/drivers/me/draft/license/readiness", moduleRoutes);
        Assert.Contains("POST /api/user-management/drivers/me/draft/license/documents", moduleRoutes);
        Assert.Contains("PUT /api/user-management/drivers/me/draft/license/documents/{documentId:guid}", moduleRoutes);
        Assert.Contains("DELETE /api/user-management/drivers/me/draft/license/documents/{documentId:guid}", moduleRoutes);
        Assert.Contains("GET /api/user-management/drivers/me/draft/license/documents/{documentId:guid}/stream", moduleRoutes);
        Assert.Contains("POST /api/user-management/drivers/me/draft/license/submit", moduleRoutes);
        Assert.Contains("GET /api/user-management/drivers/me/operational-eligibility", moduleRoutes);
        Assert.Equal(moduleRoutes.Count, moduleRoutes.Distinct(StringComparer.OrdinalIgnoreCase).Count());
    }

    [Fact]
    public async Task DriverLicense_HttpEndpoints_FullLifecycle_And_AuthAndRoleIsolation()
    {
        var anon = _factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.GetAsync("/api/user-management/drivers/me/draft/license")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new { expectedEditVersion = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.GetAsync("/api/user-management/drivers/me/draft/license/readiness")).StatusCode);
        using (var unauthForm = CreateUploadForm("LicenseFrontImage", 1, "front.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await anon.PostAsync("/api/user-management/drivers/me/draft/license/documents", unauthForm)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.PostAsJsonAsync("/api/user-management/drivers/me/draft/license/submit", new { expectedEditVersion = 1 })).StatusCode);

        // Non-driver (Customer) must be forbidden (403)
        var (customerClient, _, _, _) = await RegisterAndLoginUserAsync("Customer", $"HttpTest Customer {Guid.NewGuid():N}");
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.GetAsync("/api/user-management/drivers/me/draft/license")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new { expectedEditVersion = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.GetAsync("/api/user-management/drivers/me/draft/license/readiness")).StatusCode);
        using (var custForm = CreateUploadForm("LicenseFrontImage", 1, "front.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", custForm)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PostAsJsonAsync("/api/user-management/drivers/me/draft/license/submit", new { expectedEditVersion = 1 })).StatusCode);

        // Register two distinct drivers
        var (driverAClient, userIdA, profileIdA, _) = await RegisterAndLoginUserAsync("Driver", $"HttpTest DriverA {Guid.NewGuid():N}");
        var (driverBClient, _, profileIdB, _) = await RegisterAndLoginUserAsync("Driver", $"HttpTest DriverB {Guid.NewGuid():N}");
        Assert.NotEqual(userIdA, profileIdA);

        // 1. GET draft creates/returns draft under real profileIdA
        var getResp = await driverAClient.GetAsync("/api/user-management/drivers/me/draft/license");
        Assert.Equal(HttpStatusCode.OK, getResp.StatusCode);
        var initialDraft = (await getResp.Content.ReadFromJsonAsync<ApiResponse<DriverLicenseDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(profileIdA, initialDraft.UserProfileId);
        Assert.Equal(1, initialDraft.EditVersion);

        // 2. PUT update license data
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var saveResp = await driverAClient.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new
        {
            expectedEditVersion = 1,
            licenseNumber = "DL-HTTP-1001",
            licenseType = "HeavyTransport",
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddYears(4).ToString("yyyy-MM-dd"),
            issuingAuthority = "Sanaa Traffic Directorate"
        });
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);
        var savedDraft = (await saveResp.Content.ReadFromJsonAsync<ApiResponse<DriverLicenseDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(2, savedDraft.EditVersion);
        Assert.Equal("DL-HTTP-1001", savedDraft.LicenseNumber);

        // 3. GET readiness before uploads -> IsReady = false with missing documents
        var preReadinessResp = await driverAClient.GetAsync("/api/user-management/drivers/me/draft/license/readiness");
        Assert.Equal(HttpStatusCode.OK, preReadinessResp.StatusCode);
        var preReadiness = (await preReadinessResp.Content.ReadFromJsonAsync<ApiResponse<DriverLicenseReadinessDto>>(JsonOptions))!.Data!;
        Assert.False(preReadiness.IsReady);
        Assert.Contains("LicenseFrontImage", preReadiness.MissingDocuments);
        Assert.Contains("LicenseBackImage", preReadiness.MissingDocuments);

        // 4. POST upload both required documents
        var ver = 2;
        foreach (var docType in new[] { "LicenseFrontImage", "LicenseBackImage" })
        {
            using var form = CreateUploadForm(docType, ver, $"{docType}.png", "image/png", CreateValidPngBytes());
            var upResp = await driverAClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", form);
            Assert.Equal(HttpStatusCode.Created, upResp.StatusCode);
            ver++;
        }

        // 5. GET readiness after uploads -> IsReady = true
        var postReadinessResp = await driverAClient.GetAsync("/api/user-management/drivers/me/draft/license/readiness");
        Assert.Equal(HttpStatusCode.OK, postReadinessResp.StatusCode);
        var postReadiness = (await postReadinessResp.Content.ReadFromJsonAsync<ApiResponse<DriverLicenseReadinessDto>>(JsonOptions))!.Data!;
        Assert.True(postReadiness.IsReady);
        Assert.Empty(postReadiness.MissingFields);
        Assert.Empty(postReadiness.MissingDocuments);

        // 6. POST submit license draft
        var submitResp = await driverAClient.PostAsJsonAsync(
            "/api/user-management/drivers/me/draft/license/submit",
            new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var submitted = (await submitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDriverLicenseDraftResponse>>(JsonOptions))!.Data!;
        Assert.Equal("Submitted", submitted.Status);
        Assert.NotNull(submitted.VerificationCaseId);

        // 7. Isolation: Driver B's license draft must be completely separate
        var driverBResp = await driverBClient.GetAsync("/api/user-management/drivers/me/draft/license");
        Assert.Equal(HttpStatusCode.OK, driverBResp.StatusCode);
        var driverBDraft = (await driverBResp.Content.ReadFromJsonAsync<ApiResponse<DriverLicenseDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(profileIdB, driverBDraft.UserProfileId);
        Assert.Null(driverBDraft.LicenseNumber);
        Assert.Empty(driverBDraft.Documents);
    }

    [Fact]
    public async Task Vehicle_HttpEndpoints_FullLifecycle_ResolvesUserProfileId_IsolatesDrivers_And_ReachesFinalVerification()
    {
        var fakeDraftId = Guid.NewGuid();
        var anon = _factory.CreateClient();

        // 1. Unauthorized checks on all Vehicle HTTP endpoints
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.GetAsync("/api/transport-resources/drivers/me/vehicles")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.GetAsync("/api/transport-resources/drivers/me/vehicle-drafts")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.PostAsJsonAsync("/api/transport-resources/drivers/me/vehicle-drafts", new { draftSubjectType = "VehicleIntegrated" })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.PutAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{fakeDraftId}", new { expectedEditVersion = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.GetAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{fakeDraftId}/readiness")).StatusCode);
        using (var unauthForm = CreateUploadForm("VehicleFrontImage", 1, "front.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await anon.PostAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{fakeDraftId}/documents", unauthForm)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.PostAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{fakeDraftId}/submit", new { expectedEditVersion = 1 })).StatusCode);

        // 2. Non-driver (Customer) must be forbidden (403)
        var (customerClient, _, _, _) = await RegisterAndLoginUserAsync("Customer", $"VehicleNonDriver {Guid.NewGuid():N}");
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.GetAsync("/api/transport-resources/drivers/me/vehicles")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.GetAsync("/api/transport-resources/drivers/me/vehicle-drafts")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PostAsJsonAsync("/api/transport-resources/drivers/me/vehicle-drafts", new { draftSubjectType = "VehicleIntegrated" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PutAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{fakeDraftId}", new { expectedEditVersion = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.GetAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{fakeDraftId}/readiness")).StatusCode);
        using (var custForm = CreateUploadForm("VehicleFrontImage", 1, "front.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PostAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{fakeDraftId}/documents", custForm)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PostAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{fakeDraftId}/submit", new { expectedEditVersion = 1 })).StatusCode);

        // 3. Register Driver A & Driver B via HTTP
        var driverAName = $"HttpVeh DriverA {Guid.NewGuid():N}";
        var (driverAClient, userIdA, profileIdA, _) = await RegisterAndLoginUserAsync("Driver", driverAName);
        var (driverBClient, _, profileIdB, _) = await RegisterAndLoginUserAsync("Driver", $"HttpVeh DriverB {Guid.NewGuid():N}");
        Assert.NotEqual(userIdA, profileIdA);

        var reviewerClient = await CreateReviewerClientAsync();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        // 4. Driver A Cycle 1 (Identity) via HTTP -> approve
        Assert.Equal(HttpStatusCode.OK, (await driverAClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = "Ali",
            fatherName = "Hasan",
            grandfatherName = "Saleh",
            familyName = "Ahmed",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = $"99{Random.Shared.Next(10000000, 99999999)}",
            issuingAuthority = "Civil Registry",
            issueDate = "2021-01-01",
            expiryDate = "2031-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1992-05-10"
        })).StatusCode);

        var idVer = 2;
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = CreateUploadForm(docType, idVer, $"{docType}.png", "image/png", CreateValidPngBytes());
            Assert.Equal(HttpStatusCode.Created, (await driverAClient.PostAsync("/api/user-management/profiles/me/draft/documents", form)).StatusCode);
            idVer++;
        }
        var idSubmitResp = await driverAClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = idVer });
        Assert.Equal(HttpStatusCode.OK, idSubmitResp.StatusCode);
        var idSubmitData = (await idSubmitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        await ClaimAndApproveAsync(reviewerClient, idSubmitData.CaseId!.Value);

        // 5. Driver A Cycle 2 (Driver License) via HTTP -> approve
        Assert.Equal(HttpStatusCode.OK, (await driverAClient.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new
        {
            expectedEditVersion = 1,
            licenseNumber = $"DL-VEH-{Random.Shared.Next(10000, 99999)}",
            licenseType = "HeavyTransport",
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddYears(4).ToString("yyyy-MM-dd"),
            issuingAuthority = "Traffic Authority"
        })).StatusCode);

        var licVer = 2;
        foreach (var docType in new[] { "LicenseFrontImage", "LicenseBackImage" })
        {
            using var form = CreateUploadForm(docType, licVer, $"{docType}.png", "image/png", CreateValidPngBytes());
            Assert.Equal(HttpStatusCode.Created, (await driverAClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", form)).StatusCode);
            licVer++;
        }
        var licSubmitResp = await driverAClient.PostAsJsonAsync("/api/user-management/drivers/me/draft/license/submit", new { expectedEditVersion = licVer });
        Assert.Equal(HttpStatusCode.OK, licSubmitResp.StatusCode);
        var licSubmitData = (await licSubmitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDriverLicenseDraftResponse>>(JsonOptions))!.Data!;
        await ClaimAndApproveAsync(reviewerClient, licSubmitData.VerificationCaseId!.Value);

        // 6. Driver A Cycle 3 (Vehicle) via HTTP
        // 6a. POST create draft
        var createVehResp = await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleIntegrated" });
        Assert.Equal(HttpStatusCode.Created, createVehResp.StatusCode);
        var createdVehDraft = (await createVehResp.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(profileIdA, createdVehDraft.OwnerUserProfileId);
        Assert.NotEqual(userIdA, createdVehDraft.OwnerUserProfileId);
        Assert.Equal(1, createdVehDraft.EditVersion);

        // 6b. GET drafts as Driver A & verify DB binding
        var listDraftsResp = await driverAClient.GetAsync("/api/transport-resources/drivers/me/vehicle-drafts");
        Assert.Equal(HttpStatusCode.OK, listDraftsResp.StatusCode);
        var listDrafts = (await listDraftsResp.Content.ReadFromJsonAsync<ApiResponse<List<VehicleDraftViewDto>>>(JsonOptions))!.Data!;
        Assert.Contains(listDrafts, d => d.DraftId == createdVehDraft.DraftId && d.OwnerUserProfileId == profileIdA);

        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var dbDraft = await trDb.VehicleDrafts.AsNoTracking().FirstAsync(d => d.Id == createdVehDraft.DraftId);
            Assert.Equal(profileIdA, dbDraft.OwnerUserProfileId);
            Assert.Equal(userIdA, dbDraft.OwnerUserId);
        }

        // 6c. Driver B isolation BEFORE submit: cannot see or touch Driver A's draft
        var driverBDraftsResp = await driverBClient.GetAsync("/api/transport-resources/drivers/me/vehicle-drafts");
        Assert.Equal(HttpStatusCode.OK, driverBDraftsResp.StatusCode);
        var driverBDrafts = (await driverBDraftsResp.Content.ReadFromJsonAsync<ApiResponse<List<VehicleDraftViewDto>>>(JsonOptions))!.Data!;
        Assert.DoesNotContain(driverBDrafts, d => d.DraftId == createdVehDraft.DraftId);

        Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.GetAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{createdVehDraft.DraftId}/readiness")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.PutAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{createdVehDraft.DraftId}", new
        {
            expectedEditVersion = 1,
            make = "Tamper"
        })).StatusCode);
        using (var crossForm = CreateUploadForm("VehicleFrontImage", 1, "tamper.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.PostAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{createdVehDraft.DraftId}/documents", crossForm)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.PostAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{createdVehDraft.DraftId}/submit", new { expectedEditVersion = 1 })).StatusCode);

        // 6d. PUT update vehicle draft as Driver A
        var uniqueSuffix = Random.Shared.Next(10000, 99999);
        var updateVehResp = await driverAClient.PutAsJsonAsync(
            $"/api/transport-resources/drivers/me/vehicle-drafts/{createdVehDraft.DraftId}",
            new
            {
                expectedEditVersion = 1,
                vehicleType = "HeavyTruck",
                make = "Volvo",
                model = "FH16",
                manufactureYear = 2022,
                plateNumber = $"PLT-{uniqueSuffix}",
                chassisNumber = $"CHS-{uniqueSuffix}",
                color = "White",
                bodyType = "ClosedBox",
                maxPayload = 24m,
                payloadUnit = "Ton",
                volumeCapacityCubicMeters = 75m,
                registrationCardNumber = $"REG-{uniqueSuffix}",
                registrationIssuingAuthority = "Traffic",
                registrationIssueDate = today.AddMonths(-2).ToString("yyyy-MM-dd"),
                registrationExpiryDate = today.AddYears(2).ToString("yyyy-MM-dd"),
                ownershipProofType = "OwnershipDeed"
            });
        Assert.Equal(HttpStatusCode.OK, updateVehResp.StatusCode);
        var updatedVehDraft = (await updateVehResp.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(2, updatedVehDraft.EditVersion);

        // 6e. GET readiness before uploads -> false
        var preVehReadinessResp = await driverAClient.GetAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{createdVehDraft.DraftId}/readiness");
        Assert.Equal(HttpStatusCode.OK, preVehReadinessResp.StatusCode);
        var preVehReadiness = (await preVehReadinessResp.Content.ReadFromJsonAsync<ApiResponse<VehicleReadinessDto>>(JsonOptions))!.Data!;
        Assert.False(preVehReadiness.IsReady);
        Assert.Equal(7, preVehReadiness.MissingDocuments.Count);

        // 6f. POST upload all 7 vehicle documents (4 PNGs + 3 PDFs)
        var vVer = 2;
        foreach (var imgType in new[] { "VehicleFrontImage", "VehicleBackImage", "VehicleSideImage", "VehiclePlateImage" })
        {
            using var form = CreateUploadForm(imgType, vVer, $"{imgType}.png", "image/png", CreateValidPngBytes());
            Assert.Equal(HttpStatusCode.Created, (await driverAClient.PostAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{createdVehDraft.DraftId}/documents", form)).StatusCode);
            vVer++;
        }
        foreach (var docType in new[] { "RegistrationCardFront", "RegistrationCardBack", "OwnershipProofDocument" })
        {
            using var form = CreateUploadForm(docType, vVer, $"{docType}.pdf", "application/pdf", CreateValidPdfBytes());
            Assert.Equal(HttpStatusCode.Created, (await driverAClient.PostAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{createdVehDraft.DraftId}/documents", form)).StatusCode);
            vVer++;
        }

        // 6g. GET readiness after uploads -> true
        var postVehReadinessResp = await driverAClient.GetAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{createdVehDraft.DraftId}/readiness");
        Assert.Equal(HttpStatusCode.OK, postVehReadinessResp.StatusCode);
        var postVehReadiness = (await postVehReadinessResp.Content.ReadFromJsonAsync<ApiResponse<VehicleReadinessDto>>(JsonOptions))!.Data!;
        Assert.True(postVehReadiness.IsReady);
        Assert.Empty(postVehReadiness.MissingFields);
        Assert.Empty(postVehReadiness.MissingDocuments);
        Assert.Empty(postVehReadiness.ValidationErrors);

        // 6h. POST submit vehicle draft (omitting ownerFullName to prove profile identity enrichment too)
        var submitVehResp = await driverAClient.PostAsJsonAsync(
            $"/api/transport-resources/drivers/me/vehicle-drafts/{createdVehDraft.DraftId}/submit",
            new { expectedEditVersion = vVer });
        Assert.Equal(HttpStatusCode.OK, submitVehResp.StatusCode);
        var submitVehData = (await submitVehResp.Content.ReadFromJsonAsync<ApiResponse<SubmitVehicleDraftResponse>>(JsonOptions))!.Data!;
        Assert.Equal("Submitted", submitVehData.Status);
        Assert.NotNull(submitVehData.VerificationCaseId);

        // Verify persisted snapshot, request, and Administration VerificationCase all hold real profileIdA
        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

            var snap = await trDb.VehicleVerificationSnapshots.AsNoTracking().FirstAsync(s => s.Id == submitVehData.SnapshotId);
            var req = await trDb.VehicleVerificationRequests.AsNoTracking().FirstAsync(r => r.Id == submitVehData.RequestId);
            var vCase = await adminDb.VerificationCases.AsNoTracking().FirstAsync(c => c.Id == submitVehData.VerificationCaseId!.Value);

            Assert.Equal(profileIdA, snap.OwnerUserProfileId);
            Assert.Equal(profileIdA, req.OwnerUserProfileId);
            Assert.Equal(profileIdA, vCase.UserProfileId);
            Assert.Equal(userIdA, vCase.UserId);
            Assert.Equal("Ali Hasan Saleh Ahmed", vCase.FullName);
        }

        // 7. Approve Vehicle Case -> FinalDriverVerificationCoordinator promotes Driver A to Verified!
        await ClaimAndApproveAsync(reviewerClient, submitVehData.VerificationCaseId!.Value);

        // 8. Verify GET /vehicles & UserProfile.VerificationStatus & Operational Eligibility for Driver A vs Driver B
        var driverAVehiclesResp = await driverAClient.GetAsync("/api/transport-resources/drivers/me/vehicles");
        Assert.Equal(HttpStatusCode.OK, driverAVehiclesResp.StatusCode);
        var driverAVehicles = (await driverAVehiclesResp.Content.ReadFromJsonAsync<ApiResponse<DriverVehiclesOverviewDto>>(JsonOptions))!.Data!;
        Assert.Single(driverAVehicles.Vehicles);
        Assert.Equal(profileIdA, driverAVehicles.Vehicles[0].OwnerUserProfileId);
        Assert.Equal(userIdA, driverAVehicles.Vehicles[0].OwnerUserId);
        Assert.True(driverAVehicles.Vehicles[0].IsApproved);

        var driverBVehiclesResp = await driverBClient.GetAsync("/api/transport-resources/drivers/me/vehicles");
        Assert.Equal(HttpStatusCode.OK, driverBVehiclesResp.StatusCode);
        var driverBVehicles = (await driverBVehiclesResp.Content.ReadFromJsonAsync<ApiResponse<DriverVehiclesOverviewDto>>(JsonOptions))!.Data!;
        Assert.Empty(driverBVehicles.Vehicles);

        using (var scope = _factory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profileA = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileIdA);
            var profileB = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileIdB);
            Assert.Equal("Verified", profileA.VerificationStatus);
            Assert.Equal(1, profileA.VerifiedVersion);
            Assert.Equal("Unverified", profileB.VerificationStatus);
        }

        var eligAResp = await driverAClient.GetAsync("/api/user-management/drivers/me/operational-eligibility");
        Assert.Equal(HttpStatusCode.OK, eligAResp.StatusCode);
        var eligA = (await eligAResp.Content.ReadFromJsonAsync<ApiResponse<DriverOperationalEligibilityResult>>(JsonOptions))!.Data!;
        Assert.True(eligA.IsEligible);
        Assert.True(eligA.IsDriverVerified);
        Assert.True(eligA.IsIdentityApproved);
        Assert.True(eligA.IsDriverLicenseValid);
        Assert.True(eligA.HasAtLeastOneValidVehicle);
        Assert.Empty(eligA.BlockingReasons);

        var eligBResp = await driverBClient.GetAsync("/api/user-management/drivers/me/operational-eligibility");
        Assert.Equal(HttpStatusCode.OK, eligBResp.StatusCode);
        var eligB = (await eligBResp.Content.ReadFromJsonAsync<ApiResponse<DriverOperationalEligibilityResult>>(JsonOptions))!.Data!;
        Assert.False(eligB.IsEligible);
    }

    [Fact]
    public async Task Vehicle_TractorWithTrailer_HttpEndpoints_BindsCombinationToRealProfileId()
    {
        var (driverClient, userId, profileId, _) = await RegisterAndLoginUserAsync("Driver", $"HttpCombo Driver {Guid.NewGuid():N}");
        Assert.NotEqual(userId, profileId);

        var tractorResp = await driverClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTractor" });
        Assert.Equal(HttpStatusCode.Created, tractorResp.StatusCode);
        var tractorDraft = (await tractorResp.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(profileId, tractorDraft.OwnerUserProfileId);
        Assert.NotNull(tractorDraft.TargetCombinationId);

        var trailerResp = await driverClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new
            {
                draftSubjectType = "VehicleTrailer",
                targetCombinationId = tractorDraft.TargetCombinationId
            });
        Assert.Equal(HttpStatusCode.Created, trailerResp.StatusCode);
        var trailerDraft = (await trailerResp.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(profileId, trailerDraft.OwnerUserProfileId);
        Assert.Equal(tractorDraft.TargetCombinationId, trailerDraft.TargetCombinationId);

        using var scope = _factory.Services.CreateScope();
        var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
        var combo = await trDb.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == tractorDraft.TargetCombinationId!.Value);
        Assert.Equal(profileId, combo.OwnerUserProfileId);
    }

    private async Task<(Guid DraftId, Guid? CombinationId, SubmitVehicleDraftResponse Submission)> CompleteAndSubmitVehicleDraftHttpAsync(
        HttpClient driverClient,
        string draftSubjectType,
        Guid? targetVehicleId = null,
        Guid? targetCombinationId = null,
        Guid? existingDraftId = null)
    {
        Guid draftId;
        Guid? comboId = targetCombinationId;
        if (existingDraftId.HasValue)
        {
            draftId = existingDraftId.Value;
        }
        else
        {
            var createResp = await driverClient.PostAsJsonAsync(
                "/api/transport-resources/drivers/me/vehicle-drafts",
                new
                {
                    draftSubjectType,
                    targetVehicleId,
                    targetCombinationId
                });
            Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
            var created = (await createResp.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!;
            draftId = created.DraftId;
            comboId = created.TargetCombinationId;
        }

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var suffix = Random.Shared.Next(100000, 999999);
        var isTrailer = string.Equals(draftSubjectType, "VehicleTrailer", StringComparison.Ordinal);

        var saveResp = await driverClient.PutAsJsonAsync(
            $"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}",
            new
            {
                expectedEditVersion = 1,
                vehicleType = isTrailer ? null : (draftSubjectType == "VehicleTractor" ? "TractorWithTrailer" : "HeavyTruck"),
                make = isTrailer ? null : "Volvo",
                model = isTrailer ? null : "FH",
                manufactureYear = 2023,
                plateNumber = $"SEC-{suffix}",
                chassisNumber = $"CHS-SEC-{suffix}",
                color = isTrailer ? null : "White",
                trailerType = isTrailer ? "Flatbed" : null,
                bodyType = isTrailer ? "Flatbed" : "ClosedBox",
                maxPayload = 25m,
                payloadUnit = "Ton",
                volumeCapacityCubicMeters = 70m,
                registrationCardNumber = $"REG-SEC-{suffix}",
                registrationIssuingAuthority = "Traffic",
                registrationIssueDate = today.AddMonths(-1).ToString("yyyy-MM-dd"),
                registrationExpiryDate = today.AddYears(2).ToString("yyyy-MM-dd"),
                ownershipProofType = "OwnershipDeed"
            });
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);

        var ver = 2;
        foreach (var imgType in new[] { "VehicleFrontImage", "VehicleBackImage", "VehicleSideImage", "VehiclePlateImage" })
        {
            using var form = CreateUploadForm(imgType, ver, $"{imgType}.png", "image/png", CreateValidPngBytes());
            Assert.Equal(HttpStatusCode.Created, (await driverClient.PostAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}/documents", form)).StatusCode);
            ver++;
        }
        foreach (var docType in new[] { "RegistrationCardFront", "RegistrationCardBack", "OwnershipProofDocument" })
        {
            using var form = CreateUploadForm(docType, ver, $"{docType}.pdf", "application/pdf", CreateValidPdfBytes());
            Assert.Equal(HttpStatusCode.Created, (await driverClient.PostAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}/documents", form)).StatusCode);
            ver++;
        }

        var submitResp = await driverClient.PostAsJsonAsync(
            $"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}/submit",
            new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var submitData = (await submitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitVehicleDraftResponse>>(JsonOptions))!.Data!;
        return (draftId, comboId, submitData);
    }

    [Fact]
    public async Task Vehicle_TargetOwnershipAndRoleValidation_RejectsCrossDriverAndInvalidTargets_WithoutPartialChanges()
    {
        var (driverAClient, _, profileIdA, _) = await RegisterAndLoginUserAsync("Driver", $"SecOwner DriverA {Guid.NewGuid():N}");
        var (driverBClient, _, profileIdB, _) = await RegisterAndLoginUserAsync("Driver", $"SecOwner DriverB {Guid.NewGuid():N}");
        var reviewerClient = await CreateReviewerClientAsync();

        // Driver A creates & gets an approved VehicleIntegrated AND an approved Tractor+Trailer combination
        var (_, _, intSubmitA) = await CompleteAndSubmitVehicleDraftHttpAsync(driverAClient, "VehicleIntegrated");
        await ClaimAndApproveAsync(reviewerClient, intSubmitA.VerificationCaseId!.Value);

        var (_, comboAId, tractorSubmitA) = await CompleteAndSubmitVehicleDraftHttpAsync(driverAClient, "VehicleTractor");
        var (_, _, trailerSubmitA) = await CompleteAndSubmitVehicleDraftHttpAsync(
            driverAClient, "VehicleTrailer", targetCombinationId: comboAId);
        await ClaimAndApproveAsync(reviewerClient, tractorSubmitA.VerificationCaseId!.Value);
        await ClaimAndApproveAsync(reviewerClient, trailerSubmitA.VerificationCaseId!.Value);

        var compatRespA = await reviewerClient.PostAsJsonAsync(
            $"/api/administration/vehicle-combinations/{comboAId!.Value}/compatibility",
            new RecordCombinationCompatibilityRequest(true, "Approved Combo A"));
        Assert.Equal(HttpStatusCode.OK, compatRespA.StatusCode);

        // Create a second active combination for Driver A so we can test cross-combination TargetVehicleId mismatch
        var (_, comboA2Id, tractor2SubmitA) = await CompleteAndSubmitVehicleDraftHttpAsync(driverAClient, "VehicleTractor");
        var (_, _, trailer2SubmitA) = await CompleteAndSubmitVehicleDraftHttpAsync(
            driverAClient, "VehicleTrailer", targetCombinationId: comboA2Id);
        await ClaimAndApproveAsync(reviewerClient, tractor2SubmitA.VerificationCaseId!.Value);
        await ClaimAndApproveAsync(reviewerClient, trailer2SubmitA.VerificationCaseId!.Value);
        Assert.Equal(HttpStatusCode.OK, (await reviewerClient.PostAsJsonAsync(
            $"/api/administration/vehicle-combinations/{comboA2Id!.Value}/compatibility",
            new RecordCombinationCompatibilityRequest(true, "Approved Combo A2"))).StatusCode);

        var vehiclesAResp = await driverAClient.GetAsync("/api/transport-resources/drivers/me/vehicles");
        Assert.Equal(HttpStatusCode.OK, vehiclesAResp.StatusCode);
        var overviewA = (await vehiclesAResp.Content.ReadFromJsonAsync<ApiResponse<DriverVehiclesOverviewDto>>(JsonOptions))!.Data!;

        var integratedA = overviewA.Vehicles.First(v => v.UnitRole == VehicleUnitRole.Integrated && v.IsActive);
        var comboA1 = overviewA.Combinations.First(c => c.Id == comboAId!.Value);
        var comboA2 = overviewA.Combinations.First(c => c.Id == comboA2Id!.Value);
        var tractorA1 = overviewA.Vehicles.First(v => v.Id == comboA1.TractorVehicleId);
        var trailerA1 = overviewA.Vehicles.First(v => v.Id == comboA1.TrailerVehicleId);
        var tractorA2 = overviewA.Vehicles.First(v => v.Id == comboA2.TractorVehicleId);

        int driverBDraftsBefore;
        int driverBCombosBefore;
        int driverADraftsBefore;
        int driverACombosBefore;
        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            driverBDraftsBefore = await trDb.VehicleDrafts.CountAsync(d => d.OwnerUserProfileId == profileIdB);
            driverBCombosBefore = await trDb.VehicleCombinations.CountAsync(c => c.OwnerUserProfileId == profileIdB);
            driverADraftsBefore = await trDb.VehicleDrafts.CountAsync(d => d.OwnerUserProfileId == profileIdA);
            driverACombosBefore = await trDb.VehicleCombinations.CountAsync(c => c.OwnerUserProfileId == profileIdA);
        }

        // 1. Cross-driver TargetVehicleId attempts by Driver B (Integrated, Tractor, Trailer) -> 404
        Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleIntegrated", targetVehicleId = integratedA.Id })).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTractor", targetVehicleId = tractorA1.Id })).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTrailer", targetVehicleId = trailerA1.Id })).StatusCode);

        // 2. Cross-driver TargetCombinationId by Driver B (without AND with TargetVehicleId) -> 404
        Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTrailer", targetCombinationId = comboA1.Id })).StatusCode);

        Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTractor", targetVehicleId = tractorA1.Id, targetCombinationId = comboA1.Id })).StatusCode);

        // 3. Reject TargetCombinationId on VehicleIntegrated -> 400
        Assert.Equal(HttpStatusCode.BadRequest, (await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleIntegrated", targetCombinationId = comboA1.Id })).StatusCode);

        // 4. Reject mismatched VehicleUnitRole -> 400
        Assert.Equal(HttpStatusCode.BadRequest, (await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleIntegrated", targetVehicleId = tractorA1.Id })).StatusCode);

        Assert.Equal(HttpStatusCode.BadRequest, (await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTractor", targetVehicleId = integratedA.Id, targetCombinationId = comboA1.Id })).StatusCode);

        Assert.Equal(HttpStatusCode.BadRequest, (await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTractor", targetVehicleId = trailerA1.Id, targetCombinationId = comboA1.Id })).StatusCode);

        Assert.Equal(HttpStatusCode.BadRequest, (await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTrailer", targetVehicleId = tractorA1.Id, targetCombinationId = comboA1.Id })).StatusCode);

        // 5. Reject TargetVehicleId belonging to a different combination of same driver -> 400
        Assert.Equal(HttpStatusCode.BadRequest, (await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTractor", targetVehicleId = tractorA2.Id, targetCombinationId = comboA1.Id })).StatusCode);

        // 6. Reject invalid partial replacements:
        //    (a) Tractor/Trailer replacement with TargetVehicleId but missing TargetCombinationId -> 400
        Assert.Equal(HttpStatusCode.BadRequest, (await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTractor", targetVehicleId = tractorA1.Id })).StatusCode);

        //    (b) Modifying an active/promoted combination with TargetCombinationId without TargetVehicleId -> 400
        Assert.Equal(HttpStatusCode.BadRequest, (await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleTractor", targetCombinationId = comboA1.Id })).StatusCode);

        // 10. Verify zero partial VehicleDraft or VehicleCombination rows were persisted by any rejected call
        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            Assert.Equal(driverBDraftsBefore, await trDb.VehicleDrafts.CountAsync(d => d.OwnerUserProfileId == profileIdB));
            Assert.Equal(driverBCombosBefore, await trDb.VehicleCombinations.CountAsync(c => c.OwnerUserProfileId == profileIdB));
            Assert.Equal(driverADraftsBefore, await trDb.VehicleDrafts.CountAsync(d => d.OwnerUserProfileId == profileIdA));
            Assert.Equal(driverACombosBefore, await trDb.VehicleCombinations.CountAsync(c => c.OwnerUserProfileId == profileIdA));

            // Victim vehicles and combinations remain intact
            var freshIntA = await trDb.Vehicles.AsNoTracking().FirstAsync(v => v.Id == integratedA.Id);
            var freshComboA1 = await trDb.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == comboA1.Id);
            Assert.True(freshIntA.IsActive);
            Assert.Null(freshIntA.ReplacedByVehicleId);
            Assert.True(freshComboA1.IsActive);
            Assert.Equal(tractorA1.Id, freshComboA1.TractorVehicleId);
            Assert.Equal(trailerA1.Id, freshComboA1.TrailerVehicleId);
        }

        // 7 & 8. Verify legitimate Tractor+Trailer initial flow AND valid Partial Replacement via HTTP still succeed
        var (_, _, partialTractorSub) = await CompleteAndSubmitVehicleDraftHttpAsync(
            driverAClient,
            "VehicleTractor",
            targetVehicleId: tractorA1.Id,
            targetCombinationId: comboA1.Id);

        var newComboId = partialTractorSub.VehicleCombinationId!.Value;
        Assert.NotEqual(comboA1.Id, newComboId);

        await ClaimAndApproveAsync(reviewerClient, partialTractorSub.VerificationCaseId!.Value);

        // Before compatibility decision on C_new, C_old stays active and C_new stays inactive
        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            Assert.True((await trDb.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == comboA1.Id)).IsActive);
            Assert.False((await trDb.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == newComboId)).IsActive);
        }

        var partialCompatResp = await reviewerClient.PostAsJsonAsync(
            $"/api/administration/vehicle-combinations/{newComboId}/compatibility",
            new RecordCombinationCompatibilityRequest(true, "Replacement tractor compatible"));
        Assert.Equal(HttpStatusCode.OK, partialCompatResp.StatusCode);

        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var oldComboAfter = await trDb.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == comboA1.Id);
            var newComboAfter = await trDb.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == newComboId);
            Assert.False(oldComboAfter.IsActive);
            Assert.Equal(newComboId, oldComboAfter.ReplacedByCombinationId);
            Assert.True(newComboAfter.IsActive);
            Assert.Equal(comboA1.Id, newComboAfter.ReplacedCombinationId);
            Assert.Equal(trailerA1.Id, newComboAfter.TrailerVehicleId);
            Assert.Equal(2, newComboAfter.OfficialVersion);
        }
    }

    [Fact]
    public async Task PromotionAndCompatibilityCoordinators_RejectCrossOwnerTamperedTargets_WithoutPartialMutations()
    {
        var (driverAClient, _, profileIdA, _) = await RegisterAndLoginUserAsync("Driver", $"PromoGuard DriverA {Guid.NewGuid():N}");
        var (driverBClient, userIdB, profileIdB, _) = await RegisterAndLoginUserAsync("Driver", $"PromoGuard DriverB {Guid.NewGuid():N}");
        var reviewerClient = await CreateReviewerClientAsync();

        // Driver A owns an active Integrated vehicle and an active Tractor+Trailer combination
        var (_, _, intSubA) = await CompleteAndSubmitVehicleDraftHttpAsync(driverAClient, "VehicleIntegrated");
        await ClaimAndApproveAsync(reviewerClient, intSubA.VerificationCaseId!.Value);

        var (_, comboAId, tracSubA) = await CompleteAndSubmitVehicleDraftHttpAsync(driverAClient, "VehicleTractor");
        var (_, _, trlSubA) = await CompleteAndSubmitVehicleDraftHttpAsync(driverAClient, "VehicleTrailer", targetCombinationId: comboAId);
        await ClaimAndApproveAsync(reviewerClient, tracSubA.VerificationCaseId!.Value);
        await ClaimAndApproveAsync(reviewerClient, trlSubA.VerificationCaseId!.Value);
        Assert.Equal(HttpStatusCode.OK, (await reviewerClient.PostAsJsonAsync(
            $"/api/administration/vehicle-combinations/{comboAId!.Value}/compatibility",
            new RecordCombinationCompatibilityRequest(true, "Driver A Combo"))).StatusCode);

        // Driver B submits two clean drafts via HTTP (one Integrated, one Tractor)
        var (draftBIntId, _, subBInt) = await CompleteAndSubmitVehicleDraftHttpAsync(driverBClient, "VehicleIntegrated");
        var (draftBTracId, comboBId, subBTrac) = await CompleteAndSubmitVehicleDraftHttpAsync(driverBClient, "VehicleTractor");

        Guid victimIntId;
        Guid victimTractorId;
        Guid victimTrailerId;
        int driverBVehiclesBefore;
        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var promo = scope.ServiceProvider.GetRequiredService<IVehiclePromotionCoordinator>();
            var compat = scope.ServiceProvider.GetRequiredService<IVehicleCombinationCompatibilityCoordinator>();

            var victimInt = await trDb.Vehicles.AsNoTracking().FirstAsync(v => v.OwnerUserProfileId == profileIdA && v.UnitRole == VehicleUnitRole.Integrated);
            var victimCombo = await trDb.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == comboAId!.Value);
            victimIntId = victimInt.Id;
            victimTractorId = victimCombo.TractorVehicleId;
            victimTrailerId = victimCombo.TrailerVehicleId;
            driverBVehiclesBefore = await trDb.Vehicles.CountAsync(v => v.OwnerUserProfileId == profileIdB);

            // Simulate tampered persisted TargetVehicleId on Driver B's submitted Integrated draft pointing to Driver A's active vehicle
            var draftBInt = await trDb.VehicleDrafts.FirstAsync(d => d.Id == draftBIntId);
            draftBInt.TargetVehicleId = victimIntId;
            await trDb.SaveChangesAsync();

            var promoIntRes = await promo.PromoteVehicleAsync(new PromotionExecutionRequest(
                Guid.NewGuid(), subBInt.RequestId, userIdB, Guid.NewGuid(), "Tampered test", DateTimeOffset.UtcNow));
            Assert.False(promoIntRes.Succeeded);
            Assert.Equal(PromotionFailureReason.InvalidState, promoIntRes.FailureReason);

            // Simulate tampered persisted VehicleCombinationId on Driver B's Tractor request pointing to Driver A's combination
            var reqBTrac = await trDb.VehicleVerificationRequests.FirstAsync(r => r.Id == subBTrac.RequestId);
            reqBTrac.VehicleCombinationId = comboAId!.Value;
            await trDb.SaveChangesAsync();

            var promoTracRes = await promo.PromoteVehicleAsync(new PromotionExecutionRequest(
                Guid.NewGuid(), subBTrac.RequestId, userIdB, Guid.NewGuid(), "Tampered combo test", DateTimeOffset.UtcNow));
            Assert.False(promoTracRes.Succeeded);
            Assert.Equal(PromotionFailureReason.InvalidState, promoTracRes.FailureReason);

            // Also verify VehicleCombinationCompatibilityCoordinator rejects mismatched owner combination parts
            var mixedCombo = new VehicleCombination
            {
                Id = Guid.NewGuid(),
                OwnerUserProfileId = profileIdB,
                TractorVehicleId = victimTractorId, // owned by Driver A!
                TrailerVehicleId = victimTrailerId, // owned by Driver A!
                CompatibilityStatus = VehicleCombinationCompatibilityStatus.PendingReview,
                IsActive = false,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            trDb.VehicleCombinations.Add(mixedCombo);
            await trDb.SaveChangesAsync();

            var compatRes = await compat.RecordCompatibilityDecisionAsync(new VehicleCombinationCompatibilityRequest(
                mixedCombo.Id, true, Guid.NewGuid(), "Tampered parts", DateTimeOffset.UtcNow));
            Assert.False(compatRes.Succeeded);
            Assert.False(compatRes.IsCombinationActivated);

            var freshMixedCombo = await trDb.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == mixedCombo.Id);
            Assert.False(freshMixedCombo.IsActive);
            Assert.Equal(VehicleCombinationCompatibilityStatus.PendingReview, freshMixedCombo.CompatibilityStatus);
        }

        // Assert zero side effects on Driver A's vehicles/combination and zero partial promotion for Driver B
        using (var verifyScope = _factory.Services.CreateScope())
        {
            var trDb = verifyScope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();

            var freshVictimInt = await trDb.Vehicles.AsNoTracking().FirstAsync(v => v.Id == victimIntId);
            var freshVictimCombo = await trDb.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == comboAId!.Value);
            Assert.True(freshVictimInt.IsActive);
            Assert.Null(freshVictimInt.ReplacedByVehicleId);
            Assert.True(freshVictimCombo.IsActive);
            Assert.Equal(victimTractorId, freshVictimCombo.TractorVehicleId);
            Assert.Equal(victimTrailerId, freshVictimCombo.TrailerVehicleId);

            var freshReqBInt = await trDb.VehicleVerificationRequests.AsNoTracking().FirstAsync(r => r.Id == subBInt.RequestId);
            var freshDraftBInt = await trDb.VehicleDrafts.AsNoTracking().FirstAsync(d => d.Id == draftBIntId);
            var freshReqBTrac = await trDb.VehicleVerificationRequests.AsNoTracking().FirstAsync(r => r.Id == subBTrac.RequestId);
            var freshDraftBTrac = await trDb.VehicleDrafts.AsNoTracking().FirstAsync(d => d.Id == draftBTracId);
            var freshComboB = await trDb.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == comboBId!.Value);

            Assert.Equal("Submitted", freshReqBInt.RequestStatus);
            Assert.Equal("Submitted", freshDraftBInt.DraftStatus);
            Assert.Equal("Submitted", freshReqBTrac.RequestStatus);
            Assert.Equal("Submitted", freshDraftBTrac.DraftStatus);
            Assert.Equal(Guid.Empty, freshComboB.TractorVehicleId);
            Assert.Equal(driverBVehiclesBefore, await trDb.Vehicles.CountAsync(v => v.OwnerUserProfileId == profileIdB));
        }
    }

    [Fact]
    public async Task DriverLicense_And_Identity_DocumentIsolation_HttpEndToEnd()
    {
        var (driverClient, _, profileId, _) = await RegisterAndLoginUserAsync("Driver", $"HttpDocIso Driver {Guid.NewGuid():N}");

        // 1. Upload LicenseFrontImage through Driver License endpoint -> atomic EditVersion 1 -> 2
        Guid licenseDocId;
        using (var form = CreateUploadForm("LicenseFrontImage", 1, "license-front.png", "image/png", CreateValidPngBytes()))
        {
            var upResp = await driverClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", form);
            Assert.Equal(HttpStatusCode.Created, upResp.StatusCode);
            var docPayload = (await upResp.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!;
            licenseDocId = docPayload.DocumentId;
        }

        var licAfterUp = (await (await driverClient.GetAsync("/api/user-management/drivers/me/draft/license"))
            .Content.ReadFromJsonAsync<ApiResponse<DriverLicenseDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(2, licAfterUp.EditVersion);
        Assert.Single(licAfterUp.Documents);

        // 2. Identity draft endpoints must not see, accept, replace, stream, or delete the license document
        var idDraftResp = await driverClient.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, idDraftResp.StatusCode);
        var idDraft = (await idDraftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(1, idDraft.EditVersion);
        Assert.DoesNotContain(idDraft.Documents, d => d.DocumentId == licenseDocId || d.DocumentType == "LicenseFrontImage");

        using (var rejectedForm = CreateUploadForm("LicenseFrontImage", 1, "hack.png", "image/png", CreateValidPngBytes()))
        {
            var rejectedResp = await driverClient.PostAsync("/api/user-management/profiles/me/draft/documents", rejectedForm);
            Assert.Equal(HttpStatusCode.BadRequest, rejectedResp.StatusCode);
        }

        using (var replaceForm = CreateUploadForm("LicenseFrontImage", 1, "replace.png", "image/png", CreateValidPngBytes()))
        {
            var replaceResp = await driverClient.PutAsync($"/api/user-management/profiles/me/draft/documents/{licenseDocId}", replaceForm);
            Assert.Equal(HttpStatusCode.NotFound, replaceResp.StatusCode);
        }

        Assert.Equal(HttpStatusCode.NotFound, (await driverClient.DeleteAsync($"/api/user-management/profiles/me/draft/documents/{licenseDocId}?expectedEditVersion=1")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await driverClient.GetAsync($"/api/user-management/profiles/me/draft/documents/{licenseDocId}/stream")).StatusCode);

        // 3. General document storage endpoints must not see, upload, download, or delete license docs
        using (var genForm = new MultipartFormDataContent())
        {
            var fileContent = new ByteArrayContent(CreateValidPngBytes());
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            genForm.Add(fileContent, "file", "back.png");
            genForm.Add(new StringContent("LicenseBackImage"), "documentType");
            Assert.Equal(HttpStatusCode.BadRequest, (await driverClient.PostAsync("/api/user-management/documents/upload", genForm)).StatusCode);
        }

        var genList = (await (await driverClient.GetAsync("/api/user-management/documents/me"))
            .Content.ReadFromJsonAsync<ApiResponse<IReadOnlyList<ProfileDocumentDto>>>(JsonOptions))!.Data!;
        Assert.DoesNotContain(genList, d => d.Id == licenseDocId || d.DocumentType == "LicenseFrontImage");
        Assert.Equal(HttpStatusCode.NotFound, (await driverClient.GetAsync($"/api/user-management/documents/{licenseDocId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await driverClient.DeleteAsync($"/api/user-management/documents/{licenseDocId}")).StatusCode);

        // 4. Stale expectedEditVersion on License upload is rejected atomically (409) without changing EditVersion or doc
        using (var staleForm = CreateUploadForm("LicenseFrontImage", 1, "stale.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Conflict, (await driverClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", staleForm)).StatusCode);
        }

        var licAfterIsolation = (await (await driverClient.GetAsync("/api/user-management/drivers/me/draft/license"))
            .Content.ReadFromJsonAsync<ApiResponse<DriverLicenseDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(profileId, licAfterIsolation.UserProfileId);
        Assert.Equal(2, licAfterIsolation.EditVersion);
        Assert.Single(licAfterIsolation.Documents);
        Assert.Equal(licenseDocId, licAfterIsolation.Documents[0].DocumentId);

        // 5. Duplicate POST returns 409 DOCUMENT_ALREADY_EXISTS; replacing via PUT with current expectedEditVersion=2 succeeds -> EditVersion 3
        using (var duplicatePost = CreateUploadForm("LicenseFrontImage", 2, "dup.png", "image/png", CreateValidPngBytes()))
        {
            var dupResp = await driverClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", duplicatePost);
            Assert.Equal(HttpStatusCode.Conflict, dupResp.StatusCode);
            Assert.Contains("DOCUMENT_ALREADY_EXISTS", await dupResp.Content.ReadAsStringAsync());
        }

        using (var validReplace = CreateReplaceForm(2, "license-front-v2.png", "image/png", CreateValidPngBytes()))
        {
            var okResp = await driverClient.PutAsync($"/api/user-management/drivers/me/draft/license/documents/{licenseDocId}", validReplace);
            Assert.Equal(HttpStatusCode.OK, okResp.StatusCode);
        }

        var licAfterReplace = (await (await driverClient.GetAsync("/api/user-management/drivers/me/draft/license"))
            .Content.ReadFromJsonAsync<ApiResponse<DriverLicenseDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(3, licAfterReplace.EditVersion);
        Assert.Single(licAfterReplace.Documents);
        Assert.NotEqual(licenseDocId, licAfterReplace.Documents[0].DocumentId);
        Assert.Equal("license-front-v2.png", licAfterReplace.Documents[0].FileName);
    }

    [Fact]
    public async Task Phase3_DriverLicense_FullDocumentCrud_Preview_Range_Pdf_AndStateGuards_HttpEndToEnd()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var (customerClient, _, _, _) = await RegisterAndLoginUserAsync("Customer", $"Ph3 Cust {Guid.NewGuid():N}");
        var (driverAClient, userIdA, profileIdA, _) = await RegisterAndLoginUserAsync("Driver", $"Ph3 DriverA {Guid.NewGuid():N}");
        var (driverBClient, _, _, _) = await RegisterAndLoginUserAsync("Driver", $"Ph3 DriverB {Guid.NewGuid():N}");
        var reviewerClient = await CreateReviewerClientAsync();

        // 1. Auth & Role guards on new PUT / DELETE / stream routes
        var dummyDocId = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.Unauthorized, (await _factory.CreateClient().GetAsync($"/api/user-management/drivers/me/draft/license/documents/{dummyDocId}/stream")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.DeleteAsync($"/api/user-management/drivers/me/draft/license/documents/{dummyDocId}?expectedEditVersion=1")).StatusCode);

        // 2. Mandatory expectedEditVersion validation (0 or missing -> 400 EXPECTED_EDIT_VERSION_REQUIRED)
        using (var noVerPost = new MultipartFormDataContent())
        {
            var fc = new ByteArrayContent(CreateValidPngBytes());
            fc.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            noVerPost.Add(fc, "file", "f.png");
            noVerPost.Add(new StringContent("LicenseFrontImage"), "documentType");
            var r = await driverAClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", noVerPost);
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.Contains("EXPECTED_EDIT_VERSION_REQUIRED", await r.Content.ReadAsStringAsync());
        }
        Assert.Equal(HttpStatusCode.BadRequest, (await driverAClient.DeleteAsync($"/api/user-management/drivers/me/draft/license/documents/{dummyDocId}")).StatusCode);

        // 3. POST LicenseFrontImage & duplicate POST -> 409 DOCUMENT_ALREADY_EXISTS
        var pngBytes1 = CreateValidPngBytes();
        Guid frontDoc1Id;
        using (var form = CreateUploadForm("LicenseFrontImage", 1, "front1.png", "image/png", pngBytes1))
        {
            var up = await driverAClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", form);
            Assert.Equal(HttpStatusCode.Created, up.StatusCode);
            frontDoc1Id = (await up.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!.DocumentId;
        }
        using (var dupForm = CreateUploadForm("LicenseFrontImage", 2, "dup.png", "image/png", pngBytes1))
        {
            var dup = await driverAClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", dupForm);
            Assert.Equal(HttpStatusCode.Conflict, dup.StatusCode);
            Assert.Contains("DOCUMENT_ALREADY_EXISTS", await dup.Content.ReadAsStringAsync());
        }

        // 4. Stale expectedEditVersion on PUT & DELETE + cross-driver IDOR isolation
        using (var stalePut = CreateReplaceForm(1, "stale.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Conflict, (await driverAClient.PutAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc1Id}", stalePut)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Conflict, (await driverAClient.DeleteAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc1Id}?expectedEditVersion=1")).StatusCode);

        using (var crossPut = CreateReplaceForm(1, "evil.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.PutAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc1Id}", crossPut)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.DeleteAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc1Id}?expectedEditVersion=1")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await driverBClient.GetAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc1Id}/stream")).StatusCode);

        // 5. PUT replacement succeeds (EditVersion 2 -> 3) and GET stream previews image + download=true + Range 206 + Cache-Control
        var pngBytes2 = CreateValidPngBytes();
        Guid frontDoc2Id;
        using (var replaceForm = CreateReplaceForm(2, "front2.png", "image/png", pngBytes2))
        {
            var putResp = await driverAClient.PutAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc1Id}", replaceForm);
            Assert.Equal(HttpStatusCode.OK, putResp.StatusCode);
            frontDoc2Id = (await putResp.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!.DocumentId;
            Assert.NotEqual(frontDoc1Id, frontDoc2Id);
        }

        // Preview inline image
        var streamResp = await driverAClient.GetAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc2Id}/stream");
        Assert.Equal(HttpStatusCode.OK, streamResp.StatusCode);
        Assert.Equal("image/png", streamResp.Content.Headers.ContentType?.MediaType);
        Assert.True(streamResp.Headers.CacheControl?.Private == true && streamResp.Headers.CacheControl?.NoStore == true);
        Assert.Null(streamResp.Content.Headers.ContentDisposition);
        var streamedBytes = await streamResp.Content.ReadAsByteArrayAsync();
        Assert.Equal(pngBytes2, streamedBytes);

        // Preview download=true -> Content-Disposition attachment + Cache-Control
        var dlResp = await driverAClient.GetAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc2Id}/stream?download=true");
        Assert.Equal(HttpStatusCode.OK, dlResp.StatusCode);
        Assert.True(dlResp.Headers.CacheControl?.Private == true && dlResp.Headers.CacheControl?.NoStore == true);
        Assert.Equal("attachment", dlResp.Content.Headers.ContentDisposition?.DispositionType);
        Assert.Contains("front2.png", dlResp.Content.Headers.ContentDisposition?.FileNameStar ?? dlResp.Content.Headers.ContentDisposition?.FileName ?? string.Empty);

        // Range request -> 206 PartialContent
        using (var rangeReq = new HttpRequestMessage(HttpMethod.Get, $"/api/user-management/drivers/me/draft/license/documents/{frontDoc2Id}/stream"))
        {
            rangeReq.Headers.Range = new RangeHeaderValue(0, 15);
            var rangeResp = await driverAClient.SendAsync(rangeReq);
            Assert.Equal(HttpStatusCode.PartialContent, rangeResp.StatusCode);
            Assert.True(rangeResp.Headers.CacheControl?.Private == true && rangeResp.Headers.CacheControl?.NoStore == true);
            Assert.Equal(16, (await rangeResp.Content.ReadAsByteArrayAsync()).Length);
        }

        // PDF stream + Range verification on stored PDF document under Driver A's license
        var pdfBytes = Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");
        Guid pdfDocId = Guid.NewGuid();
        using (var scope = _factory.Services.CreateScope())
        {
            var storage = scope.ServiceProvider.GetRequiredService<Hamoola.BuildingBlocks.Storage.IPhysicalStorageEngine>();
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            await using var pdfStream = new MemoryStream(pdfBytes);
            var temp = await storage.SaveTempFileAsync(pdfStream, "lic-doc.pdf", "application/pdf");
            var permPath = await storage.PromoteTempFileAsync(temp.TempRelativePath, "driver", ".pdf");

            userDb.ProfileDocuments.Add(new Hamoola.UserManagement.Domain.Entities.ProfileDocument
            {
                Id = pdfDocId,
                UserProfileId = profileIdA,
                DocumentType = "LicenseBackImage",
                FileName = "license-back.pdf",
                MimeType = "application/pdf",
                FileSizeBytes = pdfBytes.Length,
                StoragePath = permPath,
                Sha256Hash = temp.Sha256Hash,
                DocumentStatus = "Uploaded",
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            });
            await userDb.SaveChangesAsync();
        }

        var pdfPreview = await driverAClient.GetAsync($"/api/user-management/drivers/me/draft/license/documents/{pdfDocId}/stream");
        Assert.Equal(HttpStatusCode.OK, pdfPreview.StatusCode);
        Assert.Equal("application/pdf", pdfPreview.Content.Headers.ContentType?.MediaType);
        Assert.True(pdfPreview.Headers.CacheControl?.Private == true && pdfPreview.Headers.CacheControl?.NoStore == true);
        Assert.Equal(pdfBytes, await pdfPreview.Content.ReadAsByteArrayAsync());

        using (var pdfRangeReq = new HttpRequestMessage(HttpMethod.Get, $"/api/user-management/drivers/me/draft/license/documents/{pdfDocId}/stream"))
        {
            pdfRangeReq.Headers.Range = new RangeHeaderValue(0, 7);
            var pdfRangeResp = await driverAClient.SendAsync(pdfRangeReq);
            Assert.Equal(HttpStatusCode.PartialContent, pdfRangeResp.StatusCode);
            Assert.Equal("%PDF-1.4", Encoding.ASCII.GetString(await pdfRangeResp.Content.ReadAsByteArrayAsync()));
        }

        // Delete the seeded unreferenced PDF doc (EditVersion 3 -> 4) before continuing normal image flow
        var delPdfResp = await driverAClient.DeleteAsync($"/api/user-management/drivers/me/draft/license/documents/{pdfDocId}?expectedEditVersion=3");
        Assert.Equal(HttpStatusCode.OK, delPdfResp.StatusCode);
        var delPayload = await delPdfResp.Content.ReadFromJsonAsync<ApiResponse<bool>>(JsonOptions);
        Assert.True(delPayload!.Data);

        // 6. Frozen state: GET stream still works (200), mutations return 409 DRAFT_FROZEN
        using (var freezeScope = _factory.Services.CreateScope())
        {
            var userDb = freezeScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var licDraft = await userDb.DriverLicenseDrafts.FirstAsync(d => d.UserProfileId == profileIdA);
            licDraft.DraftStatus = "Frozen";
            await userDb.SaveChangesAsync();
        }

        Assert.Equal(HttpStatusCode.OK, (await driverAClient.GetAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc2Id}/stream")).StatusCode);
        using (var fPost = CreateUploadForm("LicenseBackImage", 4, "b.png", "image/png", CreateValidPngBytes()))
        {
            var r = await driverAClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", fPost);
            Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
            Assert.Contains("DRAFT_FROZEN", await r.Content.ReadAsStringAsync());
        }
        using (var fPut = CreateReplaceForm(4, "r.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Conflict, (await driverAClient.PutAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc2Id}", fPut)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Conflict, (await driverAClient.DeleteAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc2Id}?expectedEditVersion=4")).StatusCode);

        // Restore Draft, upload LicenseBackImage, save metadata, submit -> Submitted
        using (var unfreezeScope = _factory.Services.CreateScope())
        {
            var userDb = unfreezeScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var licDraft = await userDb.DriverLicenseDrafts.FirstAsync(d => d.UserProfileId == profileIdA);
            licDraft.DraftStatus = "Draft";
            await userDb.SaveChangesAsync();
        }

        Assert.Equal(HttpStatusCode.OK, (await driverAClient.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new
        {
            expectedEditVersion = 4,
            licenseNumber = "DL-PH3-HTTP",
            licenseType = "HeavyTransport",
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddYears(4).ToString("yyyy-MM-dd"),
            issuingAuthority = "Traffic"
        })).StatusCode);

        using (var backForm = CreateUploadForm("LicenseBackImage", 5, "back.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Created, (await driverAClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", backForm)).StatusCode);
        }

        var subResp = await driverAClient.PostAsJsonAsync("/api/user-management/drivers/me/draft/license/submit", new { expectedEditVersion = 6 });
        Assert.Equal(HttpStatusCode.OK, subResp.StatusCode);
        var case1Id = (await subResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDriverLicenseDraftResponse>>(JsonOptions))!.Data!.VerificationCaseId!.Value;

        // 7. ActionRequired: Reviewer rejects LicenseFrontImage -> Driver replaces via PUT (old preserved!) -> Resubmit -> Approve
        var claim1 = (await (await reviewerClient.PostAsync($"/api/administration/verification-cases/{case1Id}/claim", null))
            .Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!;
        var rejReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{case1Id}/decisions/reject");
        rejReq.Headers.Add("X-Claim-Id", claim1.ClaimId.ToString());
        rejReq.Content = JsonContent.Create(new RejectVerificationCaseRequest(
            "Retake front license photo",
            [new RejectionReasonInputDto(RejectionTargetType.Document, "LicenseFrontImage", "GLARE", "Glare on front", true)]));
        Assert.Equal(HttpStatusCode.OK, (await reviewerClient.SendAsync(rejReq)).StatusCode);

        using (var fixForm = CreateReplaceForm(6, "front-fixed.png", "image/png", CreateValidPngBytes()))
        {
            var fixResp = await driverAClient.PutAsync($"/api/user-management/drivers/me/draft/license/documents/{frontDoc2Id}", fixForm);
            Assert.Equal(HttpStatusCode.OK, fixResp.StatusCode);
        }

        // Verify historically referenced frontDoc2Id is preserved as Superseded on DB + disk
        using (var checkScope = _factory.Services.CreateScope())
        {
            var userDb = checkScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var storage = checkScope.ServiceProvider.GetRequiredService<Hamoola.BuildingBlocks.Storage.IPhysicalStorageEngine>();
            var oldFront = await userDb.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == frontDoc2Id);
            Assert.Equal("Superseded", oldFront.DocumentStatus);
            Assert.True(await storage.FileExistsAsync(oldFront.StoragePath));
        }

        var resubResp = await driverAClient.PostAsJsonAsync("/api/user-management/drivers/me/draft/license/submit", new { expectedEditVersion = 7 });
        Assert.Equal(HttpStatusCode.OK, resubResp.StatusCode);
        var case2Id = (await resubResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDriverLicenseDraftResponse>>(JsonOptions))!.Data!.VerificationCaseId!.Value;
        await ClaimAndApproveAsync(reviewerClient, case2Id);

        // 8. Approved state: SaveDraft + document mutations blocked (409 DRAFT_APPROVED), DraftStatus stays Approved
        var saveApprovedResp = await driverAClient.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new
        {
            expectedEditVersion = 7,
            licenseNumber = "DL-TAMPER"
        });
        Assert.Equal(HttpStatusCode.Conflict, saveApprovedResp.StatusCode);
        Assert.Contains("DRAFT_APPROVED", await saveApprovedResp.Content.ReadAsStringAsync());

        var licAfterApproved = (await (await driverAClient.GetAsync("/api/user-management/drivers/me/draft/license"))
            .Content.ReadFromJsonAsync<ApiResponse<DriverLicenseDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal("Approved", licAfterApproved.DraftStatus);
        Assert.Equal("DL-PH3-HTTP", licAfterApproved.LicenseNumber);
        Assert.Equal(7, licAfterApproved.EditVersion);

        var activeFrontId = licAfterApproved.Documents.First(d => d.DocumentType == "LicenseFrontImage").DocumentId;
        Assert.Equal(HttpStatusCode.Conflict, (await driverAClient.DeleteAsync($"/api/user-management/drivers/me/draft/license/documents/{activeFrontId}?expectedEditVersion=7")).StatusCode);
        using (var appPut = CreateReplaceForm(7, "tamper.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Conflict, (await driverAClient.PutAsync($"/api/user-management/drivers/me/draft/license/documents/{activeFrontId}", appPut)).StatusCode);
        }
    }

    private static MultipartFormDataContent CreateReplaceForm(
        int expectedEditVersion,
        string fileName,
        string mediaType,
        byte[] bytes)
    {
        var form = new MultipartFormDataContent();
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = new MediaTypeHeaderValue(mediaType);
        form.Add(content, "file", fileName);
        form.Add(new StringContent(expectedEditVersion.ToString()), "expectedEditVersion");
        return form;
    }
}

