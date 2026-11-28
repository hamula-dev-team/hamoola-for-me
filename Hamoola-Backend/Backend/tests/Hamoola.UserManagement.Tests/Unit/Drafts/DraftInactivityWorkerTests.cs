using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Workers;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Drafts;

public sealed class DraftInactivityWorkerTests
{
    private sealed class TestClock(DateTimeOffset now) : TimeProvider
    {
        private DateTimeOffset _now = now;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan delta) => _now = _now.Add(delta);
    }

    [Fact]
    public async Task Worker_UneditedDraft_IsNotFrozen_Per_SC06()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);

        // Initial empty draft: EditVersion = 1, no payload, older than 90 days
        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DraftStatus = "Draft",
            EditVersion = 1,
            CommonIdentityPayload = null,
            SpecializedPayload = null,
            LastActivityAtUtc = DateTimeOffset.UtcNow.AddDays(-100),
            CreatedAtUtc = DateTimeOffset.UtcNow.AddDays(-100),
            UpdatedAtUtc = DateTimeOffset.UtcNow.AddDays(-100)
        };
        dbContext.UserProfileDrafts.Add(draft);
        await dbContext.SaveChangesAsync();

        var services = new ServiceCollection();
        services.AddScoped(_ => TestDbContextHelper.CreateDbContext());
        var sp = services.BuildServiceProvider();
        var scopeFactory = sp.GetRequiredService<IServiceScopeFactory>();

        var clock = new TestClock(DateTimeOffset.UtcNow);
        var worker = new DraftInactivityWorker(scopeFactory, clock, NullLogger<DraftInactivityWorker>.Instance);

        await worker.FreezeInactiveDraftsAsync();

        await using var verifyContext = TestDbContextHelper.CreateDbContext();
        var reloaded = await verifyContext.UserProfileDrafts.FindAsync(draft.Id);
        Assert.NotNull(reloaded);
        Assert.Equal("Draft", reloaded.DraftStatus);
        Assert.Null(reloaded.FrozenAtUtc);
    }

    [Fact]
    public async Task Worker_ActiveWithin90Days_IsNotFrozen_Per_SC06()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);

        var now = DateTimeOffset.UtcNow;
        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DraftStatus = "Draft",
            EditVersion = 2,
            CommonIdentityPayload = "{\"fullName\":\"Active User\"}",
            LastActivityAtUtc = now.AddDays(-45), // 45 days ago, well within 90 days
            CreatedAtUtc = now.AddDays(-50),
            UpdatedAtUtc = now.AddDays(-45)
        };
        dbContext.UserProfileDrafts.Add(draft);
        await dbContext.SaveChangesAsync();

        var services = new ServiceCollection();
        services.AddScoped(_ => TestDbContextHelper.CreateDbContext());
        var sp = services.BuildServiceProvider();
        var scopeFactory = sp.GetRequiredService<IServiceScopeFactory>();

        var clock = new TestClock(now);
        var worker = new DraftInactivityWorker(scopeFactory, clock, NullLogger<DraftInactivityWorker>.Instance);

        await worker.FreezeInactiveDraftsAsync();

        await using var verifyContext = TestDbContextHelper.CreateDbContext();
        var reloaded = await verifyContext.UserProfileDrafts.FindAsync(draft.Id);
        Assert.NotNull(reloaded);
        Assert.Equal("Draft", reloaded.DraftStatus);
        Assert.Null(reloaded.FrozenAtUtc);
    }

    [Fact]
    public async Task Worker_InactiveOver90DaysWithActivity_IsFrozen_Per_SC06()
    {
        await using var dbContext = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(dbContext);

        var now = DateTimeOffset.UtcNow;
        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            DraftStatus = "Draft",
            EditVersion = 2,
            CommonIdentityPayload = "{\"fullName\":\"Inactive User\"}",
            LastActivityAtUtc = now.AddDays(-91), // Over 90 days ago
            CreatedAtUtc = now.AddDays(-100),
            UpdatedAtUtc = now.AddDays(-91)
        };
        dbContext.UserProfileDrafts.Add(draft);
        await dbContext.SaveChangesAsync();

        var services = new ServiceCollection();
        services.AddScoped(_ => TestDbContextHelper.CreateDbContext());
        var sp = services.BuildServiceProvider();
        var scopeFactory = sp.GetRequiredService<IServiceScopeFactory>();

        var clock = new TestClock(now);
        var worker = new DraftInactivityWorker(scopeFactory, clock, NullLogger<DraftInactivityWorker>.Instance);

        var frozenCount = await worker.FreezeInactiveDraftsAsync();

        Assert.True(frozenCount >= 1);

        await using var verifyContext = TestDbContextHelper.CreateDbContext();
        var reloaded = await verifyContext.UserProfileDrafts.FindAsync(draft.Id);
        Assert.NotNull(reloaded);
        Assert.Equal("Frozen", reloaded.DraftStatus);
        Assert.NotNull(reloaded.FrozenAtUtc);
    }
}
