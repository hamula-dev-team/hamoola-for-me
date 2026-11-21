using Hamoola.Administration.Application.Services;
using Hamoola.Administration.Infrastructure;
using Xunit;

namespace Hamoola.Administration.Tests;

public sealed class AdministrationStatusServiceTests
{
    [Fact]
    public async Task GetStatusSummary_ReturnsHealthyStatus_AndKnownModules()
    {
        var auditStore = new InMemoryAdminAuditStore();
        var settingsStore = new InMemorySystemSettingsStore();
        var environment = new TestHostEnvironment { EnvironmentName = "Testing" };
        var service = new AdministrationStatusService(auditStore, settingsStore, environment);

        var summary = await service.GetStatusSummaryAsync();

        Assert.Equal("Healthy", summary.Status);
        Assert.Equal("Testing", summary.Environment);
        Assert.True(summary.Uptime >= TimeSpan.Zero);
        Assert.Contains("Identity", summary.ModulesStatus.Keys);
        Assert.Contains("UserManagement", summary.ModulesStatus.Keys);
        Assert.Contains("Administration", summary.ModulesStatus.Keys);
        Assert.True(summary.TotalSystemSettingsConfigured >= 3);
    }

    [Fact]
    public async Task GetAllSettings_ContainsDefaultSeedValues()
    {
        var auditStore = new InMemoryAdminAuditStore();
        var settingsStore = new InMemorySystemSettingsStore();
        var environment = new TestHostEnvironment();
        var service = new AdministrationStatusService(auditStore, settingsStore, environment);

        var settings = await service.GetAllSettingsAsync();

        Assert.NotEmpty(settings);
        Assert.Contains(settings, s => s.Key == "Platform:MaintenanceMode" && s.Value == "false");
        Assert.Contains(settings, s => s.Key == "Platform:AllowRegistration" && s.Value == "true");
    }

    [Fact]
    public async Task UpsertSetting_UpdatesExistingSetting_AndCanAddNewOne()
    {
        var auditStore = new InMemoryAdminAuditStore();
        var settingsStore = new InMemorySystemSettingsStore();
        var environment = new TestHostEnvironment();
        var service = new AdministrationStatusService(auditStore, settingsStore, environment);
        var superAdminId = Guid.NewGuid();

        // Update existing setting
        var updated = await service.UpsertSettingAsync(
            "Platform:MaintenanceMode",
            "true",
            "Emergency maintenance active",
            superAdminId);

        Assert.Equal("Platform:MaintenanceMode", updated.Key);
        Assert.Equal("true", updated.Value);
        Assert.Equal("Emergency maintenance active", updated.Description);
        Assert.Equal(superAdminId, updated.UpdatedByUserId);

        var fetched = await service.GetSettingByKeyAsync("Platform:MaintenanceMode");
        Assert.NotNull(fetched);
        Assert.Equal("true", fetched.Value);

        // Add new setting
        var created = await service.UpsertSettingAsync(
            "Custom:FeatureToggle",
            "enabled",
            "Custom experimental feature",
            superAdminId);

        Assert.Equal("Custom:FeatureToggle", created.Key);
        Assert.Equal("enabled", created.Value);
    }
}
