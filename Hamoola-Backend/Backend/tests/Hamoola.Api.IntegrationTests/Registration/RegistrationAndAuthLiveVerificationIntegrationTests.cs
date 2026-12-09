using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Infrastructure;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Registration;

[Collection("DatabaseCollection")]
public sealed class RegistrationAndAuthLiveVerificationIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public RegistrationAndAuthLiveVerificationIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Scenario1_RegistrationInitiation_CreatesRequest_IssuesToken_LogsDevOtp_StoresDigest()
    {
        var client = _factory.CreateClient();
        var phone = $"+967771{Random.Shared.Next(100000, 999999)}";
        var idempotencyKey = Guid.NewGuid();

        var request = new StartRegistrationRequest(
            idempotencyKey,
            "Customer",
            "S1 Test User",
            phone,
            true,
            "local-test-v1");

        // 1. Send Registration Initiation Request
        client.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "Mobile");
        var response = await client.PostAsJsonAsync("/api/user-management/registrations", request);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions);
        Assert.NotNull(result);
        Assert.NotEqual(Guid.Empty, result!.RegistrationBindingId);
        Assert.False(string.IsNullOrWhiteSpace(result.RegistrationAccessToken));
        Assert.Equal(RegistrationProcessStatus.PendingVerification, result.Status);
        Assert.NotNull(result.OtpExpiresAtUtc);

        // Security check: Verify OTP is NEVER returned in HTTP response payload
        var responseRaw = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("\"otp\"", responseRaw, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("\"code\"", responseRaw, StringComparison.OrdinalIgnoreCase);

        // 2. Verify DEV-OTP logged in console logs via DevelopmentLoggingOtpDeliveryProvider
        var extractedOtp = _factory.LogSink.ExtractLatestDevOtp(phone);
        Assert.NotNull(extractedOtp);
        Assert.Matches(@"^\d{6}$", extractedOtp);

        // 3. Verify PostgreSQL storage: code_hash digest stored, NOT plaintext OTP
        using var scope = _factory.Services.CreateScope();
        var identityDb = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var challenge = await identityDb.OtpChallenges
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.RegistrationBindingId == result.RegistrationBindingId);

        Assert.NotNull(challenge);
        Assert.Equal(phone, challenge!.PhoneNumber);
        Assert.False(string.IsNullOrWhiteSpace(challenge.CodeHash));
        Assert.NotEqual(extractedOtp, challenge.CodeHash); // Must be a hashed digest, not plaintext
        Assert.False(challenge.IsConsumed);
        Assert.Equal(0, challenge.AttemptCount);
    }

    [Fact]
    public async Task Scenario2_OtpVerification_EnforcesPolicy_Rejection_Consumption_AndAttempts()
    {
        var client = _factory.CreateClient();
        var phone = $"+967772{Random.Shared.Next(100000, 999999)}";
        var idempotencyKey = Guid.NewGuid();

        var startReq = new StartRegistrationRequest(
            idempotencyKey,
            "Customer",
            "S2 Test User",
            phone,
            true,
            "local-test-v1");

        client.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "Mobile");
        var startResp = await client.PostAsJsonAsync("/api/user-management/registrations", startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startResult = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var correctOtp = _factory.LogSink.ExtractLatestDevOtp(phone);
        Assert.NotNull(correctOtp);

        // Case 2B: Wrong OTP -> Rejected & Attempt Count incremented
        var wrongVerifyReq = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest("000000"))
        };
        wrongVerifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);

        var wrongResp = await client.SendAsync(wrongVerifyReq);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, wrongResp.StatusCode);

        using (var scope = _factory.Services.CreateScope())
        {
            var identityDb = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
            var challenge = await identityDb.OtpChallenges
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.RegistrationBindingId == startResult.RegistrationBindingId);
            Assert.NotNull(challenge);
            Assert.Equal(1, challenge!.AttemptCount);
            Assert.False(challenge.IsConsumed);
        }

        // Case 2A: Correct OTP -> Accepted & Consumed
        var correctVerifyReq = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(correctOtp!))
        };
        correctVerifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);

        var correctResp = await client.SendAsync(correctVerifyReq);
        Assert.Equal(HttpStatusCode.OK, correctResp.StatusCode);

        using (var scope = _factory.Services.CreateScope())
        {
            var identityDb = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
            var challenge = await identityDb.OtpChallenges
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.RegistrationBindingId == startResult.RegistrationBindingId);
            Assert.NotNull(challenge);
            Assert.True(challenge!.IsConsumed);
            Assert.NotNull(challenge.ConsumedAtUtc);
        }

        // Case 2C: Reused OTP on already verified process -> Idempotent Success (200 OK)
        var reuseVerifyReq = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(correctOtp!))
        };
        reuseVerifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);

        var reuseResp = await client.SendAsync(reuseVerifyReq);
        Assert.Equal(HttpStatusCode.OK, reuseResp.StatusCode);
    }

    [Fact]
    public async Task Scenario3A_CompleteRegistration_IndividualAccount_CreatesIdentityUserAndProfile_Idempotently()
    {
        var client = _factory.CreateClient();
        var phone = $"+967773{Random.Shared.Next(100000, 999999)}";
        var password = "SecureIndividualPass123!";
        var fullName = "Individual Requester Test";

        // 1. Start registration
        client.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "Mobile");
        var startResp = await client.PostAsJsonAsync("/api/user-management/registrations", new StartRegistrationRequest(
            Guid.NewGuid(), "Customer", fullName, phone, true, "local-test-v1"));
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startResult = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone);
        Assert.NotNull(otp);

        // 2. Verify OTP
        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        var verifyResp = await client.SendAsync(verifyReq);
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);

        // 3. Complete registration
        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);

        var completeResult = await completeResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions);
        Assert.NotNull(completeResult);
        Assert.NotNull(completeResult!.IdentityUserId);
        var identityUserId = completeResult.IdentityUserId!.Value;

        // 4. Verify Identity user and UserProfile in PostgreSQL
        using (var scope = _factory.Services.CreateScope())
        {
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = await userManager.FindByIdAsync(identityUserId.ToString());
            Assert.NotNull(user);
            Assert.Equal(phone, user!.PhoneNumber);
            Assert.True(user.IsEnabled);

            var userProfileStore = scope.ServiceProvider.GetRequiredService<IUserProfileStore>();
            var profile = await userProfileStore.FindByUserIdAsync(identityUserId);
            Assert.NotNull(profile);
            Assert.Equal(fullName, profile!.FullName);
            Assert.Equal(UserProfileType.Customer, profile.ProfileType);
        }

        // 5. Idempotency test: resend exact complete request
        var retryCompleteReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        retryCompleteReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        var retryResp = await client.SendAsync(retryCompleteReq);
        Assert.Equal(HttpStatusCode.OK, retryResp.StatusCode);

        var retryResult = await retryResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions);
        Assert.NotNull(retryResult);
        Assert.Equal(identityUserId, retryResult!.IdentityUserId);
    }

    [Fact]
    public async Task Scenario3B_CompleteRegistration_TransportCompanyAccount_CreatesAtomicProfileInPostgreSql()
    {
        var client = _factory.CreateClient();
        var phone = $"+967774{Random.Shared.Next(100000, 999999)}";
        var password = "TransportCompanyPass123!";
        var companyName = "Yamani Cargo & Express Logistics Co.";

        // 1. Start registration for TransportCompany
        client.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "PartnerWeb");
        var startResp = await client.PostAsJsonAsync("/api/user-management/registrations", new StartRegistrationRequest(
            Guid.NewGuid(), "TransportCompany", companyName, phone, true, "local-test-v1"));
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startResult = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone);
        Assert.NotNull(otp);

        // 2. Verify OTP
        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        var verifyResp = await client.SendAsync(verifyReq);
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);

        // 3. Complete registration
        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);

        var completeResult = await completeResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions);
        Assert.NotNull(completeResult);
        Assert.NotNull(completeResult!.IdentityUserId);
        var identityUserId = completeResult.IdentityUserId!.Value;

        // 4. Verify in PostgreSQL: UserProfile + TransportCompanyProfile both created atomically
        using var scope = _factory.Services.CreateScope();
        var userProfileStore = scope.ServiceProvider.GetRequiredService<IUserProfileStore>();
        var companyStore = scope.ServiceProvider.GetRequiredService<ITransportCompanyProfileStore>();

        var profile = await userProfileStore.FindByUserIdAsync(identityUserId);
        Assert.NotNull(profile);
        Assert.Equal(companyName, profile!.FullName);
        Assert.Equal(UserAccountType.TransportCompany, profile.AccountType);
        Assert.Equal(UserProfileType.TransportCompany, profile.ProfileType);

        var companyProfile = await companyStore.FindByUserProfileIdAsync(profile.Id);
        Assert.NotNull(companyProfile);
        Assert.Equal(profile.Id, companyProfile!.UserProfileId);
    }

    [Fact]
    public async Task Scenario3C_CompleteRegistration_BeforeOtpVerification_BlockedAndLeavesNoOrphanUser()
    {
        var client = _factory.CreateClient();
        var phone = $"+967775{Random.Shared.Next(100000, 999999)}";

        // 1. Start registration
        client.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "Mobile");
        var startResp = await client.PostAsJsonAsync("/api/user-management/registrations", new StartRegistrationRequest(
            Guid.NewGuid(), "Customer", "Premature User", phone, true, "local-test-v1"));
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startResult = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        // 2. Attempt to complete WITHOUT verifying OTP
        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest("AnyPassword123!"))
        };
        completeReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        var completeResp = await client.SendAsync(completeReq);

        // Security check: MUST be rejected
        Assert.Equal(HttpStatusCode.Conflict, completeResp.StatusCode);

        // Verify in PostgreSQL: no user created
        using var scope = _factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = await userManager.FindByNameAsync(phone);
        Assert.Null(user);
    }

    [Fact]
    public async Task Scenario4_Login_ValidCredentials_IssuesJwtTokenPair_InvalidRejected()
    {
        var client = _factory.CreateClient();
        var phone = $"+967776{Random.Shared.Next(100000, 999999)}";
        var password = "ValidLoginPassword123!";

        // Register user
        client.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "Mobile");
        var startResp = await client.PostAsJsonAsync("/api/user-management/registrations", new StartRegistrationRequest(
            Guid.NewGuid(), "Customer", "Login Test User", phone, true, "local-test-v1"));
        var startResult = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;
        var otp = _factory.LogSink.ExtractLatestDevOtp(phone);

        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        await client.SendAsync(verifyReq);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        await client.SendAsync(completeReq);

        // Case 4A: Valid login -> 200 OK + JWT tokens
        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);

        var loginResult = await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions);
        Assert.NotNull(loginResult?.Data);
        Assert.False(string.IsNullOrWhiteSpace(loginResult!.Data!.AccessToken));
        Assert.False(string.IsNullOrWhiteSpace(loginResult.Data.RefreshToken));
        Assert.True(loginResult.Data.ExpiresIn > 0);

        // Case 4B: Wrong password -> 401 Unauthorized
        var wrongPassResp = await client.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, "WrongPassword999!"));
        Assert.Equal(HttpStatusCode.Unauthorized, wrongPassResp.StatusCode);

        // Case 4C: Non-existent phone -> 401 Unauthorized
        var nonExistentPhoneResp = await client.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest("+967770999999", password));
        Assert.Equal(HttpStatusCode.Unauthorized, nonExistentPhoneResp.StatusCode);
    }

    [Fact]
    public async Task Scenario5_AuthenticatedUser_MeEndpoints_ReturnIdentityAndSpecializedProfile()
    {
        var client = _factory.CreateClient();
        var phone = $"+967777{Random.Shared.Next(100000, 999999)}";
        var password = "AuthMePassword123!";
        var companyName = "FastTrack Shipping Co.";

        // Register TransportCompany
        client.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "PartnerWeb");
        var startResp = await client.PostAsJsonAsync("/api/user-management/registrations", new StartRegistrationRequest(
            Guid.NewGuid(), "TransportCompany", companyName, phone, true, "local-test-v1"));
        var startResult = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;
        var otp = _factory.LogSink.ExtractLatestDevOtp(phone);

        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        await client.SendAsync(verifyReq);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        var completeResp = await client.SendAsync(completeReq);
        var completeResult = (await completeResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))!;
        var identityUserId = completeResult.IdentityUserId!.Value;

        // Login
        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        var loginResult = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!;
        var accessToken = loginResult.Data!.AccessToken;

        // 1. GET /api/identity/auth/me
        var meIdentityReq = new HttpRequestMessage(HttpMethod.Get, "/api/identity/auth/me");
        meIdentityReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        var meIdentityResp = await client.SendAsync(meIdentityReq);
        Assert.Equal(HttpStatusCode.OK, meIdentityResp.StatusCode);

        var meIdentityResult = await meIdentityResp.Content.ReadFromJsonAsync<ApiResponse<IdentityCurrentUserView>>(JsonOptions);
        Assert.NotNull(meIdentityResult?.Data);
        Assert.Equal(identityUserId, meIdentityResult!.Data!.UserId);
        Assert.True(meIdentityResult.Data.IsEnabled);

        // 2. GET /api/user-management/profiles/me
        var meProfileReq = new HttpRequestMessage(HttpMethod.Get, "/api/user-management/profiles/me");
        meProfileReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        var meProfileResp = await client.SendAsync(meProfileReq);
        Assert.Equal(HttpStatusCode.OK, meProfileResp.StatusCode);

        var meProfileResult = await meProfileResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions);
        Assert.NotNull(meProfileResult?.Data);
        Assert.Equal(companyName, meProfileResult!.Data!.FullName);
        Assert.Equal(UserProfileType.TransportCompany, meProfileResult.Data.ProfileType);
        Assert.NotNull(meProfileResult.Data.TransportCompany);

        // 3. Reject missing token
        var unauthReq = new HttpRequestMessage(HttpMethod.Get, "/api/user-management/profiles/me");
        var unauthResp = await client.SendAsync(unauthReq);
        Assert.Equal(HttpStatusCode.Unauthorized, unauthResp.StatusCode);

        // 4. Reject malformed token
        var malformedReq = new HttpRequestMessage(HttpMethod.Get, "/api/user-management/profiles/me");
        malformedReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", "invalid.jwt.token");
        var malformedResp = await client.SendAsync(malformedReq);
        Assert.Equal(HttpStatusCode.Unauthorized, malformedResp.StatusCode);
    }

    [Fact]
    public async Task Scenario6_RefreshToken_RotatesSession_OldTokenRejected()
    {
        var client = _factory.CreateClient();
        var phone = $"+967778{Random.Shared.Next(100000, 999999)}";
        var password = "RefreshUserPassword123!";

        // Register user
        client.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "Mobile");
        var startResp = await client.PostAsJsonAsync("/api/user-management/registrations", new StartRegistrationRequest(
            Guid.NewGuid(), "Customer", "Refresh Token User", phone, true, "local-test-v1"));
        var startResult = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;
        var otp = _factory.LogSink.ExtractLatestDevOtp(phone);

        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        await client.SendAsync(verifyReq);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        await client.SendAsync(completeReq);

        // Login
        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        var loginResult = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!;
        var initialRefreshToken = loginResult.Data!.RefreshToken;

        // 1. First refresh -> Success, receives new token pair
        var refreshResp = await client.PostAsJsonAsync("/api/identity/auth/refresh", new RefreshTokenRequest(initialRefreshToken));
        Assert.Equal(HttpStatusCode.OK, refreshResp.StatusCode);

        var refreshResult = await refreshResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions);
        Assert.NotNull(refreshResult?.Data);
        Assert.NotEqual(initialRefreshToken, refreshResult!.Data!.RefreshToken); // Token rotated!

        // 2. Replay attack: try to use initialRefreshToken again -> Rejected (401 Unauthorized)
        var replayResp = await client.PostAsJsonAsync("/api/identity/auth/refresh", new RefreshTokenRequest(initialRefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, replayResp.StatusCode);
    }

    [Fact]
    public async Task Scenario7_ApiRestartPersistence_FullServerReboot_SessionAndProfileSurviveInPostgreSql()
    {
        var phone = $"+967779{Random.Shared.Next(100000, 999999)}";
        var password = "RestartSurvivalPassword123!";
        var companyName = "Eternal Transit Global LLC";
        Guid identityUserId;
        string initialAccessToken;
        string initialRefreshToken;

        // --- Instance 1: Spin up first WebApplicationFactory, register and login ---
        {
            await using var factory1 = new PostgreSqlHamoolaWebApplicationFactory();
            var client1 = factory1.CreateClient();

            // Register TransportCompany
            client1.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "PartnerWeb");
            var startResp = await client1.PostAsJsonAsync("/api/user-management/registrations", new StartRegistrationRequest(
                Guid.NewGuid(), "TransportCompany", companyName, phone, true, "local-test-v1"));
            var startResult = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;
            var otp = factory1.LogSink.ExtractLatestDevOtp(phone);

            var verifyReq = new HttpRequestMessage(
                HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
            {
                Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
            };
            verifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
            await client1.SendAsync(verifyReq);

            var completeReq = new HttpRequestMessage(
                HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
            {
                Content = JsonContent.Create(new CompleteRegistrationRequest(password))
            };
            completeReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
            var completeResp = await client1.SendAsync(completeReq);
            var completeResult = (await completeResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))!;
            identityUserId = completeResult.IdentityUserId!.Value;

            // Login
            var loginResp = await client1.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
            var loginResult = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!;
            initialAccessToken = loginResult.Data!.AccessToken;
            initialRefreshToken = loginResult.Data!.RefreshToken;

            // factory1 will be completely disposed at the end of this block
        }

        // --- Instance 2: Reboot API (Spin up second completely fresh WebApplicationFactory) ---
        {
            await using var factory2 = new PostgreSqlHamoolaWebApplicationFactory();
            var client2 = factory2.CreateClient();

            // 1. Verify user persisted in PostgreSQL via UserManager
            using (var scope = factory2.Services.CreateScope())
            {
                var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
                var user = await userManager.FindByIdAsync(identityUserId.ToString());
                Assert.NotNull(user);
                Assert.Equal(phone, user!.PhoneNumber);
                Assert.True(user.IsEnabled);
            }

            // 2. Verify Access Token issued by instance 1 is still accepted on instance 2 (Session valid in PostgreSQL)
            var meReq = new HttpRequestMessage(HttpMethod.Get, "/api/identity/auth/me");
            meReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", initialAccessToken);
            var meResp = await client2.SendAsync(meReq);
            Assert.Equal(HttpStatusCode.OK, meResp.StatusCode);

            // 3. Verify UserProfile & TransportCompanyProfile persisted and retrieved on instance 2
            var profileReq = new HttpRequestMessage(HttpMethod.Get, "/api/user-management/profiles/me");
            profileReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", initialAccessToken);
            var profileResp = await client2.SendAsync(profileReq);
            Assert.Equal(HttpStatusCode.OK, profileResp.StatusCode);

            var profileResult = await profileResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions);
            Assert.NotNull(profileResult?.Data);
            Assert.Equal(companyName, profileResult!.Data!.FullName);
            Assert.Equal(UserProfileType.TransportCompany, profileResult.Data.ProfileType);
            Assert.NotNull(profileResult.Data.TransportCompany);

            // 4. Verify Refresh Token issued by instance 1 works on instance 2
            var refreshResp = await client2.PostAsJsonAsync("/api/identity/auth/refresh", new RefreshTokenRequest(initialRefreshToken));
            Assert.Equal(HttpStatusCode.OK, refreshResp.StatusCode);

            var refreshResult = await refreshResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions);
            Assert.NotNull(refreshResult?.Data);
            Assert.NotEqual(initialRefreshToken, refreshResult!.Data!.RefreshToken);

            // 5. Verify fresh login works on instance 2
            var loginResp2 = await client2.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
            Assert.Equal(HttpStatusCode.OK, loginResp2.StatusCode);
        }
    }
}

