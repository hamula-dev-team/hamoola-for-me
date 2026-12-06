using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.TransportCompanies;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.TransportCompanies;

public sealed class TransportCompanyOperationalEligibilityUnitTests : IDisposable
{
    private readonly UserManagementDbContext _db;

    public TransportCompanyOperationalEligibilityUnitTests()
    {
        _db = TestDbContextHelper.CreateDbContext();
    }

    public void Dispose()
    {
        _db.Dispose();
    }

    [Fact]
    public async Task Scenario27_OperationalEligibility_EvaluatedAccurately_InYemenTimezone()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Elig", true, true, TransportCompanyActivityKind.GeneralCargo);

        var today = YemenCalendarTimeProvider.TodayInYemen;

        // Seed an approved license with an active version in Yemen today
        var license = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "elig_lic.pdf");

        var activeVersion = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = license.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-GEN-TODAY",
            EffectiveFrom = today.AddDays(-10),
            EffectiveTo = today.AddDays(20),
            OfficialDocumentExpiryDate = today.AddDays(20),
            IsCurrent = true,
            ApprovedLicenseDocumentId = doc.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyLicenses.Add(license);
        _db.TransportCompanyLicenseVersions.Add(activeVersion);
        await _db.SaveChangesAsync();

        license.ActiveEffectiveVersionId = activeVersion.Id;
        await _db.SaveChangesAsync();

        var service = new TransportCompanyOperationalEligibilityService(_db);
        var result = await service.EvaluateMyEligibilityAsync(userId);

        Assert.True(result.Succeeded);
        Assert.NotNull(result.Value);
        Assert.True(result.Value.IsFoundationApproved);
        Assert.Contains(result.Value.Activities, a => a.ActivityKind == TransportCompanyActivityKind.GeneralCargo && a.IsOperationallyEligible);
    }

    [Fact]
    public async Task Scenario30_ReadRepair_UpdatesStaleCachedVerificationStatus()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Read Repair", true, true, TransportCompanyActivityKind.GeneralCargo);

        // Intentionally set stale cached status as FoundationVerified instead of OperationalWithActiveLicense
        var tcProfile = await _db.TransportCompanyProfiles.FirstAsync(p => p.UserProfileId == profileId);
        tcProfile.AccountVerificationStatus = TransportCompanyAccountVerificationStatus.FoundationVerified;
        await _db.SaveChangesAsync();

        var today = YemenCalendarTimeProvider.TodayInYemen;

        // Seed an approved active license
        var license = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "repair_lic.pdf");

        var activeVersion = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = license.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-READ-REPAIR",
            EffectiveFrom = today.AddDays(-5),
            EffectiveTo = today.AddDays(30),
            OfficialDocumentExpiryDate = today.AddDays(30),
            IsCurrent = true,
            ApprovedLicenseDocumentId = doc.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyLicenses.Add(license);
        _db.TransportCompanyLicenseVersions.Add(activeVersion);
        await _db.SaveChangesAsync();

        license.ActiveEffectiveVersionId = activeVersion.Id;
        await _db.SaveChangesAsync();

        var service = new TransportCompanyOperationalEligibilityService(_db);
        var result = await service.EvaluateMyEligibilityAsync(userId);

        Assert.True(result.Succeeded);
        Assert.Equal(TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense, result.Value!.AccountVerificationStatus);

        // Verify read-repair persisted the repaired status to the database
        var refreshedProfile = await _db.TransportCompanyProfiles.AsNoTracking().FirstAsync(p => p.UserProfileId == profileId);
        Assert.Equal(TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense, refreshedProfile.AccountVerificationStatus);
    }
}
