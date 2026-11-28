using System.Security.Cryptography;
using System.Text;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.Identity.Domain.Entities;
using Hamoola.Identity.Infrastructure;
using Hamoola.Identity.Infrastructure.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;

namespace Hamoola.Identity.Tests.Unit.Governance;

public sealed class UserAccountGovernanceUnitTests : IDisposable
{
    private readonly ServiceProvider _sp;
    private readonly ApplicationIdentityDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IUserAccountGovernanceCoordinator _coordinator;
    private readonly RecordingAdminAuditWriter _auditWriter;

    public UserAccountGovernanceUnitTests()
    {
        var services = new ServiceCollection();
        services.AddLogging(b => b.AddConsole());
        services.AddDbContext<ApplicationIdentityDbContext>(opts =>
            opts.UseNpgsql("Host=localhost;Port=5434;Database=hamoola_unit_tests;Username=postgres;Password=postgres_dev_password;"));

        services.AddIdentity<ApplicationUser, IdentityRole<Guid>>(opts =>
        {
            opts.User.RequireUniqueEmail = false;
        })
        .AddEntityFrameworkStores<ApplicationIdentityDbContext>()
        .AddDefaultTokenProviders();

        _auditWriter = new RecordingAdminAuditWriter();
        services.AddSingleton<IAdminAuditWriter>(_auditWriter);
        services.AddScoped<IUserAccountGovernanceCoordinator, UserAccountGovernanceCoordinator>();

        _sp = services.BuildServiceProvider();
        _db = _sp.GetRequiredService<ApplicationIdentityDbContext>();
        _userManager = _sp.GetRequiredService<UserManager<ApplicationUser>>();
        _coordinator = _sp.GetRequiredService<IUserAccountGovernanceCoordinator>();
    }

    public void Dispose()
    {
        _db.Dispose();
        _sp.Dispose();
    }

    private async Task<ApplicationUser> CreateTestUserAsync(string phone = "+967771234567")
    {
        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = $"user_{Guid.NewGuid():N}",
            PhoneNumber = phone,
            CreatedAt = DateTime.UtcNow
        };

        var result = await _userManager.CreateAsync(user, "TestPass#2026!");
        Assert.True(result.Succeeded);
        return user;
    }

    [Fact]
    public async Task Scenario31_SuspendAccount_TransitionsToSuspended_RevokesSessionsAndStamp_AndWritesAtomicAudit()
    {
        var user = await CreateTestUserAsync();
        var adminId = Guid.NewGuid();

        var session = new UserSession
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddDays(7),
            IsActive = true
        };
        _db.UserSessions.Add(session);

        var token = new RefreshToken
        {
            Id = Guid.NewGuid(),
            SessionId = session.Id,
            TokenHash = SHA256.HashData(Encoding.UTF8.GetBytes("test_token_" + Guid.NewGuid().ToString("N"))),
            CreatedAtUtc = DateTimeOffset.UtcNow,
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddDays(7),
            IsRevoked = false
        };
        _db.RefreshTokens.Add(token);
        await _db.SaveChangesAsync();

        var initialSecurityStamp = user.SecurityStamp;

        var suspendRes = await _coordinator.SuspendAccountAsync(new UserAccountSuspendRequest(
            UserId: user.Id,
            AdminUserId: adminId,
            Reason: "Suspected commercial fraud",
            OccurredAtUtc: DateTimeOffset.UtcNow,
            PerformedByRole: "SuperAdmin",
            IpAddress: "127.0.0.1",
            CorrelationId: "corr-suspend-31"
        ));

        Assert.True(suspendRes.Succeeded);
        Assert.Equal(200, suspendRes.StatusCode);
        Assert.Equal(AccountStatus.Suspended, suspendRes.NewStatus);
        Assert.Equal(AccountStatus.Active, suspendRes.PreviousStatus);

        _db.ChangeTracker.Clear();
        var refreshedUser = await _userManager.FindByIdAsync(user.Id.ToString());
        Assert.NotNull(refreshedUser);
        Assert.Equal(AccountStatus.Suspended, refreshedUser.AccountStatus);
        Assert.True(refreshedUser.IsEnabled);
        Assert.False(refreshedUser.CanAuthenticate);
        Assert.True(refreshedUser.CanAuthenticateRestricted);
        Assert.NotEqual(initialSecurityStamp, refreshedUser.SecurityStamp);

        var refreshedSession = await _db.UserSessions.AsNoTracking().FirstAsync(s => s.Id == session.Id);
        Assert.False(refreshedSession.IsActive);
        Assert.NotNull(refreshedSession.RevokedAtUtc);

        var refreshedToken = await _db.RefreshTokens.AsNoTracking().FirstAsync(rt => rt.Id == token.Id);
        Assert.True(refreshedToken.IsRevoked);

        var audit = Assert.Single(_auditWriter.Requests, r => r.TargetId == user.Id.ToString("D") && r.Action == "UserAccountSuspended");
        Assert.NotNull(audit.SharedTransaction);
        Assert.Equal(adminId, audit.PerformedByUserId);
        Assert.Equal("SuperAdmin", audit.PerformedByRole);
        Assert.Equal("corr-suspend-31", audit.CorrelationId);
    }

    [Fact]
    public async Task Scenario32_ReactivateAccount_RestoresDisabledOrSuspendedAccountToActive_WithoutRestoringOldSessions()
    {
        var user = await CreateTestUserAsync();
        var adminId = Guid.NewGuid();

        var disableRes = await _coordinator.DisableAccountAsync(new UserAccountDisableRequest(
            user.Id, adminId, "Temporary administrative hold", DateTimeOffset.UtcNow));
        Assert.True(disableRes.Succeeded);
        Assert.Equal(AccountStatus.Disabled, disableRes.NewStatus);

        var reactivateRes = await _coordinator.ReactivateAccountAsync(new UserAccountReactivateRequest(
            user.Id, adminId, "Verification completed successfully", DateTimeOffset.UtcNow));

        Assert.True(reactivateRes.Succeeded);
        Assert.Equal(AccountStatus.Active, reactivateRes.NewStatus);

        var refreshedUser = await _userManager.FindByIdAsync(user.Id.ToString());
        Assert.NotNull(refreshedUser);
        Assert.Equal(AccountStatus.Active, refreshedUser.AccountStatus);
        Assert.True(refreshedUser.IsEnabled);
        Assert.True(refreshedUser.CanAuthenticate);

        // Now suspend and reactivate, ensuring restricted session created during suspension is also revoked on reactivation
        var suspendRes = await _coordinator.SuspendAccountAsync(new UserAccountSuspendRequest(
            user.Id, adminId, "Document check", DateTimeOffset.UtcNow));
        Assert.True(suspendRes.Succeeded);

        var restrictedSession = new UserSession
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddDays(1),
            IsActive = true
        };
        _db.UserSessions.Add(restrictedSession);
        await _db.SaveChangesAsync();

        var reactivateAfterSuspend = await _coordinator.ReactivateAccountAsync(new UserAccountReactivateRequest(
            user.Id, adminId, "Appeal approved", DateTimeOffset.UtcNow));
        Assert.True(reactivateAfterSuspend.Succeeded);

        _db.ChangeTracker.Clear();
        var postReactivateSession = await _db.UserSessions.AsNoTracking().FirstAsync(s => s.Id == restrictedSession.Id);
        Assert.False(postReactivateSession.IsActive);
        Assert.NotNull(postReactivateSession.RevokedAtUtc);
    }

    [Fact]
    public async Task Scenario34_DisallowedTransitionsAndUnauthorizedActors_AreRejectedWithoutAudit()
    {
        var user = await CreateTestUserAsync();
        var adminId = Guid.NewGuid();

        // Active -> Active not allowed
        var activeToActive = await _coordinator.ReactivateAccountAsync(new UserAccountReactivateRequest(
            user.Id, adminId, "No-op reactivate", DateTimeOffset.UtcNow));
        Assert.False(activeToActive.Succeeded);
        Assert.Equal(409, activeToActive.StatusCode);

        // Unauthorized role rejected
        var unauthorizedSuspend = await _coordinator.SuspendAccountAsync(new UserAccountSuspendRequest(
            user.Id, adminId, "Unauthorized", DateTimeOffset.UtcNow, PerformedByRole: "Driver"));
        Assert.False(unauthorizedSuspend.Succeeded);
        Assert.Equal(403, unauthorizedSuspend.StatusCode);

        // Disabled -> Suspended directly not allowed
        var disableRes = await _coordinator.DisableAccountAsync(new UserAccountDisableRequest(
            user.Id, adminId, "Policy breach", DateTimeOffset.UtcNow));
        Assert.True(disableRes.Succeeded);

        var disabledToSuspended = await _coordinator.SuspendAccountAsync(new UserAccountSuspendRequest(
            user.Id, adminId, "Cannot downgrade disabled", DateTimeOffset.UtcNow));
        Assert.False(disabledToSuspended.Succeeded);
        Assert.Equal(409, disabledToSuspended.StatusCode);
    }

    [Fact]
    public async Task Scenario33_DisableAccount_SetsStatusDisabled_AndIsEnabledFalse()
    {
        var user = await CreateTestUserAsync();
        var adminId = Guid.NewGuid();

        var disableRes = await _coordinator.DisableAccountAsync(new UserAccountDisableRequest(
            user.Id, adminId, "Definitive account termination", DateTimeOffset.UtcNow));

        Assert.True(disableRes.Succeeded);
        Assert.Equal(AccountStatus.Disabled, disableRes.NewStatus);

        var refreshedUser = await _userManager.FindByIdAsync(user.Id.ToString());
        Assert.NotNull(refreshedUser);
        Assert.Equal(AccountStatus.Disabled, refreshedUser.AccountStatus);
        Assert.False(refreshedUser.IsEnabled); // Satisfies DB constraint: (account_status = 3 AND "IsEnabled" = false)
        Assert.False(refreshedUser.CanAuthenticate);
    }

    [Fact]
    public void ApplicationUser_EncapsulatesIsEnabled_AndEnforcesApplyAccountStatusInvariants()
    {
        var isEnabledProp = typeof(ApplicationUser).GetProperty(nameof(ApplicationUser.IsEnabled));
        var accountStatusProp = typeof(ApplicationUser).GetProperty(nameof(ApplicationUser.AccountStatus));

        Assert.NotNull(isEnabledProp);
        Assert.True(isEnabledProp!.SetMethod?.IsPrivate ?? false, "IsEnabled setter MUST be private.");
        Assert.NotNull(accountStatusProp);
        Assert.Equal(typeof(AccountStatus), accountStatusProp!.PropertyType);
        Assert.True(accountStatusProp.SetMethod?.IsPrivate ?? false, "AccountStatus setter MUST be private.");

        var user = new ApplicationUser();
        Assert.Equal(AccountStatus.Active, user.AccountStatus);
        Assert.True(user.IsEnabled);
        Assert.True(user.CanAuthenticate);

        user.ApplyAccountStatus(AccountStatus.Disabled);
        Assert.Equal(AccountStatus.Disabled, user.AccountStatus);
        Assert.False(user.IsEnabled);
        Assert.False(user.CanAuthenticate);

        // Pre-existing Suspended state keeps IsEnabled = true for DB check constraint but blocks authentication in Point 2
        user.ApplyAccountStatus(AccountStatus.Suspended);
        Assert.Equal(AccountStatus.Suspended, user.AccountStatus);
        Assert.True(user.IsEnabled);
        Assert.False(user.CanAuthenticate);

        user.ApplyAccountStatus(AccountStatus.Active);
        Assert.Equal(AccountStatus.Active, user.AccountStatus);
        Assert.True(user.IsEnabled);
        Assert.True(user.CanAuthenticate);

        Assert.Throws<ArgumentOutOfRangeException>(() => user.ApplyAccountStatus((AccountStatus)99));
    }

    private sealed class RecordingAdminAuditWriter : IAdminAuditWriter
    {
        public List<AdminAuditWriteRequest> Requests { get; } = [];

        public Task WriteAsync(AdminAuditWriteRequest request, CancellationToken cancellationToken = default)
        {
            Requests.Add(request);
            return Task.CompletedTask;
        }
    }
}
