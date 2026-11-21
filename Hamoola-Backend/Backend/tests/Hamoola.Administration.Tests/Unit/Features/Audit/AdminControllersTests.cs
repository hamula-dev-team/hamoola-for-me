using System.Security.Claims;
using Hamoola.Administration.APIs;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Services;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Xunit;

namespace Hamoola.Administration.Tests;

public sealed class AdminControllersTests
{
    private readonly TestStringLocalizer<SharedResource> _localizer = new();

    [Fact]
    public async Task AdminAuditController_RecordAuditLog_ReturnsCreated()
    {
        var auditStore = new InMemoryAdminAuditStore();
        var auditService = new AdminAuditService(auditStore);
        var controller = new AdminAuditController(auditService, _localizer);

        var userId = Guid.NewGuid();
        var user = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
            new Claim(ClaimTypes.Role, "Admin")
        ], "TestAuth"));

        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = user }
        };

        var request = new RecordAuditLogRequest(
            Action: "UserDisabled",
            TargetType: "User",
            TargetId: Guid.NewGuid().ToString(),
            Details: "Test reason",
            Severity: AdminAuditSeverity.Warning);

        var actionResult = await controller.RecordAuditLog(request);

        var createdAt = Assert.IsType<CreatedAtActionResult>(actionResult);
        var response = Assert.IsType<ApiResponse<AdminAuditLogDto>>(createdAt.Value);
        Assert.True(response.Succeeded);
        Assert.Equal("UserDisabled", response.Data!.Action);
        Assert.Equal(userId, response.Data.PerformedByUserId);
    }

    [Fact]
    public async Task AdminAuditController_RecordAuditLog_ReturnsBadRequest_OnInvalidRequest()
    {
        var auditStore = new InMemoryAdminAuditStore();
        var auditService = new AdminAuditService(auditStore);
        var controller = new AdminAuditController(auditService, _localizer);

        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext()
        };

        var result = await controller.RecordAuditLog(new RecordAuditLogRequest(
            Action: "",
            TargetType: ""));

        var badRequest = Assert.IsType<BadRequestObjectResult>(result);
        var response = Assert.IsType<ApiResponse<object>>(badRequest.Value);
        Assert.False(response.Succeeded);
    }

    [Fact]
    public async Task AdminAuditController_GetLogById_ReturnsNotFound_WhenMissing()
    {
        var auditStore = new InMemoryAdminAuditStore();
        var auditService = new AdminAuditService(auditStore);
        var controller = new AdminAuditController(auditService, _localizer);

        var result = await controller.GetLogById(Guid.NewGuid());

        var notFound = Assert.IsType<NotFoundObjectResult>(result);
        var response = Assert.IsType<ApiResponse<object>>(notFound.Value);
        Assert.False(response.Succeeded);
    }

    [Fact]
    public async Task AdministrationStatusController_GetStatusSummary_ReturnsOk()
    {
        var auditStore = new InMemoryAdminAuditStore();
        var settingsStore = new InMemorySystemSettingsStore();
        var env = new TestHostEnvironment();
        var statusService = new AdministrationStatusService(auditStore, settingsStore, env);
        var controller = new AdministrationStatusController(statusService, _localizer);

        var result = await controller.GetStatusSummary();

        var ok = Assert.IsType<OkObjectResult>(result);
        var response = Assert.IsType<ApiResponse<SystemStatusSummaryDto>>(ok.Value);
        Assert.True(response.Succeeded);
        Assert.Equal("Healthy", response.Data!.Status);
        Assert.Equal("Testing", response.Data.Environment);
    }

    [Fact]
    public async Task AdministrationStatusController_UpdateSetting_ReturnsOk()
    {
        var auditStore = new InMemoryAdminAuditStore();
        var settingsStore = new InMemorySystemSettingsStore();
        var env = new TestHostEnvironment();
        var statusService = new AdministrationStatusService(auditStore, settingsStore, env);
        var controller = new AdministrationStatusController(statusService, _localizer);

        var superAdminId = Guid.NewGuid();
        var user = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, superAdminId.ToString()),
            new Claim(ClaimTypes.Role, "SuperAdmin")
        ], "TestAuth"));

        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = user }
        };

        var result = await controller.UpdateSetting("Platform:MaintenanceMode", new UpdateSystemSettingRequest("true"));

        var ok = Assert.IsType<OkObjectResult>(result);
        var response = Assert.IsType<ApiResponse<SystemSettingDto>>(ok.Value);
        Assert.True(response.Succeeded);
        Assert.Equal("true", response.Data!.Value);
    }

    [Fact]
    public void AdministrationStatusController_HealthCheck_ReturnsOk()
    {
        var auditStore = new InMemoryAdminAuditStore();
        var settingsStore = new InMemorySystemSettingsStore();
        var env = new TestHostEnvironment();
        var statusService = new AdministrationStatusService(auditStore, settingsStore, env);
        var controller = new AdministrationStatusController(statusService, _localizer);

        var result = controller.HealthCheck();

        var ok = Assert.IsType<OkObjectResult>(result);
        var response = Assert.IsType<ApiResponse<object>>(ok.Value);
        Assert.True(response.Succeeded);
    }
}
