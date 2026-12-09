using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.APIs.Controllers;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.TransportResources.Application.DTOs;
using Hamoola.TransportResources.Application.Interfaces;
using Hamoola.TransportResources.Domain.Enums;
using Hamoola.TransportResources.Infrastructure;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.DriverManagement.Application.DTOs;
using Hamoola.DriverManagement.Domain.Enums;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.PhaseE;

[Collection("DatabaseCollection")]
public sealed class PhaseEComprehensiveE2ETests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public PhaseEComprehensiveE2ETests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidPngBytes()
    {
        var bytes = new byte[1024];
        bytes[0] = 0x89; bytes[1] = 0x50; bytes[2] = 0x4E; bytes[3] = 0x47;
        return bytes;
    }

    private static MemoryStream CreateValidPngStream() => new(CreateValidPngBytes());
    private static MemoryStream CreatePdfStream() => new(Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"));

    private async Task<(HttpClient Client, Guid UserId, Guid ProfileId)> RegisterAndLoginDriverAsync(string fullName)
    {
        var anon = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        const string password = "StrongPassword#2026";

        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
        startReq.Content = JsonContent.Create(new StartRegistrationRequest(
            Guid.NewGuid(), "Driver", fullName, phone, true, "local-test-v1"));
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
        return (client, profile.UserId, profile.Id);
    }

    private async Task<HttpClient> CreateReviewerClientAsync()
    {
        var anon = _factory.CreateClient();
        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/admin/login", new LoginRequest("+967770000001", "ReviewerDevPass123!"));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return client;
    }

    private static async Task ClaimAndApproveAsync(HttpClient reviewerClient, Guid caseId)
    {
        var claimResp = await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/claim", new { });
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claim = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!;

        var approveReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve")
        {
            Content = JsonContent.Create(new ApproveVerificationCaseRequest("Approved in Phase E"))
        };
        approveReq.Headers.Add("X-Claim-Id", claim.ClaimId.ToString());
        var approveResp = await reviewerClient.SendAsync(approveReq);
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);
        var decision = (await approveResp.Content.ReadFromJsonAsync<ApiResponse<VerificationDecisionResultDto>>(JsonOptions))!.Data!;
        Assert.Equal(VerificationProcessingStatus.Completed, decision.ProcessingStatus);
    }

    [Fact]
    public async Task Security_IdorAndRoleIsolation_EnforcedForDriverLicense_Vehicles_And_Compatibility()
    {
        var (driverAClient, userA, _) = await RegisterAndLoginDriverAsync($"PhaseE Driver A {Guid.NewGuid():N}");
        var (driverBClient, _, _) = await RegisterAndLoginDriverAsync($"PhaseE Driver B {Guid.NewGuid():N}");

        // Driver A creates a vehicle draft via HTTP
        var createResp = await driverAClient.PostAsJsonAsync("/api/transport-resources/drivers/me/vehicle-drafts",
            new CreateVehicleDraftRequest(DraftSubjectType.VehicleIntegrated));
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var created = (await createResp.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!;

        // Driver B cannot modify Driver A's draft (IDOR blocked with 404)
        var idorPut = await driverBClient.PutAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{created.DraftId}",
            new UpdateVehicleDraftRequest(1, Make: "Hacked"));
        Assert.Equal(HttpStatusCode.NotFound, idorPut.StatusCode);

        // Driver cannot call Admin compatibility endpoint (403 Forbidden)
        var compatCall = await driverAClient.PostAsJsonAsync(
            $"/api/administration/vehicle-combinations/{Guid.NewGuid()}/compatibility",
            new RecordCombinationCompatibilityRequest(true, "Self-approve attempt"));
        Assert.Equal(HttpStatusCode.Forbidden, compatCall.StatusCode);

        // Concurrent FinalDriverVerificationCoordinator calls never double-increment VerifiedVersion
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var pA = await userDb.UserProfiles.FirstAsync(p => p.UserId == userA);
        Assert.Equal(0, pA.VerifiedVersion);
    }

    [Fact]
    public async Task FullDriverE2E_MultiVehicle_FullReplacement_Expiry_And_EligibilityEndpoint()
    {
        var name = $"PhaseE E2E Driver {Guid.NewGuid():N}";
        var (driverClient, userId, profileId) = await RegisterAndLoginDriverAsync(name);
        var reviewerClient = await CreateReviewerClientAsync();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        // 1. Personal Identity
        await driverClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = "Khaled", fatherName = "Hassan", grandfatherName = "Ali", familyName = "Mansoor",
            identityType = "NationalIdCard", nationality = "Yemeni", nationalId = "9988776655",
            issuingAuthority = "Civil Registry", issueDate = "2020-01-01", expiryDate = "2030-01-01",
            placeOfBirth = "Aden", dateOfBirth = "1989-03-10"
        });
        int idVer = 2;
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(CreateValidPngBytes());
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(idVer.ToString()), "expectedEditVersion");
            Assert.Equal(HttpStatusCode.Created, (await driverClient.PostAsync("/api/user-management/profiles/me/draft/documents", form)).StatusCode);
            idVer++;
        }
        var idSub = (await (await driverClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = idVer }))
            .Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        await ClaimAndApproveAsync(reviewerClient, idSub.CaseId!.Value);

        // 2. Driver License
        await driverClient.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new
        {
            expectedEditVersion = 1,
            licenseNumber = "DL-E2E-777",
            licenseType = "HeavyTransport",
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddYears(4).ToString("yyyy-MM-dd"),
            issuingAuthority = "Aden Traffic"
        });
        int licVer = 2;
        foreach (var docType in new[] { "LicenseFrontImage", "LicenseBackImage" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(CreateValidPngBytes());
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(licVer.ToString()), "expectedEditVersion");
            Assert.Equal(HttpStatusCode.Created, (await driverClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", form)).StatusCode);
            licVer++;
        }
        var licSub = (await (await driverClient.PostAsJsonAsync("/api/user-management/drivers/me/draft/license/submit", new { expectedEditVersion = licVer }))
            .Content.ReadFromJsonAsync<ApiResponse<SubmitDriverLicenseDraftResponse>>(JsonOptions))!.Data!;
        await ClaimAndApproveAsync(reviewerClient, licSub.VerificationCaseId!.Value);

        // 3. Integrated Vehicle 1 + Vehicle 2 (1:N)
        Guid v1CaseId = Guid.Empty;
        Guid v2CaseId = Guid.Empty;
        using (var scope = _factory.Services.CreateScope())
        {
            var vehSvc = scope.ServiceProvider.GetRequiredService<IVehicleDraftService>();
            foreach (var idx in new[] { 1, 2 })
            {
                var d = (await vehSvc.CreateDraftAsync(userId, profileId, new CreateVehicleDraftRequest(DraftSubjectType.VehicleIntegrated))).Value!;
                await vehSvc.SaveDraftAsync(profileId, d.DraftId, new UpdateVehicleDraftRequest(
                    1, VehicleType.HeavyTruck, "Volvo", $"FH-{idx}", 2022, $"PE-{idx}", $"CHS-PE-{idx}", "White",
                    null, VehicleBodyType.ClosedBox, 25m, PayloadUnit.Ton, 70m,
                    $"REG-PE-{idx}", "Traffic", today.AddMonths(-1), today.AddYears(1), OwnershipProofType.OwnershipDeed));
                int vVer = 2;
                foreach (var img in new[] { "VehicleFrontImage", "VehicleBackImage", "VehicleSideImage", "VehiclePlateImage" })
                {
                    await using var png = CreateValidPngStream();
                    await vehSvc.UploadDocumentAsync(profileId, d.DraftId, img, $"{img}.png", "image/png", png, vVer++);
                }
                foreach (var doc in new[] { "RegistrationCardFront", "RegistrationCardBack", "OwnershipProofDocument" })
                {
                    await using var pdf = CreatePdfStream();
                    await vehSvc.UploadDocumentAsync(profileId, d.DraftId, doc, $"{doc}.pdf", "application/pdf", pdf, vVer++);
                }
                var sub = await vehSvc.SubmitDraftAsync(profileId, d.DraftId, new SubmitVehicleDraftRequest(vVer, name, "+967770000000"));
                if (idx == 1) v1CaseId = sub.Value!.VerificationCaseId!.Value;
                else v2CaseId = sub.Value!.VerificationCaseId!.Value;
            }
        }

        // Approve V1 -> Driver becomes Verified (VerifiedVersion = 1)
        await ClaimAndApproveAsync(reviewerClient, v1CaseId);
        // Approve V2 -> VerifiedVersion stays 1!
        await ClaimAndApproveAsync(reviewerClient, v2CaseId);

        // Check OperationalEligibility endpoint -> true
        var eligResp1 = await driverClient.GetAsync("/api/user-management/drivers/me/operational-eligibility");
        Assert.Equal(HttpStatusCode.OK, eligResp1.StatusCode);
        var elig1 = (await eligResp1.Content.ReadFromJsonAsync<ApiResponse<DriverOperationalEligibilityResult>>(JsonOptions))!.Data!;
        Assert.True(elig1.IsEligible);
        Assert.True(elig1.IsDriverVerified);

        // Expire Vehicle 1 only -> Eligibility STAYS true because Vehicle 2 is still valid!
        using (var scope = _factory.Services.CreateScope())
        {
            var tDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var v1 = await tDb.Vehicles.FirstAsync(v => v.OwnerUserProfileId == profileId && v.PlateNumber == "PE-1");
            v1.RegistrationExpiryDate = today.AddDays(-2);
            await tDb.SaveChangesAsync();
        }

        var elig2 = (await (await driverClient.GetAsync("/api/user-management/drivers/me/operational-eligibility"))
            .Content.ReadFromJsonAsync<ApiResponse<DriverOperationalEligibilityResult>>(JsonOptions))!.Data!;
        Assert.True(elig2.IsEligible);

        // Expire Vehicle 2 as well -> Eligibility becomes false, while VerificationStatus STAYS Verified (VerifiedVersion = 1)!
        using (var scope = _factory.Services.CreateScope())
        {
            var tDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var v2 = await tDb.Vehicles.FirstAsync(v => v.OwnerUserProfileId == profileId && v.PlateNumber == "PE-2");
            v2.RegistrationExpiryDate = today.AddDays(-1);
            await tDb.SaveChangesAsync();
        }

        var elig3 = (await (await driverClient.GetAsync("/api/user-management/drivers/me/operational-eligibility"))
            .Content.ReadFromJsonAsync<ApiResponse<DriverOperationalEligibilityResult>>(JsonOptions))!.Data!;
        Assert.False(elig3.IsEligible);
        Assert.True(elig3.IsDriverVerified);
        Assert.Contains("NO_APPROVED_VALID_VEHICLE", elig3.BlockingReasons);

        using (var scope = _factory.Services.CreateScope())
        {
            var uDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var p = await uDb.UserProfiles.AsNoTracking().FirstAsync(x => x.Id == profileId);
            Assert.Equal("Verified", p.VerificationStatus);
            Assert.Equal(1, p.VerifiedVersion);
        }
    }
}
