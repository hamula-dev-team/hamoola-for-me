using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Workers;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.TransportCompanies;

public sealed class DailyTransitionSweeperUnitTests : IDisposable
{
    private readonly UserManagementDbContext _db;
    private readonly IServiceScopeFactory _scopeFactory;

    public DailyTransitionSweeperUnitTests()
    {
        _db = TestDbContextHelper.CreateDbContext();

        var services = new ServiceCollection();
        services.AddScoped(_ => TestDbContextHelper.CreateDbContext());
        var sp = services.BuildServiceProvider();
        _scopeFactory = sp.GetRequiredService<IServiceScopeFactory>();
    }

    public void Dispose()
    {
        _db.Dispose();
    }

    [Fact]
    public async Task Scenario22_Sweeper_ActivatesReadyLicenseVersions_OnEffectiveDate()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Sweeper Activate", true, true, TransportCompanyActivityKind.GeneralCargo);

        var today = YemenCalendarTimeProvider.TodayInYemen;

        var license = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved, // Value = 2
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyLicenses.Add(license);

        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "v1.pdf");

        // Version was created with effective date = today, but not yet active
        var version = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = license.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-ACTIVATE-NOW",
            EffectiveFrom = today,
            EffectiveTo = today.AddYears(1),
            OfficialDocumentExpiryDate = today.AddYears(1),
            IsCurrent = true, // Valid version ready for activation
            ApprovedLicenseDocumentId = doc.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyLicenseVersions.Add(version);
        await _db.SaveChangesAsync();

        var sweeper = new DailyTransitionSweeper(_scopeFactory, NullLogger<DailyTransitionSweeper>.Instance);
        var transitions = await sweeper.SweepDailyTransitionsAsync(today);

        Assert.True(transitions > 0);

        var refreshedLicense = await _db.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == license.Id);
        Assert.Equal(version.Id, refreshedLicense.ActiveEffectiveVersionId);
    }

    [Fact]
    public async Task Scenario28_Sweeper_RetiresExpiredLicenses_WhenPastEffectiveTo()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Sweeper Expire", true, true, TransportCompanyActivityKind.GeneralCargo);

        var today = YemenCalendarTimeProvider.TodayInYemen;

        var license = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyLicenses.Add(license);

        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "vexp.pdf");

        // Version expired yesterday
        var expiredVersion = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = license.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-EXPIRED",
            EffectiveFrom = today.AddYears(-1),
            EffectiveTo = today.AddDays(-1), // Expired!
            OfficialDocumentExpiryDate = today.AddDays(-1),
            IsCurrent = true,
            ApprovedLicenseDocumentId = doc.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyLicenseVersions.Add(expiredVersion);

        license.ActiveEffectiveVersionId = expiredVersion.Id;
        await _db.SaveChangesAsync();

        var sweeper = new DailyTransitionSweeper(_scopeFactory, NullLogger<DailyTransitionSweeper>.Instance);
        var transitions = await sweeper.SweepDailyTransitionsAsync(today);

        Assert.True(transitions > 0);

        var refreshedLicense = await _db.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == license.Id);
        Assert.Null(refreshedLicense.ActiveEffectiveVersionId);
    }

    [Fact]
    public async Task Scenario29_Sweeper_RecalculatesCompanyVerificationStatus_OnExpiration()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Sweeper Recalc", true, true, TransportCompanyActivityKind.GeneralCargo);

        var tcProfile = await _db.TransportCompanyProfiles.FirstAsync(p => p.UserProfileId == profileId);
        tcProfile.AccountVerificationStatus = TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense;
        await _db.SaveChangesAsync();

        var today = YemenCalendarTimeProvider.TodayInYemen;

        var license = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyLicenses.Add(license);

        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "vexprec.pdf");

        var expiredVersion = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = license.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-EXP-REC",
            EffectiveFrom = today.AddYears(-1),
            EffectiveTo = today.AddDays(-1),
            OfficialDocumentExpiryDate = today.AddDays(-1),
            IsCurrent = true,
            ApprovedLicenseDocumentId = doc.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyLicenseVersions.Add(expiredVersion);
        await _db.SaveChangesAsync();

        // Seed an approved active license
        license.ActiveEffectiveVersionId = expiredVersion.Id;
        await _db.SaveChangesAsync();

        var sweeper = new DailyTransitionSweeper(_scopeFactory, NullLogger<DailyTransitionSweeper>.Instance);
        await sweeper.SweepDailyTransitionsAsync(today);

        var refreshedProfile = await _db.TransportCompanyProfiles.AsNoTracking().FirstAsync(p => p.UserProfileId == profileId);
        // Demoted from OperationalWithActiveLicense to NonOperationalAllLicensesSuspendedOrExpired
        Assert.Equal(TransportCompanyAccountVerificationStatus.NonOperationalAllLicensesSuspendedOrExpired, refreshedProfile.AccountVerificationStatus);
    }

    [Fact]
    public async Task Sweeper_ExcludesLegacyVersions_AndSkipsSuspendedAndRevokedLicenses()
    {
        var (_, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Sweeper Legacy Skip", true, true,
            TransportCompanyActivityKind.Containers, TransportCompanyActivityKind.RefrigeratedFrozen);

        var today = YemenCalendarTimeProvider.TodayInYemen;
        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "legacy_skip.pdf");

        // 1. Suspended license with valid dates -> MUST be skipped
        var suspendedLicense = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.Containers,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Suspended,
            SuspendedReason = "Inspection pending",
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var suspendedVer = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = suspendedLicense.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.Containers,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-SUSP-1",
            EffectiveFrom = today,
            EffectiveTo = today.AddDays(30),
            OfficialDocumentExpiryDate = today.AddDays(30),
            IsCurrent = true,
            ApprovedLicenseDocumentId = doc.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        // 2. Revoked license -> MUST be skipped
        var revokedLicense = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.RefrigeratedFrozen,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Revoked,
            RevokedReason = "Permanent revocation",
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        _db.TransportCompanyLicenses.AddRange(suspendedLicense, revokedLicense);
        _db.TransportCompanyLicenseVersions.Add(suspendedVer);
        await _db.SaveChangesAsync();

        var sweeper = new DailyTransitionSweeper(_scopeFactory, NullLogger<DailyTransitionSweeper>.Instance);
        await sweeper.SweepDailyTransitionsAsync(today);

        // 3. Any existing historical Approved licenses carrying ONLY IsLegacyRecord == true rows MUST NOT have ActiveEffectiveVersionId set
        var legacyOnlyLicenseIds = await _db.TransportCompanyLicenses
            .AsNoTracking()
            .Where(l => l.IsCurrent
                && l.AuthorizationStatus == TransportCompanyAuthorizationStatus.Approved
                && l.Versions.Any(v => v.IsLegacyRecord)
                && !l.Versions.Any(v => !v.IsLegacyRecord))
            .Select(l => l.Id)
            .ToListAsync();

        if (legacyOnlyLicenseIds.Count > 0)
        {
            var legacyLicensesAfterSweep = await _db.TransportCompanyLicenses
                .AsNoTracking()
                .Where(l => legacyOnlyLicenseIds.Contains(l.Id))
                .ToListAsync();

            Assert.All(legacyLicensesAfterSweep, l => Assert.Null(l.ActiveEffectiveVersionId));
        }

        var refreshedSusp = await _db.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == suspendedLicense.Id);
        var refreshedRevoked = await _db.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == revokedLicense.Id);

        Assert.Null(refreshedSusp.ActiveEffectiveVersionId);
        Assert.Null(refreshedRevoked.ActiveEffectiveVersionId);
    }

    [Fact]
    public void ComputeDelayUntilNextYemenMidnight_Targets_00_00_05_AsiaAden()
    {
        // 20:55:00 UTC = 23:55:00 Asia/Aden -> target is 00:00:05 Asia/Aden (5m 5s later)
        var utcBeforeMidnightAden = new DateTimeOffset(2026, 11, 28, 20, 55, 0, TimeSpan.Zero);
        var delayBefore = DailyTransitionSweeper.ComputeDelayUntilNextYemenMidnight(utcBeforeMidnightAden);
        Assert.Equal(TimeSpan.FromMinutes(5) + TimeSpan.FromSeconds(5), delayBefore);

        // 21:05:00 UTC = 00:05:00 Asia/Aden -> target is next day 00:00:05 Asia/Aden (23h 55m 5s later)
        var utcAfterMidnightAden = new DateTimeOffset(2026, 11, 28, 21, 5, 0, TimeSpan.Zero);
        var delayAfter = DailyTransitionSweeper.ComputeDelayUntilNextYemenMidnight(utcAfterMidnightAden);
        Assert.Equal(TimeSpan.FromHours(23) + TimeSpan.FromMinutes(55) + TimeSpan.FromSeconds(5), delayAfter);
    }
}
