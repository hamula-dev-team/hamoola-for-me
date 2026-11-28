using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.APIs;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Infrastructure;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.Governance;

[Collection("DatabaseCollection")]
public sealed class Phase3AccountGovernanceAndAuditIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string ReviewerPhone = "+967770000001";
    private const string ReviewerPassword = "ReviewerDevPass123!";
    private const string SuperAdminPhone = "+967770000002";
    private const string SuperAdminPassword = "SuperAdminDevPass123!";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public Phase3AccountGovernanceAndAuditIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<HttpClient> CreateAdminClientAsync(string phone, string password)
    {
        var client = _factory.CreateClient();
        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/admin/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);

        var body = await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions);
        Assert.NotNull(body?.Data);

        var authed = _factory.CreateClient();
        authed.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", body.Data!.AccessToken);
        return authed;
    }

    private async Task<(Guid UserId, string Phone, string Password)> CreateTestUserAccountAsync(
        UserAccountType accountType)
    {
        using var scope = _factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var umDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var userId = Guid.NewGuid();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        const string password = "StrongUserPass#2026!";

        var user = new ApplicationUser
        {
            Id = userId,
            UserName = phone,
            PhoneNumber = phone,
            PhoneNumberConfirmed = true,
            LockoutEnabled = true,
            CreatedAt = DateTime.UtcNow
        };

        var identityRes = await userManager.CreateAsync(user, password);
        Assert.True(identityRes.Succeeded, string.Join(";", identityRes.Errors.Select(e => e.Description)));

        umDb.UserProfiles.Add(new UserProfile
        {
            Id = userId,
            UserId = userId,
            FullName = $"Test {accountType}",
            AccountType = accountType,
            ProfileType = Enum.Parse<UserProfileType>(accountType.ToString()),
            VerificationStatus = "Verified",
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });

        if (accountType == UserAccountType.TransportCompany)
        {
            umDb.TransportCompanyProfiles.Add(new TransportCompanyProfile
            {
                UserProfileId = userId,
                CompanyNameAr = $"شركة اختبار {userId.ToString("N")[..6]}",
                UpdatedAtUtc = DateTimeOffset.UtcNow
            });
        }

        await umDb.SaveChangesAsync();
        return (userId, phone, password);
    }

    [Fact]
    public void CompositionRoot_UsesScopedPostgreSqlAuditStore_WithoutCaptiveDependencies()
    {
        using var scope = _factory.Services.CreateScope();

        var auditStore = scope.ServiceProvider.GetRequiredService<IAdminAuditStore>();
        var auditWriter = scope.ServiceProvider.GetRequiredService<IAdminAuditWriter>();
        var auditReader = scope.ServiceProvider.GetRequiredService<IAdminAuditGovernanceReader>();
        var auditService = scope.ServiceProvider.GetRequiredService<IAdminAuditService>();
        var statusService = scope.ServiceProvider.GetRequiredService<IAdministrationStatusService>();
        var governanceCoordinator = scope.ServiceProvider.GetRequiredService<IUserAccountGovernanceCoordinator>();

        Assert.IsType<PostgreSqlAdminAuditStore>(auditStore);
        Assert.Same(auditStore, auditWriter);
        Assert.Same(auditStore, auditReader);
        Assert.NotNull(auditService);
        Assert.NotNull(statusService);
        Assert.NotNull(governanceCoordinator);
    }

    [Theory]
    [InlineData(UserAccountType.Customer)]
    [InlineData(UserAccountType.IndividualMerchant)]
    [InlineData(UserAccountType.CompanyMerchant)]
    [InlineData(UserAccountType.Driver)]
    [InlineData(UserAccountType.TransportOffice)]
    [InlineData(UserAccountType.TransportCompany)]
    public async Task AllSixAccountTypes_SupportSuspendReactivateDisableLifecycle_WithDurableAudit(UserAccountType accountType)
    {
        var (userId, _, _) = await CreateTestUserAccountAsync(accountType);
        using var superAdmin = await CreateAdminClientAsync(SuperAdminPhone, SuperAdminPassword);

        // 1. Active -> Suspended
        var suspendResp = await superAdmin.PostAsJsonAsync(
            $"/api/administration/users/{userId}/suspend",
            new UserAccountGovernanceReasonRequest($"Audit hold for {accountType}"));
        Assert.Equal(HttpStatusCode.OK, suspendResp.StatusCode);

        using (var scope1 = _factory.Services.CreateScope())
        {
            var idDb = scope1.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
            var u1 = await idDb.Users.AsNoTracking().SingleAsync(u => u.Id == userId);
            Assert.Equal(AccountStatus.Suspended, u1.AccountStatus);
            Assert.True(u1.IsEnabled);
        }

        // 2. Suspended -> Active (Reactivate)
        var reactivateFromSuspendResp = await superAdmin.PostAsJsonAsync(
            $"/api/administration/users/{userId}/reactivate",
            new UserAccountGovernanceReasonRequest($"Cleared hold for {accountType}"));
        Assert.Equal(HttpStatusCode.OK, reactivateFromSuspendResp.StatusCode);

        // 3. Active -> Disabled
        var disableResp = await superAdmin.PostAsJsonAsync(
            $"/api/administration/users/{userId}/disable",
            new UserAccountGovernanceReasonRequest($"Terminated {accountType}"));
        Assert.Equal(HttpStatusCode.OK, disableResp.StatusCode);

        using (var scope2 = _factory.Services.CreateScope())
        {
            var idDb = scope2.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
            var u2 = await idDb.Users.AsNoTracking().SingleAsync(u => u.Id == userId);
            Assert.Equal(AccountStatus.Disabled, u2.AccountStatus);
            Assert.False(u2.IsEnabled);
        }

        // 4. Disabled -> Active (Reactivate)
        var reactivateFromDisableResp = await superAdmin.PostAsJsonAsync(
            $"/api/administration/users/{userId}/reactivate",
            new UserAccountGovernanceReasonRequest($"Reopened {accountType}"));
        Assert.Equal(HttpStatusCode.OK, reactivateFromDisableResp.StatusCode);

        // 5. Verify durable audit via HTTP API (PostgreSqlAdminAuditStore) + direct DB read
        var auditResp = await superAdmin.GetAsync($"/api/administration/audit/logs?targetId={userId:D}&pageSize=20");
        Assert.Equal(HttpStatusCode.OK, auditResp.StatusCode);
        var auditPage = await auditResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<AdminAuditLogDto>>>(JsonOptions);
        Assert.NotNull(auditPage?.Data);
        Assert.Equal(4, auditPage.Data!.Items.Count);
        Assert.Contains(auditPage.Data.Items, x => x.Action == "UserAccountSuspended");
        Assert.Contains(auditPage.Data.Items, x => x.Action == "UserAccountDisabled");
        Assert.Equal(2, auditPage.Data.Items.Count(x => x.Action == "UserAccountReactivated"));
        Assert.All(auditPage.Data.Items, item =>
        {
            Assert.Equal("SuperAdmin", item.PerformedByRole);
            Assert.Equal("ApplicationUser", item.TargetType);
            Assert.False(string.IsNullOrWhiteSpace(item.MetadataJson));
        });
    }

    [Fact]
    public async Task SuspendedAccount_InvalidatesOldTokens_RestrictsToStatusAndAppeal_BlocksOperational403_AndRequiresFreshLoginAfterReactivation()
    {
        var (userId, phone, password) = await CreateTestUserAccountAsync(UserAccountType.TransportCompany);
        using var anonClient = _factory.CreateClient();

        // 1. Login while Active and confirm operational profile access works
        var activeLoginResp = await anonClient.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, activeLoginResp.StatusCode);
        var activeTokens = (await activeLoginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        using var oldClient = _factory.CreateClient();
        oldClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", activeTokens.AccessToken);
        var profileWhileActive = await oldClient.GetAsync("/api/user-management/profiles/me");
        Assert.Equal(HttpStatusCode.OK, profileWhileActive.StatusCode);

        // 2. Suspend user via Admin endpoint
        const string suspendReason = "Commercial register mismatch detected";
        using var superAdmin = await CreateAdminClientAsync(SuperAdminPhone, SuperAdminPassword);
        var suspendResp = await superAdmin.PostAsJsonAsync(
            $"/api/administration/users/{userId}/suspend",
            new UserAccountGovernanceReasonRequest(suspendReason));
        Assert.Equal(HttpStatusCode.OK, suspendResp.StatusCode);

        // 3. Old pre-suspension Access Token AND Refresh Token must fail immediately (401)
        var oldTokenAfterSuspend = await oldClient.GetAsync("/api/user-management/profiles/me");
        Assert.Equal(HttpStatusCode.Unauthorized, oldTokenAfterSuspend.StatusCode);

        var oldTokenMeAfterSuspend = await oldClient.GetAsync("/api/identity/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, oldTokenMeAfterSuspend.StatusCode);

        var oldRefreshResp = await anonClient.PostAsJsonAsync(
            "/api/identity/auth/refresh",
            new RefreshTokenRequest(activeTokens.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, oldRefreshResp.StatusCode);

        // 4. Admin login for suspended user must be rejected
        var suspendedAdminLogin = await anonClient.PostAsJsonAsync("/api/identity/auth/admin/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.Unauthorized, suspendedAdminLogin.StatusCode);

        // 5. Normal login returns a restricted Access Token
        var restrictedLoginResp = await anonClient.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, restrictedLoginResp.StatusCode);
        var restrictedTokens = (await restrictedLoginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var jwtClaims = new JwtSecurityTokenHandler().ReadJwtToken(restrictedTokens.AccessToken).Claims.ToList();
        Assert.Equal("Suspended", jwtClaims.Single(c => c.Type == IdentityAccessTokenClaims.AccountStatus).Value);
        Assert.Equal(IdentityAccessScopes.RestrictedSuspended, jwtClaims.Single(c => c.Type == IdentityAccessTokenClaims.AccessScope).Value);
        Assert.DoesNotContain(jwtClaims, c => c.Type == ClaimTypes.Role);

        using var suspendedClient = _factory.CreateClient();
        suspendedClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", restrictedTokens.AccessToken);

        // 6. Restricted token CAN access /auth/me, /auth/suspension, and /auth/suspension/appeal
        var meResp = await suspendedClient.GetAsync("/api/identity/auth/me");
        Assert.Equal(HttpStatusCode.OK, meResp.StatusCode);
        var meBody = (await meResp.Content.ReadFromJsonAsync<ApiResponse<IdentityCurrentUserView>>(JsonOptions))!.Data!;
        Assert.Equal(AccountStatus.Suspended, meBody.AccountStatus);
        Assert.True(meBody.IsRestrictedAccess);

        var suspensionStatusResp = await suspendedClient.GetAsync("/api/identity/auth/suspension");
        Assert.Equal(HttpStatusCode.OK, suspensionStatusResp.StatusCode);
        var suspensionStatus = (await suspensionStatusResp.Content.ReadFromJsonAsync<ApiResponse<SuspendedAccountStatusView>>(JsonOptions))!.Data!;
        Assert.Equal(suspendReason, suspensionStatus.Reason);
        Assert.Equal(AccountStatus.Suspended, suspensionStatus.AccountStatus);

        var appealResp = await suspendedClient.PostAsJsonAsync(
            "/api/identity/auth/suspension/appeal",
            new SubmitSuspensionAppealRequest("Attached updated commercial extract in review ticket.", "+967771112233"));
        Assert.Equal(HttpStatusCode.OK, appealResp.StatusCode);

        // Appeal recorded cleanly in durable PostgreSQL audit log
        var appealAuditResp = await superAdmin.GetAsync($"/api/administration/audit/logs?action=SuspendedAccountAppealSubmitted&targetId={userId:D}");
        Assert.Equal(HttpStatusCode.OK, appealAuditResp.StatusCode);
        var appealAudit = (await appealAuditResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<AdminAuditLogDto>>>(JsonOptions))!.Data!;
        Assert.Single(appealAudit.Items);

        // 7. Restricted token MUST be blocked (403 ACCOUNT_SUSPENDED) across operational endpoints
        var blockedProfile = await suspendedClient.GetAsync("/api/user-management/profiles/me");
        Assert.Equal(HttpStatusCode.Forbidden, blockedProfile.StatusCode);
        var blockedBody = await blockedProfile.Content.ReadAsStringAsync();
        Assert.Contains("ACCOUNT_SUSPENDED", blockedBody);

        var blockedSessions = await suspendedClient.GetAsync("/api/identity/sessions/current");
        Assert.Equal(HttpStatusCode.Forbidden, blockedSessions.StatusCode);

        var blockedPasswordChange = await suspendedClient.PostAsJsonAsync("/api/identity/password/change", new
        {
            currentPassword = password,
            newPassword = "NewStrongPassword#2026!",
            confirmNewPassword = "NewStrongPassword#2026!"
        });
        Assert.Equal(HttpStatusCode.Forbidden, blockedPasswordChange.StatusCode);

        var restrictedRefreshResp = await anonClient.PostAsJsonAsync(
            "/api/identity/auth/refresh",
            new RefreshTokenRequest(restrictedTokens.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, restrictedRefreshResp.StatusCode);

        // 8. Reactivate account -> old restricted token must now be invalid (requires fresh authentication)
        var reactivateResp = await superAdmin.PostAsJsonAsync(
            $"/api/administration/users/{userId}/reactivate",
            new UserAccountGovernanceReasonRequest("Appeal verified"));
        Assert.Equal(HttpStatusCode.OK, reactivateResp.StatusCode);

        var restrictedTokenAfterReactivation = await suspendedClient.GetAsync("/api/identity/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, restrictedTokenAfterReactivation.StatusCode);

        // Fresh login after reactivation grants full operational access
        var freshLoginResp = await anonClient.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, freshLoginResp.StatusCode);
        var freshTokens = (await freshLoginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        using var freshClient = _factory.CreateClient();
        freshClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", freshTokens.AccessToken);
        var freshProfileResp = await freshClient.GetAsync("/api/user-management/profiles/me");
        Assert.Equal(HttpStatusCode.OK, freshProfileResp.StatusCode);
    }

    [Fact]
    public async Task AccountSecurityController_WritesPermanentAudit_AndAuthorizationBlocksNonAdminGovernanceCalls()
    {
        var (userId, phone, password) = await CreateTestUserAccountAsync(UserAccountType.Driver);
        using var superAdmin = await CreateAdminClientAsync(SuperAdminPhone, SuperAdminPassword);
        using var reviewer = await CreateAdminClientAsync(ReviewerPhone, ReviewerPassword);

        // Reviewer cannot suspend/disable general user account
        var reviewerForbidden = await reviewer.PostAsJsonAsync(
            $"/api/administration/users/{userId}/suspend",
            new UserAccountGovernanceReasonRequest("Not allowed"));
        Assert.Equal(HttpStatusCode.Forbidden, reviewerForbidden.StatusCode);

        // AccountSecurityController disables through unified IUserAccountGovernanceCoordinator + PostgreSqlAdminAuditStore
        var secDisable = await superAdmin.PostAsJsonAsync(
            $"/api/identity/accounts/{userId}/disable",
            new { reason = "Unified security disable" });
        Assert.Equal(HttpStatusCode.OK, secDisable.StatusCode);

        // Disabled account cannot log in
        using var anonClient = _factory.CreateClient();
        var disabledLogin = await anonClient.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.Unauthorized, disabledLogin.StatusCode);

        // Disabled -> Suspended direct transition rejected (409)
        var disabledToSuspend = await superAdmin.PostAsJsonAsync(
            $"/api/administration/users/{userId}/suspend",
            new UserAccountGovernanceReasonRequest("Cannot downgrade disabled"));
        Assert.Equal(HttpStatusCode.Conflict, disabledToSuspend.StatusCode);

        // Verify permanent audit log from AccountSecurityController path
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var auditEntry = await adminDb.AdminAuditLogs.AsNoTracking()
            .OrderByDescending(l => l.TimestampUtc)
            .FirstOrDefaultAsync(l => l.TargetId == userId.ToString("D") && l.Action == "UserAccountDisabled");
        Assert.NotNull(auditEntry);
        Assert.Contains("Unified security disable", auditEntry!.Details);
    }

    [Fact]
    public async Task AtomicGovernanceTransaction_RollsBackStatusStampSessionsAndAudit_WhenAuditWriterThrows()
    {
        var (userId, phone, password) = await CreateTestUserAccountAsync(UserAccountType.Customer);
        using var anonClient = _factory.CreateClient();
        var loginResp = await anonClient.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);

        string originalSecurityStamp;
        Guid sessionId;
        using (var preScope = _factory.Services.CreateScope())
        {
            var idDb = preScope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
            var user = await idDb.Users.AsNoTracking().SingleAsync(u => u.Id == userId);
            originalSecurityStamp = user.SecurityStamp!;
            var session = await idDb.UserSessions.AsNoTracking().SingleAsync(s => s.UserId == userId && s.IsActive);
            sessionId = session.Id;
        }

        using var failingFactory = new PostgreSqlHamoolaWebApplicationFactory(
            new Dictionary<string, string?>(),
            services => services.AddScoped<IAdminAuditWriter, ThrowingAdminAuditWriter>());

        using var failScope = failingFactory.Services.CreateScope();
        var coordinator = failScope.ServiceProvider.GetRequiredService<IUserAccountGovernanceCoordinator>();

        var result = await coordinator.SuspendAccountAsync(new UserAccountSuspendRequest(
            userId,
            Guid.NewGuid(),
            "Simulated audit failure rollback test",
            DateTimeOffset.UtcNow,
            PerformedByRole: "SuperAdmin",
            IpAddress: "127.0.0.1",
            CorrelationId: "corr-rollback-1"));

        Assert.False(result.Succeeded);
        Assert.Equal(500, result.StatusCode);

        using var verifyScope = _factory.Services.CreateScope();
        var verifyIdentityDb = verifyScope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var verifyAdminDb = verifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

        var unchangedUser = await verifyIdentityDb.Users.AsNoTracking().SingleAsync(u => u.Id == userId);
        Assert.Equal(AccountStatus.Active, unchangedUser.AccountStatus);
        Assert.True(unchangedUser.IsEnabled);
        Assert.Equal(originalSecurityStamp, unchangedUser.SecurityStamp);

        var unchangedSession = await verifyIdentityDb.UserSessions.AsNoTracking().SingleAsync(s => s.Id == sessionId);
        Assert.True(unchangedSession.IsActive);
        Assert.Null(unchangedSession.RevokedAtUtc);

        var unchangedTokens = await verifyIdentityDb.RefreshTokens.AsNoTracking()
            .Where(rt => rt.SessionId == sessionId)
            .ToListAsync();
        Assert.All(unchangedTokens, rt => Assert.False(rt.IsRevoked));

        var leakedAudit = await verifyAdminDb.AdminAuditLogs.AsNoTracking()
            .AnyAsync(a => a.TargetId == userId.ToString("D") && a.Action == "UserAccountSuspended");
        Assert.False(leakedAudit);
    }

    private sealed class ThrowingAdminAuditWriter : IAdminAuditWriter
    {
        public Task WriteAsync(AdminAuditWriteRequest request, CancellationToken cancellationToken = default) =>
            throw new InvalidOperationException("Simulated PostgreSQL audit persistence failure.");
    }
}

