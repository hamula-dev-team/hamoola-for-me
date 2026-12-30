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
using Hamoola.Modules.Identity.Domain.Entities;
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

            // Request account deletion -> wrong password still rejected -> valid password enters PENDING_DELETION -> cancel restores Active
            var reqDelete = await requestDeletionHandler.HandleAsync(
                new RequestAccountDeletionCommand(userId, "HamoolaNew2026", "Testing deletion request"),
                ct);
            Assert.True(reqDelete.IsSuccess);

            var wrongPwdPendingLogin = await loginHandler.HandleAsync(
                new LoginCommand(
                    "SHIPPER_APP",
                    "+967",
                    testPhone,
                    "Hamoola2026",
                    new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-secondary-02", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(wrongPwdPendingLogin.IsFailure);
            Assert.Equal(IdentityErrors.AuthLoginInvalidCredentials, wrongPwdPendingLogin.Error.Code);

            var pendingLogin = await loginHandler.HandleAsync(
                new LoginCommand(
                    "SHIPPER_APP",
                    "+967",
                    testPhone,
                    "HamoolaNew2026",
                    new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-secondary-02", "127.0.0.1", "Flutter")),
                ct);
            Assert.True(pendingLogin.IsSuccess);
            Assert.Equal("PENDING_DELETION", pendingLogin.Value.User.GlobalStatus);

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
            Assert.Equal("ACTIVE", restoredLogin.Value.User.GlobalStatus);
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

            // 3. Portals catalog returns 6 portals with rowVersion, blocks disabling ADMIN_WEB, and enforces 409 on missing/stale rowVersion
            var portalsResp = await client.GetAsync("/api/v1/admin/identity/portals", ct);
            Assert.Equal(HttpStatusCode.OK, portalsResp.StatusCode);
            using var portalsJson = JsonDocument.Parse(await portalsResp.Content.ReadAsStringAsync(ct));
            var shipperPortal = portalsJson.RootElement.GetProperty("data").EnumerateArray()
                .First(p => p.GetProperty("code").GetString() == "SHIPPER_WEB");
            var shipperPortalRv = shipperPortal.GetProperty("rowVersion").GetString();
            Assert.True(uint.TryParse(shipperPortalRv, out _));

            var invalidPortalToggle = await client.PostAsJsonAsync("/api/v1/admin/identity/portals/SHIPPER_WEB/toggle", new { rowVersion = "" }, ct);
            Assert.Equal(HttpStatusCode.Conflict, invalidPortalToggle.StatusCode);

            var stalePortalToggle = await client.PostAsJsonAsync("/api/v1/admin/identity/portals/SHIPPER_WEB/toggle", new { rowVersion = "99999999" }, ct);
            Assert.Equal(HttpStatusCode.Conflict, stalePortalToggle.StatusCode);

            var disableAdminResp = await client.PostAsJsonAsync("/api/v1/admin/identity/portals/ADMIN_WEB/toggle", new { rowVersion = "1" }, ct);
            Assert.Equal(HttpStatusCode.Forbidden, disableAdminResp.StatusCode);

            // 3b. Nationalities catalog returns rowVersion and enforces 409 on missing/stale rowVersion
            var natResp = await client.GetAsync("/api/v1/admin/identity/nationalities?page=1&pageSize=10", ct);
            Assert.Equal(HttpStatusCode.OK, natResp.StatusCode);
            using var natJson = JsonDocument.Parse(await natResp.Content.ReadAsStringAsync(ct));
            var firstNat = natJson.RootElement.GetProperty("data").GetProperty("items").EnumerateArray().First();
            var natCode = firstNat.GetProperty("code").GetString()!;
            var natRv = firstNat.GetProperty("rowVersion").GetString();
            Assert.True(uint.TryParse(natRv, out _));

            var invalidNatUpdate = await client.PutAsJsonAsync(
                $"/api/v1/admin/identity/nationalities/{natCode}",
                new { rowVersion = "invalid", nameAr = "اختبار", nameEn = "Test" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, invalidNatUpdate.StatusCode);

            var staleNatUpdate = await client.PutAsJsonAsync(
                $"/api/v1/admin/identity/nationalities/{natCode}",
                new { rowVersion = "99999999", nameAr = "اختبار", nameEn = "Test" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, staleNatUpdate.StatusCode);

            var invalidNatToggle = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/nationalities/{natCode}/toggle",
                new { rowVersion = "" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, invalidNatToggle.StatusCode);

            var staleNatToggle = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/nationalities/{natCode}/toggle",
                new { rowVersion = "99999999" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, staleNatToggle.StatusCode);

            // 4. List users (search by phone, +967phone, secondName, thirdName, verificationStatus, segmentCounts) & get detail
            var listResp = await client.GetAsync($"/api/v1/admin/identity/users?search={testPhone}&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
            using (var listJson = JsonDocument.Parse(await listResp.Content.ReadAsStringAsync(ct)))
            {
                var listData = listJson.RootElement.GetProperty("data");
                var listItems = listData.GetProperty("items").EnumerateArray().ToList();
                var matched = Assert.Single(listItems, x => x.GetProperty("userId").GetGuid() == createdUserId);
                Assert.Equal("نواف خالد سعيد العتيبي", matched.GetProperty("fullName").GetString());

                var segCounts = listData.GetProperty("segmentCounts");
                Assert.True(segCounts.GetProperty("pendingDeletion").GetInt32() >= 1);
                Assert.True(segCounts.TryGetProperty("new", out _));
                Assert.True(segCounts.TryGetProperty("verified", out _));
                Assert.True(segCounts.TryGetProperty("lockedBanned", out _));
                Assert.True(segCounts.TryGetProperty("archived", out _));
            }

            var plusPhoneResp = await client.GetAsync($"/api/v1/admin/identity/users?search={Uri.EscapeDataString($"+967{testPhone}")}&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, plusPhoneResp.StatusCode);
            using (var plusPhoneJson = JsonDocument.Parse(await plusPhoneResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.Contains(
                    plusPhoneJson.RootElement.GetProperty("data").GetProperty("items").EnumerateArray(),
                    x => x.GetProperty("userId").GetGuid() == createdUserId);
            }

            var secondNameResp = await client.GetAsync($"/api/v1/admin/identity/users?search={Uri.EscapeDataString("خالد")}&verificationStatus=UNVERIFIED&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, secondNameResp.StatusCode);
            using (var secondNameJson = JsonDocument.Parse(await secondNameResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.Contains(
                    secondNameJson.RootElement.GetProperty("data").GetProperty("items").EnumerateArray(),
                    x => x.GetProperty("userId").GetGuid() == createdUserId);
            }

            var rejectedFilterResp = await client.GetAsync($"/api/v1/admin/identity/users?search={testPhone}&verificationStatus=REJECTED&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, rejectedFilterResp.StatusCode);
            using (var rejectedJson = JsonDocument.Parse(await rejectedFilterResp.Content.ReadAsStringAsync(ct)))
            {
                var rejData = rejectedJson.RootElement.GetProperty("data");
                Assert.DoesNotContain(
                    rejData.GetProperty("items").EnumerateArray(),
                    x => x.GetProperty("userId").GetGuid() == createdUserId);
                Assert.True(rejData.GetProperty("segmentCounts").GetProperty("pendingDeletion").GetInt32() >= 1);
            }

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

            // 5b. Lock with past lockedUntil returns 400 BadRequest
            var pastLockResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/users/{createdUserId}/lock",
                new { rowVersion = userRowVersion, lockedUntil = DateTimeOffset.UtcNow.AddMinutes(-10), reason = "Past lock test" },
                ct);
            Assert.Equal(HttpStatusCode.BadRequest, pastLockResp.StatusCode);

            // 5c. Ban on PENDING_DELETION user returns 409 Conflict
            var banPendingResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/users/{createdUserId}/ban",
                new { rowVersion = userRowVersion, reason = "Ban pending deletion test" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, banPendingResp.StatusCode);

            // 5d. ChangePhone on PENDING_DELETION user returns 409 Conflict
            var changePhonePendingResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/users/{createdUserId}/change-phone",
                new { rowVersion = userRowVersion, countryCode = "+967", phoneNumber = "779999888", reason = "Phone change on pending deletion" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, changePhonePendingResp.StatusCode);

            // 5e. PortalAccount Unsuspend/Restore on PENDING_DELETION user returns 409 Conflict
            var portalAccountId = detailJson.RootElement.GetProperty("data").GetProperty("portalAccounts")[0].GetProperty("accountId").GetGuid();
            var portalAccountRv = detailJson.RootElement.GetProperty("data").GetProperty("portalAccounts")[0].GetProperty("rowVersion").GetString();
            var unsuspendPendingResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/users/{createdUserId}/accounts/{portalAccountId}/unsuspend",
                new { rowVersion = portalAccountRv, reason = "Unsuspend on pending deletion" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, unsuspendPendingResp.StatusCode);
            var restorePendingResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/users/{createdUserId}/accounts/{portalAccountId}/restore",
                new { rowVersion = portalAccountRv, reason = "Restore on pending deletion" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, restorePendingResp.StatusCode);

            // 5f. Mandatory reason on RevokeSession, RevokeAllSessions, ResetOtpRateLimit returns 400 BadRequest
            var emptyRevokeAllResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/users/{createdUserId}/sessions/revoke-all",
                new { reason = "" },
                ct);
            Assert.Equal(HttpStatusCode.BadRequest, emptyRevokeAllResp.StatusCode);
            var emptyResetOtpResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/users/{createdUserId}/otp-rate-limit/reset",
                new { reason = "abc" },
                ct);
            Assert.Equal(HttpStatusCode.BadRequest, emptyResetOtpResp.StatusCode);
            var emptyRevokeSingleResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/users/{createdUserId}/sessions/{Guid.NewGuid()}/revoke",
                new { reason = "  " },
                ct);
            Assert.Equal(HttpStatusCode.BadRequest, emptyRevokeSingleResp.StatusCode);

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

            // Verify status=HISTORY excludes PENDING requests
            var historyBeforeResp = await client.GetAsync("/api/v1/admin/identity/deletion-requests?status=HISTORY&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, historyBeforeResp.StatusCode);
            using (var historyBeforeJson = JsonDocument.Parse(await historyBeforeResp.Content.ReadAsStringAsync(ct)))
            {
                foreach (var item in historyBeforeJson.RootElement.GetProperty("data").GetProperty("items").EnumerateArray())
                {
                    Assert.NotEqual("PENDING", item.GetProperty("status").GetString());
                    Assert.NotEqual(requestId.Value, item.GetProperty("requestId").GetGuid());
                }
            }

            var approveResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/deletion-requests/{requestId}/approve",
                new { rowVersion = requestRowVersion, reasonOrNote = "Approved in Wave 6 integration test" },
                ct);
            Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);

            // Verify status=HISTORY now includes the approved request
            var historyAfterResp = await client.GetAsync("/api/v1/admin/identity/deletion-requests?status=history&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, historyAfterResp.StatusCode);
            using (var historyAfterJson = JsonDocument.Parse(await historyAfterResp.Content.ReadAsStringAsync(ct)))
            {
                var foundInHistory = false;
                foreach (var item in historyAfterJson.RootElement.GetProperty("data").GetProperty("items").EnumerateArray())
                {
                    Assert.NotEqual("PENDING", item.GetProperty("status").GetString());
                    if (item.GetProperty("requestId").GetGuid() == requestId.Value)
                    {
                        foundInHistory = true;
                        Assert.Equal("APPROVED", item.GetProperty("status").GetString());
                    }
                }
                Assert.True(foundInHistory);
            }

            // Verify user detail now shows DELETED and anonymized phone + masked PrimaryDeviceName
            var deletedDetailResp = await client.GetAsync($"/api/v1/admin/identity/users/{createdUserId}", ct);
            Assert.Equal(HttpStatusCode.OK, deletedDetailResp.StatusCode);
            using var deletedDetailJson = JsonDocument.Parse(await deletedDetailResp.Content.ReadAsStringAsync(ct));
            var deletedData = deletedDetailJson.RootElement.GetProperty("data");
            Assert.Equal("DELETED", deletedData.GetProperty("globalStatus").GetString());
            Assert.Equal("********", deletedData.GetProperty("phoneNumber").GetString());
            Assert.Equal(JsonValueKind.Null, deletedData.GetProperty("primaryDeviceName").ValueKind);

            // Verify OTP logs for DELETED user mask CountryCode and PhoneNumber
            var deletedOtpResp = await client.GetAsync($"/api/v1/admin/identity/users/{createdUserId}/otp-logs?page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, deletedOtpResp.StatusCode);
            using var deletedOtpJson = JsonDocument.Parse(await deletedOtpResp.Content.ReadAsStringAsync(ct));
            var otpItems = deletedOtpJson.RootElement.GetProperty("data").GetProperty("items").EnumerateArray().ToList();
            Assert.NotEmpty(otpItems);
            Assert.All(otpItems, otp =>
            {
                Assert.Equal("***", otp.GetProperty("countryCode").GetString());
                Assert.Equal("********", otp.GetProperty("phoneNumber").GetString());
                Assert.True(otp.GetProperty("maxAttempts").GetInt32() >= 3);
            });

            // 7. Verify LockUser persists revoke_reason = 'ADMIN_LOCKED', BanUser persists 'ADMIN_BANNED',
            //    ChangePhone rejects LOCKED with 409 and records old/new phone in audit.logs,
            //    and PortalAccount Restore/Unsuspend on BANNED returns 409.
            var activePhone2 = $"77{Random.Shared.Next(1000000, 9999999)}";
            Guid userId2;
            await using (var scope2 = app.Services.CreateAsyncScope())
            {
                var termsHandler2 = scope2.ServiceProvider.GetRequiredService<GetActiveTermsHandler>();
                var registerHandler2 = scope2.ServiceProvider.GetRequiredService<StartRegistrationHandler>();
                var verifyHandler2 = scope2.ServiceProvider.GetRequiredService<VerifyOtpHandler>();
                var setPasswordHandler2 = scope2.ServiceProvider.GetRequiredService<SetPasswordHandler>();

                var terms2 = await termsHandler2.HandleAsync("SHIPPER", ct);
                Assert.True(terms2.IsSuccess);

                var reg2 = await registerHandler2.HandleAsync(
                    new StartRegistrationCommand("SHIPPER_WEB", "سالم", "علي", "محمد", "الحربي", "+967", activePhone2, terms2.Value.Id, "ar"),
                    ct);
                Assert.True(reg2.IsSuccess);

                var ver2 = await verifyHandler2.HandleAsync(
                    new VerifyOtpCommand("SHIPPER_WEB", "+967", activePhone2, reg2.Value.DevPreviewCode!, "REGISTRATION"),
                    ct);
                Assert.True(ver2.IsSuccess);

                var session2 = await setPasswordHandler2.HandleAsync(
                    new SetPasswordCommand(
                        ver2.Value.SetupToken,
                        "Hamoola2026",
                        "Hamoola2026",
                        new IdentityRefreshMetadata("WEB", "dev-wave6-admin-fixes", "127.0.0.1", "Test")),
                    ct);
                Assert.True(session2.IsSuccess, session2.IsFailure ? session2.Error.Code : string.Empty);
                userId2 = session2.Value.User.UserId;
            }

            try
            {
                var detailResp2 = await client.GetAsync($"/api/v1/admin/identity/users/{userId2}", ct);
                Assert.Equal(HttpStatusCode.OK, detailResp2.StatusCode);
                using var detailJson2 = JsonDocument.Parse(await detailResp2.Content.ReadAsStringAsync(ct));
                var rv2 = detailJson2.RootElement.GetProperty("data").GetProperty("rowVersion").GetString()!;
                var pa2Id = detailJson2.RootElement.GetProperty("data").GetProperty("portalAccounts")[0].GetProperty("accountId").GetGuid();
                var pa2Rv = detailJson2.RootElement.GetProperty("data").GetProperty("portalAccounts")[0].GetProperty("rowVersion").GetString()!;

                // ChangePhone on ACTIVE user succeeds and logs old + new phone in audit.logs
                var newPhone2 = $"77{Random.Shared.Next(1000000, 9999999)}";
                var changePhoneOk = await client.PostAsJsonAsync(
                    $"/api/v1/admin/identity/users/{userId2}/change-phone",
                    new { rowVersion = rv2, countryCode = "+967", phoneNumber = newPhone2, reason = "User verified new SIM" },
                    ct);
                Assert.Equal(HttpStatusCode.OK, changePhoneOk.StatusCode);

                await using (var checkScope = app.Services.CreateAsyncScope())
                {
                    var db = checkScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
                    var conn = db.Database.GetDbConnection();
                    await conn.OpenAsync(ct);
                    await using var cmd = conn.CreateCommand();
                    cmd.CommandText = "SELECT reason FROM audit.logs WHERE target_id = @uid AND action_code = 'IDENTITY_USER_PHONE_CHANGED' ORDER BY created_at DESC LIMIT 1";
                    var p = cmd.CreateParameter();
                    p.ParameterName = "uid";
                    p.Value = userId2;
                    cmd.Parameters.Add(p);
                    var auditReason = (string?)await cmd.ExecuteScalarAsync(ct);
                    Assert.NotNull(auditReason);
                    Assert.Contains($"+967{activePhone2}", auditReason);
                    Assert.Contains($"+967{newPhone2}", auditReason);
                }

                // Re-login to create a fresh active refresh token, then LockUser -> revoke_reason = 'ADMIN_LOCKED'
                await using (var loginScope = app.Services.CreateAsyncScope())
                {
                    var loginHandler = loginScope.ServiceProvider.GetRequiredService<LoginHandler>();
                    var loginAfterPhone = await loginHandler.HandleAsync(
                        new LoginCommand(
                            "SHIPPER_WEB",
                            "+967",
                            newPhone2,
                            "Hamoola2026",
                            new IdentityRefreshMetadata("WEB", "dev-wave6-admin-fixes", "127.0.0.1", "Test")),
                        ct);
                    Assert.True(loginAfterPhone.IsSuccess);
                }

                var detailAfterPhone = await client.GetAsync($"/api/v1/admin/identity/users/{userId2}", ct);
                using var detailJsonAfterPhone = JsonDocument.Parse(await detailAfterPhone.Content.ReadAsStringAsync(ct));
                rv2 = detailJsonAfterPhone.RootElement.GetProperty("data").GetProperty("rowVersion").GetString()!;

                var lockOk = await client.PostAsJsonAsync(
                    $"/api/v1/admin/identity/users/{userId2}/lock",
                    new { rowVersion = rv2, lockedUntil = DateTimeOffset.UtcNow.AddHours(2), reason = "Security lock test" },
                    ct);
                Assert.Equal(HttpStatusCode.OK, lockOk.StatusCode);

                await using (var checkScope = app.Services.CreateAsyncScope())
                {
                    var db = checkScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
                    var latestRevokeReason = await db.Set<IdentityRefreshToken>()
                        .Where(x => x.UserId == userId2)
                        .OrderByDescending(x => x.CreatedAt)
                        .Select(x => x.RevokeReason)
                        .FirstOrDefaultAsync(ct);
                    Assert.Equal("ADMIN_LOCKED", latestRevokeReason);
                }

                // ChangePhone on LOCKED user returns 409 Conflict
                var detailLocked = await client.GetAsync($"/api/v1/admin/identity/users/{userId2}", ct);
                using var detailJsonLocked = JsonDocument.Parse(await detailLocked.Content.ReadAsStringAsync(ct));
                rv2 = detailJsonLocked.RootElement.GetProperty("data").GetProperty("rowVersion").GetString()!;
                var changePhoneLocked = await client.PostAsJsonAsync(
                    $"/api/v1/admin/identity/users/{userId2}/change-phone",
                    new { rowVersion = rv2, countryCode = "+967", phoneNumber = $"77{Random.Shared.Next(1000000, 9999999)}", reason = "Should fail when locked" },
                    ct);
                Assert.Equal(HttpStatusCode.Conflict, changePhoneLocked.StatusCode);

                // Unlock, re-login, then BanUser -> revoke_reason = 'ADMIN_BANNED'
                var unlockOk = await client.PostAsJsonAsync(
                    $"/api/v1/admin/identity/users/{userId2}/unlock",
                    new { rowVersion = rv2, reason = "Unlock for ban test" },
                    ct);
                Assert.Equal(HttpStatusCode.OK, unlockOk.StatusCode);

                await using (var loginScope2 = app.Services.CreateAsyncScope())
                {
                    var loginHandler2 = loginScope2.ServiceProvider.GetRequiredService<LoginHandler>();
                    var loginBeforeBan = await loginHandler2.HandleAsync(
                        new LoginCommand(
                            "SHIPPER_WEB",
                            "+967",
                            newPhone2,
                            "Hamoola2026",
                            new IdentityRefreshMetadata("WEB", "dev-wave6-admin-fixes", "127.0.0.1", "Test")),
                        ct);
                    Assert.True(loginBeforeBan.IsSuccess);
                }

                var detailBeforeBan = await client.GetAsync($"/api/v1/admin/identity/users/{userId2}", ct);
                using var detailJsonBeforeBan = JsonDocument.Parse(await detailBeforeBan.Content.ReadAsStringAsync(ct));
                rv2 = detailJsonBeforeBan.RootElement.GetProperty("data").GetProperty("rowVersion").GetString()!;

                var banOk = await client.PostAsJsonAsync(
                    $"/api/v1/admin/identity/users/{userId2}/ban",
                    new { rowVersion = rv2, reason = "Permanent ban test" },
                    ct);
                Assert.Equal(HttpStatusCode.OK, banOk.StatusCode);

                await using (var checkScope = app.Services.CreateAsyncScope())
                {
                    var db = checkScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
                    var latestRevokeReason = await db.Set<IdentityRefreshToken>()
                        .Where(x => x.UserId == userId2)
                        .OrderByDescending(x => x.CreatedAt)
                        .Select(x => x.RevokeReason)
                        .FirstOrDefaultAsync(ct);
                    Assert.Equal("ADMIN_BANNED", latestRevokeReason);
                }

                // PortalAccount Unsuspend/Restore on BANNED user returns 409 Conflict
                var unsuspendBanned = await client.PostAsJsonAsync(
                    $"/api/v1/admin/identity/users/{userId2}/accounts/{pa2Id}/unsuspend",
                    new { rowVersion = pa2Rv, reason = "Unsuspend on banned user" },
                    ct);
                Assert.Equal(HttpStatusCode.Conflict, unsuspendBanned.StatusCode);
                var restoreBanned = await client.PostAsJsonAsync(
                    $"/api/v1/admin/identity/users/{userId2}/accounts/{pa2Id}/restore",
                    new { rowVersion = pa2Rv, reason = "Restore on banned user" },
                    ct);
                Assert.Equal(HttpStatusCode.Conflict, restoreBanned.StatusCode);
            }
            finally
            {
                await using var cleanupScope2 = app.Services.CreateAsyncScope();
                var db2 = cleanupScope2.ServiceProvider.GetRequiredService<IdentityDbContext>();
                await db2.Database.ExecuteSqlInterpolatedAsync(
                    $"""
                    DELETE FROM identity.account_deletion_requests WHERE user_id = {userId2};
                    DELETE FROM identity.otp_verifications WHERE user_id = {userId2};
                    DELETE FROM identity.refresh_tokens WHERE user_id = {userId2};
                    DELETE FROM identity.user_portal_accounts WHERE user_id = {userId2};
                    DELETE FROM identity.users WHERE id = {userId2};
                    """,
                    ct);
            }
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

    [Fact]
    public async Task ResetOtpRateLimit_UnblocksHourlyCapAndCooldown_InLiveDatabase()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var sp = BuildServiceProvider();

        var suffix = Random.Shared.Next(100000, 999999).ToString();
        var phone = $"779{suffix}";
        var now = DateTimeOffset.UtcNow;
        var user = User.CreateUnverified(
            "+967",
            phone,
            Hamoola.Modules.Identity.Domain.Enums.UserRole.Shipper,
            "Test",
            "User",
            "Otp",
            "Reset",
            "ar",
            now);

        await using (var setupScope = sp.CreateAsyncScope())
        {
            var db = setupScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
            db.Set<User>().Add(user);
            await db.SaveChangesAsync(ct);
        }

        try
        {
            await using var scope = sp.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
            var policyProvider = scope.ServiceProvider.GetRequiredService<IOtpPolicyProvider>();
            var dispatcher = scope.ServiceProvider.GetRequiredService<OtpChallengeDispatcher>();
            var regRepo = scope.ServiceProvider.GetRequiredService<IRegistrationRepository>();
            var sessionAdminRepo = scope.ServiceProvider.GetRequiredService<IIdentitySessionAdminRepository>();

            var policy = await policyProvider.GetPolicyAsync(ct);

            // Seed MaxRequestsPerHour OTPs in the last hour; the most recent one is 5 seconds ago (inside both 1h cap and 60s cooldown)
            for (var i = 0; i < policy.MaxRequestsPerHour; i++)
            {
                var createdAt = i == policy.MaxRequestsPerHour - 1
                    ? now.AddSeconds(-5)
                    : now.AddMinutes(-(10 + i));
                var otp = OtpVerification.Create(
                    Guid.CreateVersion7(),
                    user.Id,
                    "SHIPPER_WEB",
                    "+967",
                    phone,
                    Hamoola.Modules.Identity.Domain.Enums.OtpPurpose.Registration,
                    "seed-hash",
                    createdAt.AddSeconds(policy.ExpirySeconds),
                    createdAt);
                db.Set<OtpVerification>().Add(otp);
            }
            await db.SaveChangesAsync(ct);

            // Before reset: blocked by cooldown (and hourly cap)
            var blockedBeforeReset = await dispatcher.IssueAndSendAsync(
                user.Id,
                "SHIPPER_WEB",
                "+967",
                phone,
                Hamoola.Modules.Identity.Domain.Enums.OtpPurpose.Registration,
                "ar",
                (otp, token) => regRepo.SaveOtpChallengeAsync(otp, token),
                ct);
            Assert.True(blockedBeforeReset.IsFailure);
            Assert.Equal(ErrorKind.TooManyRequests, blockedBeforeReset.Error.Kind);

            // Admin resets OTP rate limit
            var resetResult = await sessionAdminRepo.ResetOtpRateLimitAsync(user.Id, DateTimeOffset.UtcNow, ct);
            Assert.True(resetResult.IsSuccess);

            // Immediately after reset: both hourly cap and 60s cooldown are unblocked
            var issuedAfterReset = await dispatcher.IssueAndSendAsync(
                user.Id,
                "SHIPPER_WEB",
                "+967",
                phone,
                Hamoola.Modules.Identity.Domain.Enums.OtpPurpose.Registration,
                "ar",
                (otp, token) => regRepo.SaveOtpChallengeAsync(otp, token),
                ct);
            Assert.True(issuedAfterReset.IsSuccess);

            // ListOtpLogsAsync populates MaxAttempts from live OTP policy
            var logs = await sessionAdminRepo.ListOtpLogsAsync(user.Id, null, 1, 20, ct);
            Assert.NotEmpty(logs.Items);
            Assert.All(logs.Items, item => Assert.Equal(policy.MaxAttempts, item.MaxAttempts));
        }
        finally
        {
            await using var cleanupScope = sp.CreateAsyncScope();
            var db = cleanupScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"""
                DELETE FROM identity.otp_verifications WHERE user_id = {user.Id};
                DELETE FROM identity.users WHERE id = {user.Id};
                """,
                ct);
        }
    }

    [Fact]
    public async Task AdminSessionRepository_ExcludesRotated_RejectsExpiredRevoke_AndReturnsUserAgent_InLiveDatabase()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var sp = BuildServiceProvider();

        var suffix = Random.Shared.Next(100000, 999999).ToString();
        var phone = $"778{suffix}";
        var now = DateTimeOffset.UtcNow;
        var user = User.CreateUnverified(
            "+967",
            phone,
            Hamoola.Modules.Identity.Domain.Enums.UserRole.Shipper,
            "Test",
            "User",
            "Session",
            "Admin",
            "ar",
            now);
        var portalAccount = UserPortalAccount.CreateInitial(
            user.Id,
            "SHIPPER_WEB",
            Hamoola.Modules.Identity.Domain.Enums.PortalAccountType.ShipperIndividual,
            now);

        var activeToken = IdentityRefreshToken.Create(
            user.Id,
            portalAccount.Id,
            Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes($"active-{suffix}"))),
            "WEB",
            "dev-active",
            now.AddDays(7),
            now.AddDays(30),
            now,
            "127.0.0.1",
            "Mozilla/5.0 (Hamoola Active)");

        var rotatedToken = IdentityRefreshToken.Create(
            user.Id,
            portalAccount.Id,
            Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes($"rotated-{suffix}"))),
            "WEB",
            "dev-active",
            now.AddDays(7),
            now.AddDays(30),
            now.AddMinutes(-30),
            "127.0.0.1",
            "Mozilla/5.0 (Hamoola Rotated)",
            activeToken.TokenFamilyId);
        rotatedToken.MarkRotated(activeToken.Id, now.AddMinutes(-1));

        var adminRevokedToken = IdentityRefreshToken.Create(
            user.Id,
            portalAccount.Id,
            Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes($"revoked-{suffix}"))),
            "MOBILE",
            "dev-revoked",
            now.AddDays(7),
            now.AddDays(30),
            now.AddMinutes(-20),
            "127.0.0.2",
            "HamoolaApp/1.0");
        adminRevokedToken.Revoke("ADMIN_REVOKED", now.AddMinutes(-10));

        var expiredToken = IdentityRefreshToken.Create(
            user.Id,
            portalAccount.Id,
            Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes($"expired-{suffix}"))),
            "WEB",
            "dev-expired",
            now.AddMinutes(-5),
            now.AddDays(30),
            now.AddHours(-2),
            "127.0.0.3",
            "Mozilla/5.0 (Hamoola Expired)");

        await using (var setupScope = sp.CreateAsyncScope())
        {
            var db = setupScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
            db.Set<User>().Add(user);
            db.Set<UserPortalAccount>().Add(portalAccount);
            db.Set<IdentityRefreshToken>().AddRange(activeToken, rotatedToken, adminRevokedToken, expiredToken);
            await db.SaveChangesAsync(ct);
        }

        try
        {
            await using var scope = sp.CreateAsyncScope();
            var sessionAdminRepo = scope.ServiceProvider.GetRequiredService<IIdentitySessionAdminRepository>();

            // 1. "all" filter excludes ROTATED tokens and includes UserAgent
            var allSessions = await sessionAdminRepo.ListUserSessionsAsync(user.Id, null, 1, 20, now, ct);
            Assert.Equal(3, allSessions.TotalCount);
            Assert.DoesNotContain(allSessions.Items, x => x.RevokeReason == "ROTATED");
            var activeItem = Assert.Single(allSessions.Items, x => x.TokenFamilyId == activeToken.TokenFamilyId);
            Assert.Equal("Mozilla/5.0 (Hamoola Active)", activeItem.UserAgent);

            // 2. "revoked" filter excludes ROTATED tokens
            var revokedSessions = await sessionAdminRepo.ListUserSessionsAsync(user.Id, "REVOKED", 1, 20, now, ct);
            Assert.Equal(2, revokedSessions.TotalCount);
            Assert.DoesNotContain(revokedSessions.Items, x => x.RevokeReason == "ROTATED");
            Assert.Contains(revokedSessions.Items, x => x.TokenFamilyId == adminRevokedToken.TokenFamilyId);
            Assert.Contains(revokedSessions.Items, x => x.TokenFamilyId == expiredToken.TokenFamilyId);

            // 3. RevokeSessionAsync rejects already-expired session with 404 AuthSessionNotFound
            var revokeExpiredResult = await sessionAdminRepo.RevokeSessionAsync(user.Id, expiredToken.TokenFamilyId, now, ct);
            Assert.True(revokeExpiredResult.IsFailure);
            Assert.Equal(ErrorKind.NotFound, revokeExpiredResult.Error.Kind);
            Assert.Equal(IdentityErrors.AuthSessionNotFound, revokeExpiredResult.Error.Code);

            // 4. RevokeAllSessionsAsync revokes only non-expired unrevoked tokens (does not overwrite expired token)
            var revokeAllResult = await sessionAdminRepo.RevokeAllSessionsAsync(user.Id, now, ct);
            Assert.True(revokeAllResult.IsSuccess);

            await using var verifyScope = sp.CreateAsyncScope();
            var verifyDb = verifyScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
            var persistedExpired = await verifyDb.Set<IdentityRefreshToken>()
                .AsNoTracking()
                .SingleAsync(x => x.Id == expiredToken.Id, ct);
            Assert.Null(persistedExpired.RevokedAt);
            Assert.Null(persistedExpired.RevokeReason);

            var persistedActive = await verifyDb.Set<IdentityRefreshToken>()
                .AsNoTracking()
                .SingleAsync(x => x.Id == activeToken.Id, ct);
            Assert.NotNull(persistedActive.RevokedAt);
            Assert.Equal("ADMIN_REVOKED", persistedActive.RevokeReason);
        }
        finally
        {
            await using var cleanupScope = sp.CreateAsyncScope();
            var db = cleanupScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"""
                DELETE FROM identity.refresh_tokens WHERE user_id = {user.Id};
                DELETE FROM identity.user_portal_accounts WHERE user_id = {user.Id};
                DELETE FROM identity.users WHERE id = {user.Id};
                """,
                ct);
        }
    }

    [Fact]
    public async Task AdminDeletionRequests_DeduplicatesPortalAccounts_Searches_Counts_And_PersistsRevokeReason()
    {
        var ct = TestContext.Current.CancellationToken;
        var (app, client, superAdminJwt) = await StartTestServerAsync(ct);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);

        var testPhone = $"77{Random.Shared.Next(1000000, 9999999)}";
        Guid userId = Guid.Empty;
        string customerCode;

        try
        {
            await using (var scope = app.Services.CreateAsyncScope())
            {
                var termsHandler = scope.ServiceProvider.GetRequiredService<GetActiveTermsHandler>();
                var registerHandler = scope.ServiceProvider.GetRequiredService<StartRegistrationHandler>();
                var verifyHandler = scope.ServiceProvider.GetRequiredService<VerifyOtpHandler>();
                var setPasswordHandler = scope.ServiceProvider.GetRequiredService<SetPasswordHandler>();
                var deletionHandler = scope.ServiceProvider.GetRequiredService<RequestAccountDeletionHandler>();
                var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();

                var terms = await termsHandler.HandleAsync("SHIPPER", ct);
                Assert.True(terms.IsSuccess);

                var reg = await registerHandler.HandleAsync(
                    new StartRegistrationCommand("SHIPPER_WEB", "طارق", "سالم", "علي", "العمري", "+967", testPhone, terms.Value.Id, "ar"),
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
                        new IdentityRefreshMetadata("WEB", "deletion-fix-test", "127.0.0.1", "Test")),
                    ct);
                Assert.True(session.IsSuccess);

                userId = session.Value.User.UserId;
                customerCode = session.Value.User.CustomerCode;

                var reqDel = await deletionHandler.HandleAsync(
                    new RequestAccountDeletionCommand(userId, "Hamoola2026", "Duplicate join check"),
                    ct);
                Assert.True(reqDel.IsSuccess);
            }

            // 1. Search by phone on PENDING -> exactly 1 row (no duplicate from 2 portal accounts), pendingCount=1, historyCount=0
            var pendingResp = await client.GetAsync($"/api/v1/admin/identity/deletion-requests?search={testPhone}&status=PENDING&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, pendingResp.StatusCode);
            string requestRowVersion;
            Guid requestId;
            using (var pendingJson = JsonDocument.Parse(await pendingResp.Content.ReadAsStringAsync(ct)))
            {
                var data = pendingJson.RootElement.GetProperty("data");
                Assert.Equal(1, data.GetProperty("totalCount").GetInt32());
                Assert.Equal(1, data.GetProperty("pendingCount").GetInt32());
                Assert.Equal(0, data.GetProperty("historyCount").GetInt32());
                var items = data.GetProperty("items").EnumerateArray().ToList();
                Assert.Single(items);
                requestId = items[0].GetProperty("requestId").GetGuid();
                requestRowVersion = items[0].GetProperty("rowVersion").GetString()!;
            }

            // 2. Reject with reason < 5 chars returns 400 BadRequest
            var shortRejectResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/deletion-requests/{requestId}/reject",
                new { rowVersion = requestRowVersion, reasonOrNote = "abcd" },
                ct);
            Assert.Equal(HttpStatusCode.BadRequest, shortRejectResp.StatusCode);

            // 3. Reject with valid reason -> 200 OK, status=REJECTED filter works, counts update
            var validRejectResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/deletion-requests/{requestId}/reject",
                new { rowVersion = requestRowVersion, reasonOrNote = "Valid reject reason" },
                ct);
            Assert.Equal(HttpStatusCode.OK, validRejectResp.StatusCode);

            var rejectedListResp = await client.GetAsync($"/api/v1/admin/identity/deletion-requests?search={Uri.EscapeDataString("طارق سالم")}&status=REJECTED&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, rejectedListResp.StatusCode);
            using (var rejectedJson = JsonDocument.Parse(await rejectedListResp.Content.ReadAsStringAsync(ct)))
            {
                var data = rejectedJson.RootElement.GetProperty("data");
                Assert.Equal(0, data.GetProperty("pendingCount").GetInt32());
                Assert.Equal(1, data.GetProperty("historyCount").GetInt32());
                Assert.Equal(1, data.GetProperty("totalCount").GetInt32());
                var item = Assert.Single(data.GetProperty("items").EnumerateArray());
                Assert.Equal("REJECTED", item.GetProperty("status").GetString());
            }

            var cancelledListResp = await client.GetAsync($"/api/v1/admin/identity/deletion-requests?search={customerCode}&status=CANCELLED&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, cancelledListResp.StatusCode);
            using (var cancelledJson = JsonDocument.Parse(await cancelledListResp.Content.ReadAsStringAsync(ct)))
            {
                var data = cancelledJson.RootElement.GetProperty("data");
                Assert.Equal(0, data.GetProperty("totalCount").GetInt32());
                Assert.Equal(1, data.GetProperty("historyCount").GetInt32());
                Assert.Empty(data.GetProperty("items").EnumerateArray());
            }

            // 4. Submit second deletion request, test 409 Conflict when user is not PENDING_DELETION, then approve & verify revoke_reason = 'ACCOUNT_DELETED'
            await using (var scope2 = app.Services.CreateAsyncScope())
            {
                var deletionHandler2 = scope2.ServiceProvider.GetRequiredService<RequestAccountDeletionHandler>();
                var reqDel2 = await deletionHandler2.HandleAsync(
                    new RequestAccountDeletionCommand(userId, "Hamoola2026", "Second deletion request"),
                    ct);
                Assert.True(reqDel2.IsSuccess);
            }

            var pendingResp2 = await client.GetAsync($"/api/v1/admin/identity/deletion-requests?search={testPhone}&status=PENDING&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, pendingResp2.StatusCode);
            Guid requestId2;
            string requestRowVersion2;
            using (var pendingJson2 = JsonDocument.Parse(await pendingResp2.Content.ReadAsStringAsync(ct)))
            {
                var item = Assert.Single(pendingJson2.RootElement.GetProperty("data").GetProperty("items").EnumerateArray());
                requestId2 = item.GetProperty("requestId").GetGuid();
                requestRowVersion2 = item.GetProperty("rowVersion").GetString()!;
            }

            // Simulate user not in PENDING_DELETION -> 409 Conflict on both reject and approve
            await using (var stateScope = app.Services.CreateAsyncScope())
            {
                var stateDb = stateScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
                await stateDb.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE identity.users SET global_status = 'ACTIVE' WHERE id = {userId};",
                    ct);
            }

            var conflictApproveResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/deletion-requests/{requestId2}/approve",
                new { rowVersion = requestRowVersion2, reasonOrNote = "Should conflict" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, conflictApproveResp.StatusCode);

            var conflictRejectResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/deletion-requests/{requestId2}/reject",
                new { rowVersion = requestRowVersion2, reasonOrNote = "Should conflict" },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, conflictRejectResp.StatusCode);

            // Restore PENDING_DELETION and seed an active refresh token to verify ApproveDeletionRequestAsync
            // revokes it with 'ACCOUNT_DELETED' before trg_users_revoke_refresh_tokens runs.
            Guid activeTokenId;
            await using (var restoreStateScope = app.Services.CreateAsyncScope())
            {
                var stateDb = restoreStateScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
                await stateDb.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE identity.users SET global_status = 'PENDING_DELETION' WHERE id = {userId};",
                    ct);
                var portalAccountId = await stateDb.Set<UserPortalAccount>()
                    .Where(pa => pa.UserId == userId)
                    .Select(pa => pa.Id)
                    .FirstAsync(ct);
                var now = DateTimeOffset.UtcNow;
                var activeToken = IdentityRefreshToken.Create(
                    userId,
                    portalAccountId,
                    Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes($"approve-active-{userId}"))),
                    "WEB",
                    "deletion-approve-active",
                    now.AddDays(7),
                    now.AddDays(30),
                    now,
                    "127.0.0.1",
                    "Test");
                activeTokenId = activeToken.Id;
                stateDb.Set<IdentityRefreshToken>().Add(activeToken);
                await stateDb.SaveChangesAsync(ct);
            }

            var approveResp = await client.PostAsJsonAsync(
                $"/api/v1/admin/identity/deletion-requests/{requestId2}/approve",
                new { rowVersion = requestRowVersion2, reasonOrNote = "Approved deletion" },
                ct);
            Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);

            // Verify refresh token revoke_reason is 'ACCOUNT_DELETED' (not overwritten by trigger with 'ACTOR_SUSPENDED')
            await using (var verifyScope = app.Services.CreateAsyncScope())
            {
                var verifyDb = verifyScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
                var approvedToken = await verifyDb.Set<IdentityRefreshToken>()
                    .AsNoTracking()
                    .SingleAsync(t => t.Id == activeTokenId, ct);
                Assert.NotNull(approvedToken.RevokedAt);
                Assert.Equal("ACCOUNT_DELETED", approvedToken.RevokeReason);
            }

            // Verify status=APPROVED filter & counts
            var approvedListResp = await client.GetAsync($"/api/v1/admin/identity/deletion-requests?search={customerCode}&status=APPROVED&page=1&pageSize=20", ct);
            Assert.Equal(HttpStatusCode.OK, approvedListResp.StatusCode);
            using (var approvedJson = JsonDocument.Parse(await approvedListResp.Content.ReadAsStringAsync(ct)))
            {
                var data = approvedJson.RootElement.GetProperty("data");
                Assert.Equal(0, data.GetProperty("pendingCount").GetInt32());
                Assert.Equal(2, data.GetProperty("historyCount").GetInt32());
                Assert.Equal(1, data.GetProperty("totalCount").GetInt32());
                var item = Assert.Single(data.GetProperty("items").EnumerateArray());
                Assert.Equal("APPROVED", item.GetProperty("status").GetString());
            }
        }
        finally
        {
            if (userId != Guid.Empty)
            {
                await using var cleanupScope = app.Services.CreateAsyncScope();
                var db = cleanupScope.ServiceProvider.GetRequiredService<IdentityDbContext>();
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"""
                    DELETE FROM identity.account_deletion_requests WHERE user_id = {userId};
                    DELETE FROM identity.otp_verifications WHERE user_id = {userId};
                    DELETE FROM identity.refresh_tokens WHERE user_id = {userId};
                    DELETE FROM identity.user_portal_accounts WHERE user_id = {userId};
                    DELETE FROM identity.users WHERE id = {userId};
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
