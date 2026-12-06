using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests;

public sealed class IdentityApiIntegrationTests : IClassFixture<HamoolaWebApplicationFactory>
{
    private readonly HamoolaWebApplicationFactory _factory;

    public IdentityApiIntegrationTests(HamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Login_WithValidPhoneAndPassword_Returns200AndTokens()
    {
        var phone = "+967771111111";
        var password = "SecurePassword123";
        await _factory.CreateUserAsync(phone, password, "Integration User", UserAccountType.Customer);

        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/identity/auth/login", new
        {
            phoneNumber = phone,
            password = password
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>();
        Assert.NotNull(result);
        Assert.True(result.Succeeded);
        Assert.NotNull(result.Data?.AccessToken);
        Assert.NotNull(result.Data?.RefreshToken);
    }

    [Fact]
    public async Task Login_WithInvalidPassword_Returns401Unauthorized()
    {
        var phone = "+967771111112";
        var password = "CorrectPassword123";
        await _factory.CreateUserAsync(phone, password, "User Wrong Pass", UserAccountType.Customer);

        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/identity/auth/login", new
        {
            phoneNumber = phone,
            password = "WrongPassword999"
        });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<ApiResponse<object>>();
        Assert.NotNull(result);
        Assert.False(result.Succeeded);
    }

    [Fact]
    public async Task AdminLogin_WithAdminUser_Returns200AndTokens()
    {
        var username = "sysadmin_test";
        var email = "admin@hamoola.com";
        var password = "AdminPassword123";
        var adminPhone = "+967770999001";
        await _factory.CreateAdminUserAsync(username, email, password, adminPhone, IdentityRoleNames.Admin);

        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/identity/auth/admin/login", new
        {
            phoneNumber = adminPhone,
            password = password
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>();
        Assert.NotNull(result);
        Assert.True(result.Succeeded);
        Assert.NotNull(result.Data?.AccessToken);
    }

    [Fact]
    public async Task AdminLogin_WithRegularUser_Returns401Unauthorized()
    {
        var phone = "+967771111113";
        var password = "UserPassword123";
        await _factory.CreateUserAsync(phone, password, "Regular User", UserAccountType.Customer);

        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/identity/auth/admin/login", new
        {
            phoneNumber = phone,
            password = password
        });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Refresh_WithValidRefreshToken_Returns200AndNewTokens()
    {
        var phone = "+967771111114";
        var password = "PasswordForRefresh1";
        await _factory.CreateUserAsync(phone, password, "Refresh User", UserAccountType.Customer);

        var client = _factory.CreateClient();
        var loginResponse = await client.PostAsJsonAsync("/api/identity/auth/login", new
        {
            phoneNumber = phone,
            password = password
        });
        var loginResult = await loginResponse.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>();
        var refreshToken = loginResult!.Data!.RefreshToken;

        var refreshResponse = await client.PostAsJsonAsync("/api/identity/auth/refresh", new
        {
            refreshToken = refreshToken
        });

        Assert.Equal(HttpStatusCode.OK, refreshResponse.StatusCode);
        var refreshResult = await refreshResponse.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>();
        Assert.NotNull(refreshResult);
        Assert.True(refreshResult.Succeeded);
        Assert.NotNull(refreshResult.Data?.AccessToken);
        Assert.NotNull(refreshResult.Data?.RefreshToken);
    }

    [Fact]
    public async Task Refresh_WithInvalidRefreshToken_Returns401Unauthorized()
    {
        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/identity/auth/refresh", new
        {
            refreshToken = "invalid_refresh_token_value_with_enough_length_32_characters_long"
        });

        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == HttpStatusCode.Unauthorized, $"Status: {response.StatusCode}, Body: {body}");
    }

    [Fact]
    public async Task Logout_WithValidBearerToken_InvalidatesSession()
    {
        var phone = "+967771111115";
        var password = "LogoutPassword123";
        await _factory.CreateUserAsync(phone, password, "Logout User", UserAccountType.Customer);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        // 1. Verify authenticated request works
        var meResponse = await authedClient.GetAsync("/api/identity/auth/me");
        Assert.Equal(HttpStatusCode.OK, meResponse.StatusCode);

        // 2. Call logout
        var logoutResponse = await authedClient.PostAsync("/api/identity/auth/logout", null);
        Assert.Equal(HttpStatusCode.NoContent, logoutResponse.StatusCode);

        // 3. Subsequent request with the same token must be unauthorized
        var meAfterLogout = await authedClient.GetAsync("/api/identity/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, meAfterLogout.StatusCode);
    }

    [Fact]
    public async Task Me_WithoutToken_Returns401Unauthorized()
    {
        var client = _factory.CreateClient();
        var response = await client.GetAsync("/api/identity/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task ChangePassword_WithCorrectPassword_SucceedsAndAllowsLoginWithNewPassword()
    {
        var phone = "+967771111116";
        var oldPassword = "Strong_Initial_Pass#1";
        var newPassword = "Strong_Updated_Pass#2";
        await _factory.CreateUserAsync(phone, oldPassword, "Password Change User", UserAccountType.Customer);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, oldPassword);

        // Change password
        var changeResponse = await authedClient.PostAsJsonAsync("/api/identity/password/change", new
        {
            currentPassword = oldPassword,
            newPassword = newPassword,
            confirmNewPassword = newPassword
        });
        Assert.Equal(HttpStatusCode.NoContent, changeResponse.StatusCode);

        // Login with old password fails
        var client = _factory.CreateClient();
        var oldLogin = await client.PostAsJsonAsync("/api/identity/auth/login", new
        {
            phoneNumber = phone,
            password = oldPassword
        });
        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);

        // Login with new password succeeds
        var newLogin = await client.PostAsJsonAsync("/api/identity/auth/login", new
        {
            phoneNumber = phone,
            password = newPassword
        });
        Assert.Equal(HttpStatusCode.OK, newLogin.StatusCode);
    }

    [Fact]
    public async Task ChangePassword_WithIncorrectCurrentPassword_Returns400BadRequest()
    {
        var phone = "+967771111117";
        var password = "Strong_Initial_Pass#1";
        await _factory.CreateUserAsync(phone, password, "User Change Bad", UserAccountType.Customer);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        var changeResponse = await authedClient.PostAsJsonAsync("/api/identity/password/change", new
        {
            currentPassword = "WrongCurrentPassword",
            newPassword = "Strong_Updated_Pass#2",
            confirmNewPassword = "Strong_Updated_Pass#2"
        });
        Assert.Equal(HttpStatusCode.BadRequest, changeResponse.StatusCode);
    }

    [Fact]
    public async Task PasswordRecovery_FullFlow_Succeeds()
    {
        var phone = "+967771111118";
        var oldPassword = "Strong_Initial_Pass#1";
        var newPassword = "Strong_Recovered_Pass#3";
        await _factory.CreateUserAsync(phone, oldPassword, "Recovery Flow User", UserAccountType.Customer);

        var client = _factory.CreateClient();

        // 1. Start recovery
        var startResponse = await client.PostAsJsonAsync("/api/identity/password/recovery/start", new
        {
            phoneNumber = phone
        });
        Assert.Equal(HttpStatusCode.Accepted, startResponse.StatusCode);
        var startResult = await startResponse.Content.ReadFromJsonAsync<ApiResponse<PasswordRecoveryStartResponse>>();
        var recoveryRequestId = startResult!.Data!.RecoveryRequestId;

        // 2. Fetch dispatched OTP from recording provider
        var otp = _factory.OtpDelivery.GetLatestOtp(phone);
        Assert.NotNull(otp);

        // 3. Verify OTP
        var verifyResponse = await client.PostAsJsonAsync("/api/identity/password/recovery/verify", new
        {
            recoveryRequestId = recoveryRequestId,
            otp = otp
        });
        Assert.Equal(HttpStatusCode.OK, verifyResponse.StatusCode);
        var verifyResult = await verifyResponse.Content.ReadFromJsonAsync<ApiResponse<PasswordRecoveryVerificationResponse>>();
        var recoveryToken = verifyResult!.Data!.RecoveryToken;

        // 4. Complete recovery
        var completeResponse = await client.PostAsJsonAsync("/api/identity/password/recovery/complete", new
        {
            recoveryToken = recoveryToken,
            newPassword = newPassword,
            confirmNewPassword = newPassword
        });
        Assert.Equal(HttpStatusCode.NoContent, completeResponse.StatusCode);

        // 5. User can now log in with the new password
        var loginResponse = await client.PostAsJsonAsync("/api/identity/auth/login", new
        {
            phoneNumber = phone,
            password = newPassword
        });
        Assert.Equal(HttpStatusCode.OK, loginResponse.StatusCode);
    }

    [Fact]
    public async Task AccountSecurity_DisableAndReactivate_AdminOnly_EnforcesRoleAndLocksUser()
    {
        var userPhone = "+967771111119";
        var userPassword = "UserPass123";
        var (targetUser, _) = await _factory.CreateUserAsync(userPhone, userPassword, "Target Lock User", UserAccountType.Customer);

        var adminUsername = "sec_admin_test";
        var adminPassword = "SecAdminPass123";
        var adminPhone = "+967770999002";
        await _factory.CreateAdminUserAsync(adminUsername, "secadmin@hamoola.com", adminPassword, adminPhone, IdentityRoleNames.Admin);

        var regularClient = await _factory.CreateAuthenticatedClientAsync(userPhone, userPassword);
        var adminClient = await _factory.CreateAuthenticatedClientAsync(adminPhone, adminPassword, isAdmin: true);

        // 1. Regular user trying to disable an account -> 403 Forbidden
        var forbiddenResponse = await regularClient.PostAsJsonAsync($"/api/identity/accounts/{targetUser.Id}/disable", new { reason = "Test" });
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenResponse.StatusCode);

        // 2. Admin disables the account -> 200 OK
        var disableResponse = await adminClient.PostAsJsonAsync($"/api/identity/accounts/{targetUser.Id}/disable", new { reason = "Policy Violation" });
        Assert.Equal(HttpStatusCode.OK, disableResponse.StatusCode);

        // 3. Existing user session is now invalidated
        var meWhileDisabled = await regularClient.GetAsync("/api/identity/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, meWhileDisabled.StatusCode);

        // 4. User cannot log in while disabled
        var unauthedClient = _factory.CreateClient();
        var loginWhileDisabled = await unauthedClient.PostAsJsonAsync("/api/identity/auth/login", new
        {
            phoneNumber = userPhone,
            password = userPassword
        });
        Assert.Equal(HttpStatusCode.Unauthorized, loginWhileDisabled.StatusCode);

        // 5. Admin reactivates the account -> 200 OK
        var reactivateResponse = await adminClient.PostAsync($"/api/identity/accounts/{targetUser.Id}/reactivate", null);
        Assert.Equal(HttpStatusCode.OK, reactivateResponse.StatusCode);

        // 6. User can log in again
        var loginAfterReactivate = await unauthedClient.PostAsJsonAsync("/api/identity/auth/login", new
        {
            phoneNumber = userPhone,
            password = userPassword
        });
        Assert.Equal(HttpStatusCode.OK, loginAfterReactivate.StatusCode);
    }

    [Fact]
    public async Task StartPasswordRecovery_WhenOtpDeliveryFails_Returns503AndDoesNotRecordSend()
    {
        const string phone = "+967771111129";
        await _factory.CreateUserAsync(phone, "StrongPassword123", "Recovery Outage User", UserAccountType.Customer);

        using var outageFactory = _factory.WithWebHostBuilder(builder =>
        {
            builder.ConfigureServices(services =>
            {
                services.AddSingleton<IOtpDeliveryProvider>(new ThrowingOtpDeliveryProvider());
            });
        });

        using var client = outageFactory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/identity/password/recovery/start", new
        {
            phoneNumber = phone
        });

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        var apiError = await response.Content.ReadFromJsonAsync<ApiResponse<object>>();
        Assert.NotNull(apiError);
        Assert.False(apiError.Succeeded);
        Assert.Contains("OTP_DELIVERY_UNAVAILABLE", apiError.Errors);
        Assert.Empty(await _factory.PasswordRecoveryStore.GetSendTimesAsync(phone, CancellationToken.None));
    }

    private sealed class ThrowingOtpDeliveryProvider : IOtpDeliveryProvider
    {
        public ValueTask DeliverAsync(DeliveredOtp message, CancellationToken cancellationToken) =>
            throw new InvalidOperationException("Simulated SMS outage.");
    }
}
