using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.UserManagement.Application;
using Hamoola.DriverManagement.Application.DTOs;
using Hamoola.DriverManagement.Domain.Enums;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.PhaseB;

[Collection("DatabaseCollection")]
public sealed class PhaseBDriverLicenseDraftIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public PhaseBDriverLicenseDraftIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidPngBytes()
    {
        var bytes = new byte[1024];
        bytes[0] = 0x89; bytes[1] = 0x50; bytes[2] = 0x4E; bytes[3] = 0x47;
        return bytes;
    }

    private async Task<HttpClient> RegisterAndLoginDriverAsync(string fullName)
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
        return client;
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

    [Fact]
    public async Task DriverLicense_FullEndToEnd_Save_Upload_Submit_Approve_And_ReaderReturnsApproved()
    {
        var driverClient = await RegisterAndLoginDriverAsync("PhaseB Driver License User");

        var saveResp = await driverClient.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new
        {
            expectedEditVersion = 1,
            licenseNumber = "00445566",
            licenseType = "HeavyTransport",
            issueDate = "2024-06-01",
            expiryDate = "2029-06-01",
            issuingAuthority = "General Traffic Directorate"
        });
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);

        var ver = 2;
        foreach (var docType in new[] { "LicenseFrontImage", "LicenseBackImage" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(CreateValidPngBytes());
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(ver.ToString()), "expectedEditVersion");
            Assert.Equal(HttpStatusCode.Created, (await driverClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", form)).StatusCode);
            ver++;
        }

        var submitResp = await driverClient.PostAsJsonAsync("/api/user-management/drivers/me/draft/license/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var submitData = (await submitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDriverLicenseDraftResponse>>(JsonOptions))!.Data!;

        var reviewerClient = await CreateReviewerClientAsync();
        var queueResp = await reviewerClient.GetAsync(
            $"/api/administration/verification-queue?draftSubjectType=DriverLicense&pageSize=20&searchTerm={submitData.RequestId:D}");
        Assert.Equal(HttpStatusCode.OK, queueResp.StatusCode);
        var queue = (await queueResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<VerificationQueueItemDto>>>(JsonOptions))!.Data!;
        var targetCase = queue.Items.FirstOrDefault(i => i.VerificationRequestId == submitData.RequestId);
        Assert.NotNull(targetCase);
        Assert.Equal(DraftSubjectType.DriverLicense, targetCase!.DraftSubjectType);

        var claimResp = await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{targetCase.CaseId}/claim", new { });
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claim = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!;

        var approveReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/administration/verification-cases/{targetCase.CaseId}/decisions/approve")
        {
            Content = JsonContent.Create(new ApproveVerificationCaseRequest("Approved License"))
        };
        approveReq.Headers.Add("X-Claim-Id", claim.ClaimId.ToString());
        var approveResp = await reviewerClient.SendAsync(approveReq);
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);
        var decision = (await approveResp.Content.ReadFromJsonAsync<ApiResponse<VerificationDecisionResultDto>>(JsonOptions))!.Data!;
        Assert.Equal(VerificationProcessingStatus.Completed, decision.ProcessingStatus);

        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var reader = scope.ServiceProvider.GetRequiredService<IDriverLicenseVerificationStatusReader>();

        var req = await userDb.VerificationRequests.AsNoTracking().FirstAsync(r => r.Id == submitData.RequestId);
        var profile = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == req.UserProfileId);
        var driverProfile = await userDb.DriverProfiles.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);

        Assert.True(driverProfile.IsDriverLicenseApproved);
        Assert.Equal("00445566", driverProfile.DriverLicenseNumber);
        Assert.Equal(1, driverProfile.OfficialLicenseVersion);
        // Vehicle reader is still fail-closed until Phase C, so Driver stays Unverified
        Assert.Equal("Unverified", profile.VerificationStatus);
        Assert.Equal(0, profile.VerifiedVersion);

        var readerStatus = await reader.GetDriverLicenseVerificationStatusAsync(profile.UserId, profile.Id);
        Assert.True(readerStatus.IsAvailable);
        Assert.True(readerStatus.IsDriverLicenseApproved);
    }
}
