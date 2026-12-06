using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Infrastructure;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Registration;

[Collection("DatabaseCollection")]
public sealed class CustomerRegistrationStep1IntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private const string ClientChannelHeader = "X-Hamoola-Client-Channel";
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public CustomerRegistrationStep1IntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task CustomerStep1_FlutterMobileContract_RegistersVerifiesOtpCompletesLogsInAndPersistsInPostgreSql()
    {
        using var client = _factory.CreateClient();
        var phone = $"+967774{Random.Shared.Next(100000, 999999)}";
        const string fullName = "عميل تجربة المرحلة الأولى";
        const string password = "CustomerPass#2026!";

        // 1. Validate phone availability (as Flutter RegisterScreen does)
        using var validateReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations/phone/validate");
        validateReq.Headers.Add(ClientChannelHeader, "Mobile");
        validateReq.Content = JsonContent.Create(new { phoneNumber = phone });
        var validateResp = await client.SendAsync(validateReq);
        Assert.Equal(HttpStatusCode.OK, validateResp.StatusCode);

        var phoneResult = await validateResp.Content.ReadFromJsonAsync<RegistrationPhoneValidationResponse>(JsonOptions);
        Assert.NotNull(phoneResult);
        Assert.True(phoneResult!.IsValid);
        Assert.True(phoneResult.IsAvailable);

        // 2. Start registration sending accountType = "Customer" and X-Hamoola-Client-Channel: Mobile
        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add(ClientChannelHeader, "Mobile");
        startReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "Customer",
            fullName,
            phoneNumber = phone,
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var startResp = await client.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);

        var started = await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions);
        Assert.NotNull(started);
        Assert.NotEqual(Guid.Empty, started!.RegistrationBindingId);
        Assert.False(string.IsNullOrWhiteSpace(started.RegistrationAccessToken));

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone);
        Assert.False(string.IsNullOrWhiteSpace(otp));

        // 3. Verify OTP
        using var verifyReq = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/user-management/registrations/{started.RegistrationBindingId}/otp/verify");
        verifyReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        verifyReq.Headers.Add(ClientChannelHeader, "Mobile");
        verifyReq.Content = JsonContent.Create(new { otp });
        var verifyResp = await client.SendAsync(verifyReq);
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);

        var otpVerified = await verifyResp.Content.ReadFromJsonAsync<RegistrationPhoneOperationResponse>(JsonOptions);
        Assert.NotNull(otpVerified);
        Assert.Equal(RegistrationProcessStatus.Verified, otpVerified!.Status);

        // 4. Complete registration
        using var completeReq = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/user-management/registrations/{started.RegistrationBindingId}/complete");
        completeReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        completeReq.Headers.Add(ClientChannelHeader, "Mobile");
        completeReq.Content = JsonContent.Create(new CompleteRegistrationRequest(password));
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);

        var completed = await completeResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions);
        Assert.NotNull(completed);
        Assert.Equal(RegistrationProcessStatus.Completed, completed!.Status);
        Assert.NotNull(completed.IdentityUserId);
        var identityUserId = completed.IdentityUserId!.Value;

        // 5. Login via /api/identity/auth/login (exact Flutter OtpVerifyScreen behavior)
        using var loginReq = new HttpRequestMessage(HttpMethod.Post, "/api/identity/auth/login");
        loginReq.Headers.Add(ClientChannelHeader, "Mobile");
        loginReq.Content = JsonContent.Create(new
        {
            phoneNumber = phone,
            password,
            deviceId = $"flutter-test-device-{Guid.NewGuid():N}",
            deviceName = "Flutter Customer Test Device",
            platform = "Android"
        });
        var loginResp = await client.SendAsync(loginReq);
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);

        var loginPayload = await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions);
        Assert.NotNull(loginPayload);
        Assert.True(loginPayload!.Succeeded);
        Assert.NotNull(loginPayload.Data);
        Assert.False(string.IsNullOrWhiteSpace(loginPayload.Data!.AccessToken));
        Assert.False(string.IsNullOrWhiteSpace(loginPayload.Data.RefreshToken));

        // 6. Retrieve authenticated profile via /api/user-management/profiles/me
        using var profileReq = new HttpRequestMessage(HttpMethod.Get, "/api/user-management/profiles/me");
        profileReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", loginPayload.Data.AccessToken);
        profileReq.Headers.Add(ClientChannelHeader, "Mobile");
        var profileResp = await client.SendAsync(profileReq);
        Assert.Equal(HttpStatusCode.OK, profileResp.StatusCode);

        using var profileJson = JsonDocument.Parse(await profileResp.Content.ReadAsStringAsync());
        var profileData = profileJson.RootElement.GetProperty("data");
        Assert.Equal(identityUserId, profileData.GetProperty("userId").GetGuid());
        Assert.Equal("Customer", profileData.GetProperty("accountType").GetString());
        Assert.Equal("Customer", profileData.GetProperty("profileType").GetString());
        Assert.Equal(fullName, profileData.GetProperty("fullName").GetString());

        // 7. Verify actual persisted records in PostgreSQL (AspNetUsers, registration_processes, user_profiles, individual_profiles)
        using var scope = _factory.Services.CreateScope();
        var identityDb = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var userMgmtDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var identityUser = await identityDb.Users.AsNoTracking()
            .SingleOrDefaultAsync(u => u.Id == identityUserId);
        Assert.NotNull(identityUser);
        Assert.Equal(phone, identityUser!.PhoneNumber);
        Assert.True(identityUser.PhoneNumberConfirmed);
        Assert.True(identityUser.IsEnabled);

        var regProcess = await userMgmtDb.RegistrationProcesses.AsNoTracking()
            .SingleOrDefaultAsync(p => p.RegistrationBindingId == started.RegistrationBindingId);
        Assert.NotNull(regProcess);
        Assert.Equal(RegistrationProcessStatus.Completed, regProcess!.Status);
        Assert.Equal(UserAccountType.Customer, regProcess.AccountType);
        Assert.Equal(ClientChannel.Mobile, regProcess.RegistrationChannel);
        Assert.Equal(identityUserId, regProcess.IdentityUserId);

        var userProfile = await userMgmtDb.UserProfiles.AsNoTracking()
            .SingleOrDefaultAsync(p => p.UserId == identityUserId);
        Assert.NotNull(userProfile);
        Assert.Equal(UserAccountType.Customer, userProfile!.AccountType);
        Assert.Equal(UserProfileType.Customer, userProfile.ProfileType);
        Assert.Equal("Unverified", userProfile.VerificationStatus);
        Assert.Equal(fullName, userProfile.FullName);

        var individualProfile = await userMgmtDb.IndividualProfiles.AsNoTracking()
            .SingleOrDefaultAsync(i => i.UserProfileId == userProfile.Id);
        Assert.NotNull(individualProfile);
    }
}

