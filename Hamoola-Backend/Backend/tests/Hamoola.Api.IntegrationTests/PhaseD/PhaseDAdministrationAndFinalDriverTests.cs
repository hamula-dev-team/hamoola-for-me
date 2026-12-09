using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.APIs.Controllers;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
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
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.PhaseD;

[Collection("DatabaseCollection")]
public sealed class PhaseDAdministrationAndFinalDriverTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public PhaseDAdministrationAndFinalDriverTests(PostgreSqlHamoolaWebApplicationFactory factory)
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
            Content = JsonContent.Create(new ApproveVerificationCaseRequest("Approved in Phase D"))
        };
        approveReq.Headers.Add("X-Claim-Id", claim.ClaimId.ToString());
        var approveResp = await reviewerClient.SendAsync(approveReq);
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);
        var decision = (await approveResp.Content.ReadFromJsonAsync<ApiResponse<VerificationDecisionResultDto>>(JsonOptions))!.Data!;
        Assert.Equal(VerificationProcessingStatus.Completed, decision.ProcessingStatus);
    }

    [Fact]
    public async Task DriverFinalVerification_And_OperationalEligibility_EnforceAllThreeApprovals_And_ExpiryRules()
    {
        var name = $"PhaseD Driver {Guid.NewGuid():N}";
        var (driverClient, userId, profileId) = await RegisterAndLoginDriverAsync(name);
        var reviewerClient = await CreateReviewerClientAsync();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        // 1. Personal Identity -> submit & approve (1 of 3) -> still Unverified
        await driverClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = "Salem", fatherName = "Ali", grandfatherName = "Omar", familyName = "Saleh",
            identityType = "NationalIdCard", nationality = "Yemeni", nationalId = "1122334455",
            issuingAuthority = "Civil Registry", issueDate = "2020-01-01", expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa", dateOfBirth = "1990-01-01"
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
        var idSubmit = await driverClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = idVer });
        var idSubmitData = (await idSubmit.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        await ClaimAndApproveAsync(reviewerClient, idSubmitData.CaseId!.Value);

        using (var scope = _factory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var p1 = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);
            Assert.Equal("Unverified", p1.VerificationStatus);
            Assert.Equal(0, p1.VerifiedVersion);
        }

        // 2. Driver License -> submit & approve (2 of 3) -> still Unverified
        await driverClient.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new
        {
            expectedEditVersion = 1,
            licenseNumber = "DL-PHASED-1",
            licenseType = "HeavyTransport",
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddYears(4).ToString("yyyy-MM-dd"),
            issuingAuthority = "Traffic"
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
        var licSubmit = await driverClient.PostAsJsonAsync("/api/user-management/drivers/me/draft/license/submit", new { expectedEditVersion = licVer });
        var licSubmitData = (await licSubmit.Content.ReadFromJsonAsync<ApiResponse<SubmitDriverLicenseDraftResponse>>(JsonOptions))!.Data!;
        await ClaimAndApproveAsync(reviewerClient, licSubmitData.VerificationCaseId!.Value);

        using (var scope = _factory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var p2 = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);
            Assert.Equal("Unverified", p2.VerificationStatus);
            Assert.Equal(0, p2.VerifiedVersion);
        }

        // 3. VehicleIntegrated -> submit & approve via Administration routing (3 of 3) -> Driver becomes Verified (VerifiedVersion = 1)!
        Guid vehCaseId;
        using (var scope = _factory.Services.CreateScope())
        {
            var vehSvc = scope.ServiceProvider.GetRequiredService<IVehicleDraftService>();
            var d = (await vehSvc.CreateDraftAsync(userId, profileId, new CreateVehicleDraftRequest(DraftSubjectType.VehicleIntegrated))).Value!;
            await vehSvc.SaveDraftAsync(profileId, d.DraftId, new UpdateVehicleDraftRequest(
                1, VehicleType.HeavyTruck, "Volvo", "FH", 2022, "PD-1", "CHS-PD-1", "White",
                null, VehicleBodyType.ClosedBox, 20m, PayloadUnit.Ton, 60m,
                "REG-PD-1", "Traffic", today.AddMonths(-1), today.AddYears(1), OwnershipProofType.OwnershipDeed));
            int vVer = 2;
            foreach (var img in new[] { "VehicleFrontImage", "VehicleBackImage", "VehicleSideImage", "VehiclePlateImage" })
            {
                await using var png = CreateValidPngStream();
                Assert.True((await vehSvc.UploadDocumentAsync(profileId, d.DraftId, img, $"{img}.png", "image/png", png, vVer++)).Succeeded);
            }
            foreach (var doc in new[] { "RegistrationCardFront", "RegistrationCardBack", "OwnershipProofDocument" })
            {
                await using var pdf = CreatePdfStream();
                Assert.True((await vehSvc.UploadDocumentAsync(profileId, d.DraftId, doc, $"{doc}.pdf", "application/pdf", pdf, vVer++)).Succeeded);
            }
            var subVeh = await vehSvc.SubmitDraftAsync(profileId, d.DraftId, new SubmitVehicleDraftRequest(vVer, name, "+967770000000"));
            Assert.True(subVeh.Succeeded);
            vehCaseId = subVeh.Value!.VerificationCaseId!.Value;
        }

        await ClaimAndApproveAsync(reviewerClient, vehCaseId);

        using (var scope = _factory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var eligSvc = scope.ServiceProvider.GetRequiredService<IDriverOperationalEligibilityService>();

            var p3 = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);
            Assert.Equal("Verified", p3.VerificationStatus);
            Assert.Equal(1, p3.VerifiedVersion);

            var eligOk = await eligSvc.EvaluateEligibilityAsync(profileId);
            Assert.True(eligOk.IsEligible);
            Assert.Empty(eligOk.BlockingReasons);

            // 4. Expire License -> OperationalEligibility becomes false, while VerificationStatus STAYS Verified!
            var dp = await userDb.DriverProfiles.FirstAsync(d => d.UserProfileId == profileId);
            dp.LicenseExpiryDate = today.AddDays(-1);
            await userDb.SaveChangesAsync();

            var pAfterExpiry = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);
            Assert.Equal("Verified", pAfterExpiry.VerificationStatus);
            Assert.Equal(1, pAfterExpiry.VerifiedVersion);

            var eligExpired = await eligSvc.EvaluateEligibilityAsync(profileId);
            Assert.False(eligExpired.IsEligible);
            Assert.True(eligExpired.IsDriverVerified);
            Assert.Contains("DRIVER_LICENSE_EXPIRED", eligExpired.BlockingReasons);
        }
    }

    [Fact]
    public async Task Administration_CompatibilityReview_MaintainsAppendOnlyHistory_And_ActivatesCombination()
    {
        var name = $"PhaseD Combo Driver {Guid.NewGuid():N}";
        var (_, userId, profileId) = await RegisterAndLoginDriverAsync(name);
        var reviewerClient = await CreateReviewerClientAsync();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        Guid comboId;
        Guid tractorCaseId;
        Guid trailerCaseId;

        using (var scope = _factory.Services.CreateScope())
        {
            var vehSvc = scope.ServiceProvider.GetRequiredService<IVehicleDraftService>();
            var tDraft = (await vehSvc.CreateDraftAsync(userId, profileId, new CreateVehicleDraftRequest(DraftSubjectType.VehicleTractor))).Value!;
            comboId = tDraft.TargetCombinationId!.Value;
            var lDraft = (await vehSvc.CreateDraftAsync(userId, profileId, new CreateVehicleDraftRequest(DraftSubjectType.VehicleTrailer, null, comboId))).Value!;

            await vehSvc.SaveDraftAsync(profileId, tDraft.DraftId, new UpdateVehicleDraftRequest(
                1, VehicleType.TractorWithTrailer, "SCANIA", "R500", 2022, "PD-TRC", "CHS-TRC", "Blue",
                null, VehicleBodyType.Custom, 40m, PayloadUnit.Ton, 10m,
                "REG-T", "Traffic", today.AddMonths(-1), today.AddYears(1), OwnershipProofType.OwnershipDeed));
            await vehSvc.SaveDraftAsync(profileId, lDraft.DraftId, new UpdateVehicleDraftRequest(
                1, null, null, null, 2021, "PD-TRL", "CHS-TRL", null,
                TrailerType.Custom, VehicleBodyType.Custom, 35m, PayloadUnit.Ton, 70m,
                "REG-L", "Traffic", today.AddMonths(-1), today.AddYears(1), OwnershipProofType.SaleContract));

            foreach (var did in new[] { tDraft.DraftId, lDraft.DraftId })
            {
                int v = 2;
                foreach (var img in new[] { "VehicleFrontImage", "VehicleBackImage", "VehicleSideImage", "VehiclePlateImage" })
                {
                    await using var png = CreateValidPngStream();
                    await vehSvc.UploadDocumentAsync(profileId, did, img, $"{img}.png", "image/png", png, v++);
                }
                foreach (var doc in new[] { "RegistrationCardFront", "RegistrationCardBack", "OwnershipProofDocument" })
                {
                    await using var pdf = CreatePdfStream();
                    await vehSvc.UploadDocumentAsync(profileId, did, doc, $"{doc}.pdf", "application/pdf", pdf, v++);
                }
            }

            tractorCaseId = (await vehSvc.SubmitDraftAsync(profileId, tDraft.DraftId, new SubmitVehicleDraftRequest(9, name, "+967770000000"))).Value!.VerificationCaseId!.Value;
            trailerCaseId = (await vehSvc.SubmitDraftAsync(profileId, lDraft.DraftId, new SubmitVehicleDraftRequest(9, name, "+967770000000"))).Value!.VerificationCaseId!.Value;
        }

        await ClaimAndApproveAsync(reviewerClient, tractorCaseId);
        await ClaimAndApproveAsync(reviewerClient, trailerCaseId);

        // Attempt 1: Incompatible -> stays inactive
        var incompatResp = await reviewerClient.PostAsJsonAsync(
            $"/api/administration/vehicle-combinations/{comboId}/compatibility",
            new RecordCombinationCompatibilityRequest(false, "Coupling mismatch"));
        Assert.Equal(HttpStatusCode.OK, incompatResp.StatusCode);
        var incompatData = (await incompatResp.Content.ReadFromJsonAsync<ApiResponse<RecordCombinationCompatibilityResponse>>(JsonOptions))!.Data!;
        Assert.False(incompatData.IsCombinationActivated);
        Assert.Equal(1, incompatData.AttemptNumber);

        // Attempt 2: Compatible -> activates combination
        var compatResp = await reviewerClient.PostAsJsonAsync(
            $"/api/administration/vehicle-combinations/{comboId}/compatibility",
            new RecordCombinationCompatibilityRequest(true, "Verified compatible after inspection"));
        Assert.Equal(HttpStatusCode.OK, compatResp.StatusCode);
        var compatData = (await compatResp.Content.ReadFromJsonAsync<ApiResponse<RecordCombinationCompatibilityResponse>>(JsonOptions))!.Data!;
        Assert.True(compatData.IsCombinationActivated);
        Assert.Equal(2, compatData.AttemptNumber);

        // Verify append-only history preserved both attempts
        var histResp = await reviewerClient.GetAsync($"/api/administration/vehicle-combinations/{comboId}/compatibility/history");
        Assert.Equal(HttpStatusCode.OK, histResp.StatusCode);
        var hist = (await histResp.Content.ReadFromJsonAsync<ApiResponse<List<VehicleCombinationCompatibilityReview>>>(JsonOptions))!.Data!;
        Assert.Equal(2, hist.Count);
        Assert.False(hist[0].IsCompatible);
        Assert.True(hist[1].IsCompatible);
    }
}

