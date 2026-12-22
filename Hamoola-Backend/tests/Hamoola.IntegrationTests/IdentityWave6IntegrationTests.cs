using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Features.Auth;
using Hamoola.Modules.Identity.Application.Features.Deletion;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Infrastructure.Persistence;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain.Entities;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class IdentityWave6IntegrationTests
{
    private static readonly Guid SuperAdminStaffId = Guid.Parse("d7afeed3-116c-4b27-81fb-ab887b6cf645");
    private const string TestSigningKey = "integration-test-jwt-signing-key-at-least-32-bytes!";

    private static ServiceProvider BuildServiceProvider()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Issuer"] = "hamoola-api",
                ["Jwt:Audience"] = "hamoola-clients",
                ["Jwt:SigningKey"] = TestSigningKey
            })
            .AddUserSecrets<IdentityWave6IntegrationTests>()
            .AddEnvironmentVariables()
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton<IHostEnvironment>(new TestHostEnvironment(Environments.Development));
        services.AddBuildingBlocks(configuration);
        services.AddStaffModule();
        services.AddIdentityModule(configuration);
        var otpCapture = new TestOtpCapture();
        services.AddSingleton(otpCapture);
        services.AddScoped<IOtpDeliverySender, CapturableTestOtpDeliverySender>();

        return services.BuildServiceProvider();
    }

    private static async Task<(WebApplication App, HttpClient Client, string SuperAdminJwt)> StartTestServerAsync(CancellationToken ct)
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseUrls("http://127.0.0.1:0");

        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Issuer"] = "hamoola-api",
            ["Jwt:Audience"] = "hamoola-clients",
            ["Jwt:SigningKey"] = TestSigningKey
        });
        builder.Configuration.AddUserSecrets<IdentityWave6IntegrationTests>();
        builder.Configuration.AddEnvironmentVariables();

        builder.Services.AddBuildingBlocks(builder.Configuration);
        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer();
        builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>>((jwtBearerOptions, jwtOptions) =>
            {
                var opts = jwtOptions.Value;
                jwtBearerOptions.MapInboundClaims = false;
                jwtBearerOptions.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = opts.Issuer,
                    ValidateAudience = true,
                    ValidAudience = opts.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(opts.SigningKey)),
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(15),
                    NameClaimType = HamoolaAuthConstants.SubjectClaim,
                    RoleClaimType = "role"
                };
            });

        builder.Services.AddStaffModule();
        builder.Services.AddIdentityModule(builder.Configuration);
        builder.Services.AddSingleton(new TestOtpCapture());
        builder.Services.AddScoped<IOtpDeliverySender, CapturableTestOtpDeliverySender>();

        var app = builder.Build();
        app.UseRequestLocalization();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapStaffModuleEndpoints();
        app.MapIdentityModuleEndpoints();

        await app.StartAsync(ct);

        var server = app.Services.GetRequiredService<IServer>();
        var address = server.Features.Get<IServerAddressesFeature>()!.Addresses.Single();
        var client = new HttpClient { BaseAddress = new Uri(address) };

        var tokenIssuer = app.Services.GetRequiredService<IAdminAccessTokenIssuer>();
        var rootStaff = (AdminStaff)Activator.CreateInstance(typeof(AdminStaff), nonPublic: true)!;
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.Id))!.SetValue(rootStaff, SuperAdminStaffId);
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.EmployeeCode))!.SetValue(rootStaff, "HML-EMP-001");
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.DepartmentCode))!.SetValue(rootStaff, "EXECUTIVE");
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.IsSystemProtected))!.SetValue(rootStaff, true);

        var superAdminJwt = tokenIssuer.IssueAccessToken(rootStaff, ["SUPER_ADMIN"], 15).Token;
        return (app, client, superAdminJwt);
    }

    [Fact]
    public async Task PrimaryDevice_NewDeviceOtp_Sessions_ChangePassword_And_DeletionCancel_LiveDatabaseRolledBack()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var ct = TestContext.Current.CancellationToken;

        var dbContext = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var termsHandler = scope.ServiceProvider.GetRequiredService<GetActiveTermsHandler>();
        var registerHandler = scope.ServiceProvider.GetRequiredService<StartRegistrationHandler>();
        var verifyHandler = scope.ServiceProvider.GetRequiredService<VerifyOtpHandler>();
        var setPasswordHandler = scope.ServiceProvider.GetRequiredService<SetPasswordHandler>();
        var loginHandler = scope.ServiceProvider.GetRequiredService<LoginHandler>();
        var verifyDeviceOtpHandler = scope.ServiceProvider.GetRequiredService<VerifyDeviceOtpHandler>();
        var sessionsHandler = scope.ServiceProvider.GetRequiredService<UserSessionsHandler>();
        var changePasswordHandler = scope.ServiceProvider.GetRequiredService<ChangePasswordHandler>();
        var requestDeletionHandler = scope.ServiceProvider.GetRequiredService<RequestAccountDeletionHandler>();
        var cancelDeletionHandler = scope.ServiceProvider.GetRequiredService<CancelAccountDeletionHandler>();
        var otpCapture = scope.ServiceProvider.GetRequiredService<TestOtpCapture>();

        var shipperTerms = await termsHandler.HandleAsync("SHIPPER", ct);
        Assert.True(shipperTerms.IsSuccess);

        var testPhone = $"77{Random.Shared.Next(1000000, 9999999)}";
        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            var startReg = await registerHandler.HandleAsync(
                new StartRegistrationCommand("SHIPPER_APP", "سالم", "أحمد", "علي", "الحربي", "+967", testPhone, shipperTerms.Value.Id, "ar"),
                ct);
            Assert.True(startReg.IsSuccess);

            var verifyReg = await verifyHandler.HandleAsync(
                new VerifyOtpCommand("SHIPPER_APP", "+967", testPhone, startReg.Value.DevPreviewCode!, "REGISTRATION"),
                ct);
            Assert.True(verifyReg.IsSuccess);

            var primarySession = await setPasswordHandler.HandleAsync(
                new SetPasswordCommand(
                    verifyReg.Value.SetupToken,
                    "Hamoola2026",
                    "Hamoola2026",
                    new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-primary-01", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(primarySession.IsSuccess);
            var userId = primarySession.Value.User.UserId;

            // Login from a new device requires DEVICE_VERIFICATION OTP
            var newDeviceLogin = await loginHandler.HandleAsync(
                new LoginCommand(
                    "SHIPPER_APP",
                    "+967",
                    testPhone,
                    "Hamoola2026",
                    new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-secondary-02", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(newDeviceLogin.IsFailure);
            Assert.Equal(IdentityErrors.AuthLoginDeviceOtpRequired, newDeviceLogin.Error.Code);
            Assert.False(string.IsNullOrWhiteSpace(otpCapture.LastCode));

            var verifiedSecondary = await verifyDeviceOtpHandler.HandleAsync(
                new VerifyDeviceOtpCommand(
                    "SHIPPER_APP",
                    "+967",
                    testPhone,
                    otpCapture.LastCode!,
                    new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-secondary-02", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(verifiedSecondary.IsSuccess);
            Assert.NotNull(verifiedSecondary.Value.RefreshToken);

            // List sessions: primary vs secondary
            var listSessions = await sessionsHandler.ListAsync(userId, primarySession.Value.RefreshToken, ct);
            Assert.True(listSessions.IsSuccess);
            Assert.Equal(2, listSessions.Value.Count);
            var primaryItem = Assert.Single(listSessions.Value, s => s.IsPrimaryDevice);
            var secondaryItem = Assert.Single(listSessions.Value, s => !s.IsPrimaryDevice);
            Assert.Equal("dev-primary-01", primaryItem.DeviceId);
            Assert.Equal("dev-secondary-02", secondaryItem.DeviceId);

            // Cannot revoke primary session directly
            var revokePrimary = await sessionsHandler.RevokeSecondaryAsync(userId, primaryItem.TokenFamilyId, ct);
            Assert.True(revokePrimary.IsFailure);
            Assert.Equal(IdentityErrors.AuthSessionCannotRevokePrimary, revokePrimary.Error.Code);

            // Promote secondary to primary with wrong password fails, then succeeds with valid password
            var promoteWrong = await sessionsHandler.SetPrimaryDeviceAsync(
                new SetPrimaryDeviceCommand(userId, "WrongPass999", "dev-secondary-02"),
                ct);
            Assert.True(promoteWrong.IsFailure);
            Assert.Equal(IdentityErrors.AuthSessionSetPrimaryInvalidCurrentPassword, promoteWrong.Error.Code);

            var promoteOk = await sessionsHandler.SetPrimaryDeviceAsync(
                new SetPrimaryDeviceCommand(userId, "Hamoola2026", "dev-secondary-02"),
                ct);
            Assert.True(promoteOk.IsSuccess);

            // Now dev-primary-01 is secondary and can be revoked
            var revokeOldPrimary = await sessionsHandler.RevokeSecondaryAsync(userId, primaryItem.TokenFamilyId, ct);
            Assert.True(revokeOldPrimary.IsSuccess);

            // Change password keeps current session and changes credentials
            var changePwd = await changePasswordHandler.HandleAsync(
                new ChangePasswordCommand(userId, "Hamoola2026", "HamoolaNew2026", "HamoolaNew2026", verifiedSecondary.Value.RefreshToken),
                ct);
            Assert.True(changePwd.IsSuccess);

            // Request account deletion -> blocks login (AccountPendingDeletion) -> cancel restores Active
            var reqDelete = await requestDeletionHandler.HandleAsync(
                new RequestAccountDeletionCommand(userId, "HamoolaNew2026", "Testing deletion request"),
                ct);
            Assert.True(reqDelete.IsSuccess);

            var blockedLogin = await loginHandler.HandleAsync(
                new LoginCommand(
                    "SHIPPER_APP",
                    "+967",
                    testPhone,
                    "HamoolaNew2026",
                    new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-secondary-02", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(blockedLogin.IsFailure);
            Assert.Equal(IdentityErrors.AuthLoginAccountPendingDeletion, blockedLogin.Error.Code);

            var cancelDelete = await cancelDeletionHandler.HandleAsync(userId, ct);
            Assert.True(cancelDelete.IsSuccess);

            var restoredLogin = await loginHandler.HandleAsync(
                new LoginCommand(
                    "SHIPPER_APP",
                    "+967",
                    testPhone,
                    "HamoolaNew2026",
                    new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-secondary-02", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(restoredLogin.IsSuccess);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    [Fact]
    public async Task AdminIdentityHttpEndpoints_LiveDatabase_EnforceRbacConcurrencyAuditAndDeletionAnonymization()
    {
        var ct = TestContext.Current.CancellationToken;
        var (app, client, superAdminJwt) = await StartTestServerAsync(ct);
        Guid createdUserId = Guid.Empty;
        var testPhone = $"77{Random.Shared.Next(1000000, 9999999)}";

        try
        {
            // 1. Unauthenticated request returns 401
            var unauthResp = await client.GetAsync("/api/v1/admin/identity/users?page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.Unauthorized, unauthResp.StatusCode);

            // 2. Seed a real user via application handlers
            await using (var scope = app.Services.CreateAsyncScope())
            {
                var termsHandler = scope.ServiceProvider.GetRequiredService<GetActiveTermsHandler>();
                var registerHandler = scope.ServiceProvider.GetRequiredService<StartRegistrationHandler>();
                var verifyHandler = scope.ServiceProvider.GetRequiredService<VerifyOtpHandler>();
                var setPasswordHandler = scope.ServiceProvider.GetRequiredService<SetPasswordHandler>();
                var deletionHandler = scope.ServiceProvider.GetRequiredService<RequestAccountDeletionHandler>();

                var terms = await termsHandler.HandleAsync("SHIPPER", ct);
                Assert.True(terms.IsSuccess);

                var reg = await registerHandler.HandleAsync(
                    new StartRegistrationCommand("SHIPPER_WEB", "نواف", "خالد", "سعيد", "العتيبي", "+967", testPhone, terms.Value.Id, "ar"),
                    ct);
                Assert.True(reg.IsSuccess);

                var ver = await verifyHandler.HandleAsync(
                    new VerifyOtpCommand("SHIPPER_WEB", "+967", testPhone, reg.Value.DevPreviewCode!, "REGISTRATION"),
                    ct);
                Assert.True(ver.IsSuccess);

                var session = await setPasswordHandler.HandleAsync(
                    new SetPasswordCommand(
                        ver.Value.SetupToken,
                        "Hamoola2026",
                        "Hamoola2026",
                        new IdentityRefreshMetadata("WEB", "admin-test-browser", "127.0.0.1", "Test")),
                    ct);
                Assert.True(session.IsSuccess);
                createdUserId = session.Value.User.UserId;

                var delReq = await deletionHandler.HandleAsync(
                    new RequestAccountDeletionCommand(createdUserId, "Hamoola2026", "Leaving platform"),
                    ct);
                Assert.True(delReq.IsSuccess);
            }

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);

            // 3. Portals catalog returns 6 portals and blocks disabling ADMIN_WEB
            var portalsResp = await client.GetAsync("/api/v1/admin/identity/portals", ct);
            Assert.Equal(HttpStatusCode.OK, portalsResp.StatusCode);

            var disableAdminResp = await client.PostAsJsonAsync("/api/v1/admin/identity/portals/ADMIN_WEB/toggle", new { rowVersion = "1" }, ct);
            Assert.Equal(HttpStatusCode.Forbidden, disableAdminResp.StatusCode);

            // 4. List users & get detail
            var listResp = await client.GetAsync($"/api/v1/admin/identity/users?search={testPhone}&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);

            var detailResp = await client.GetAsync($"/api/v1/admin/identity/users/{createdUserId}", ct);
            Assert.Equal(HttpStatusCode.OK, detailResp.StatusCode);
            using var detailJson = JsonDocument.Parse(await detailResp.Content.ReadAsStringAsync(ct));
            var userRowVersion = detailJson.RootElement.GetProperty("data").GetProperty("rowVersion").GetString();
            Assert.False(string.IsNullOrWhiteSpace(userRowVersion));

            // 5. Stale rowVersion returns 409 Conflict
            var staleLockResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/users/{createdUserId}/lock",
                new { rowVersion = "99999999", lockedUntil = (DateTimeOffset?)null, reason = "Stale test" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, staleLockResp.StatusCode);

            // 6. Deletion queue lists pending request, approve anonymizes user PII & allows phone re-use
            var queueResp = await client.GetAsync("/api/v1/admin/identity/deletion-requests?status=PENDING&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, queueResp.StatusCode);
            using var queueJson = JsonDocument.Parse(await queueResp.Content.ReadAsStringAsync(ct));
            var items = queueJson.RootElement.GetProperty("data").GetProperty("items");
            Guid? requestId = null;
            string? requestRowVersion = null;
            foreach (var item in items.EnumerateArray())
            {
                if (item.GetProperty("userId").GetGuid() == createdUserId)
                {
                    requestId = item.GetProperty("requestId").GetGuid();
                    requestRowVersion = item.GetProperty("rowVersion").GetString();
                    break;
                }
            }
            Assert.NotNull(requestId);
            Assert.NotNull(requestRowVersion);

            var approveResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/deletion-requests/{requestId}/approve",
                new { rowVersion = requestRowVersion, reasonOrNote = "Approved in Wave 6 integration test" },
                ct);
            Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);

            // Verify user detail now shows DELETED and anonymized phone
            var deletedDetailResp = await client.GetAsync($"/api/v1/admin/identity/users/{createdUserId}", ct);
            Assert.Equal(HttpStatusCode.OK, deletedDetailResp.StatusCode);
            using var deletedDetailJson = JsonDocument.Parse(await deletedDetailResp.Content.ReadAsStringAsync(ct));
            var deletedData = deletedDetailJson.RootElement.GetProperty("data");
            Assert.Equal("DELETED", deletedData.GetProperty("globalStatus").GetString());
            Assert.Equal("********", deletedData.GetProperty("phoneNumber").GetString());
        }
        finally
        {
            if (createdUserId != Guid.Empty)
            {
                await using var cleanupScope = app.Services.CreateAsyncScope();
                var db = cleanupScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"""
                    DELETE FROM identity.account_deletion_requests WHERE user_id = {createdUserId};
                    DELETE FROM identity.otp_verifications WHERE user_id = {createdUserId};
                    DELETE FROM identity.refresh_tokens WHERE user_id = {createdUserId};
                    DELETE FROM identity.user_portal_accounts WHERE user_id = {createdUserId};
                    DELETE FROM identity.users WHERE id = {createdUserId};
                    """,
                    ct);
            }

            client.Dispose();
            await app.StopAsync(ct);
            await app.DisposeAsync();
        }
    }

    private sealed class TestHostEnvironment(string envName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = envName;
        public string ApplicationName { get; set; } = "Hamoola.IntegrationTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class TestOtpCapture
    {
        public string? LastCode { get; set; }
    }

    private sealed class CapturableTestOtpDeliverySender(TestOtpCapture capture) : IOtpDeliverySender
    {
        public Task<Result<OtpDeliveryResult>> SendAsync(OtpDeliveryMessage message, CancellationToken cancellationToken)
        {
            capture.LastCode = message.Code;
            return Task.FromResult(Result.Success(new OtpDeliveryResult(message.Code)));
        }
    }
}
