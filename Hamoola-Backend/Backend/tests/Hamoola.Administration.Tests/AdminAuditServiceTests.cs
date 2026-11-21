using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Services;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Xunit;

namespace Hamoola.Administration.Tests;

public sealed class AdminAuditServiceTests
{
    [Fact]
    public async Task RecordAuditLog_PersistsRecord_AndReturnsDto()
    {
        var store = new InMemoryAdminAuditStore();
        var service = new AdminAuditService(store);

        var userId = Guid.NewGuid();
        var request = new RecordAuditLogRequest(
            Action: "UserDisabled",
            TargetType: "User",
            TargetId: Guid.NewGuid().ToString(),
            Details: "Account disabled for policy violation",
            MetadataJson: "{\"reason\":\"fraud\"}",
            Severity: AdminAuditSeverity.Warning);

        var result = await service.RecordAuditLogAsync(
            userId,
            "Admin",
            "192.168.1.100",
            request);

        Assert.NotNull(result);
        Assert.NotEqual(Guid.Empty, result.Id);
        Assert.Equal(userId, result.PerformedByUserId);
        Assert.Equal("Admin", result.PerformedByRole);
        Assert.Equal("UserDisabled", result.Action);
        Assert.Equal("User", result.TargetType);
        Assert.Equal(request.TargetId, result.TargetId);
        Assert.Equal(AdminAuditSeverity.Warning, result.Severity);
        Assert.Equal("192.168.1.100", result.IpAddress);

        var fetched = await service.GetLogByIdAsync(result.Id);
        Assert.NotNull(fetched);
        Assert.Equal(result.Id, fetched.Id);
        Assert.Equal(result.Details, fetched.Details);
    }

    [Fact]
    public async Task QueryLogs_FiltersCorrectly_ByAction_AndSeverity()
    {
        var store = new InMemoryAdminAuditStore();
        var service = new AdminAuditService(store);
        var adminId = Guid.NewGuid();

        await service.RecordAuditLogAsync(adminId, "Admin", "127.0.0.1", new RecordAuditLogRequest(
            Action: "UserDisabled", TargetType: "User", Severity: AdminAuditSeverity.Warning));
        await service.RecordAuditLogAsync(adminId, "Admin", "127.0.0.1", new RecordAuditLogRequest(
            Action: "UserReactivated", TargetType: "User", Severity: AdminAuditSeverity.Info));
        await service.RecordAuditLogAsync(adminId, "SuperAdmin", "127.0.0.1", new RecordAuditLogRequest(
            Action: "SettingUpdated", TargetType: "SystemSetting", Severity: AdminAuditSeverity.Critical));

        // Filter by Action
        var actionFilter = await service.QueryLogsAsync(new AuditLogQueryFilter(Action: "UserDisabled"));
        Assert.Equal(1, actionFilter.TotalCount);
        Assert.Equal("UserDisabled", actionFilter.Items[0].Action);

        // Filter by Severity
        var severityFilter = await service.QueryLogsAsync(new AuditLogQueryFilter(Severity: AdminAuditSeverity.Critical));
        Assert.Equal(1, severityFilter.TotalCount);
        Assert.Equal("SettingUpdated", severityFilter.Items[0].Action);

        // Total count
        var total = await service.GetTotalCountAsync();
        Assert.Equal(3, total);
    }

    [Fact]
    public async Task QueryLogs_PaginationWorksAccurately()
    {
        var store = new InMemoryAdminAuditStore();
        var service = new AdminAuditService(store);
        var adminId = Guid.NewGuid();

        for (int i = 0; i < 25; i++)
        {
            await service.RecordAuditLogAsync(adminId, "Admin", "127.0.0.1", new RecordAuditLogRequest(
                Action: $"Action_{i}", TargetType: "Test", Severity: AdminAuditSeverity.Info));
        }

        var page1 = await service.QueryLogsAsync(new AuditLogQueryFilter(Page: 1, PageSize: 10));
        Assert.Equal(25, page1.TotalCount);
        Assert.Equal(10, page1.Items.Count);
        Assert.Equal(3, page1.TotalPages);

        var page3 = await service.QueryLogsAsync(new AuditLogQueryFilter(Page: 3, PageSize: 10));
        Assert.Equal(5, page3.Items.Count);
    }

    [Fact]
    public async Task GetSummary_ReturnsAggregatedCounts()
    {
        var store = new InMemoryAdminAuditStore();
        var service = new AdminAuditService(store);
        var adminId = Guid.NewGuid();

        await service.RecordAuditLogAsync(adminId, "Admin", "127.0.0.1", new RecordAuditLogRequest(
            Action: "UserDisabled", TargetType: "User", Severity: AdminAuditSeverity.Warning));
        await service.RecordAuditLogAsync(adminId, "Admin", "127.0.0.1", new RecordAuditLogRequest(
            Action: "UserDisabled", TargetType: "User", Severity: AdminAuditSeverity.Warning));
        await service.RecordAuditLogAsync(adminId, "SuperAdmin", "127.0.0.1", new RecordAuditLogRequest(
            Action: "ConfigChanged", TargetType: "System", Severity: AdminAuditSeverity.Critical));

        var summary = await service.GetSummaryAsync();

        Assert.Equal(3, summary.TotalCount);
        Assert.Equal(2, summary.ByAction["UserDisabled"]);
        Assert.Equal(1, summary.ByAction["ConfigChanged"]);
        Assert.Equal(2, summary.BySeverity[AdminAuditSeverity.Warning.ToString()]);
        Assert.Equal(1, summary.BySeverity[AdminAuditSeverity.Critical.ToString()]);
    }
}
