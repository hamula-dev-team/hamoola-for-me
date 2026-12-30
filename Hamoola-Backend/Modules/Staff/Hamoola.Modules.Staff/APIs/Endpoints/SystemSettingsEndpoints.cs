using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Features.SystemSettings;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Staff.APIs.Endpoints;

internal static class SystemSettingsEndpoints
{
    /// <summary>Request payload for updating a typed operational or security system setting.</summary>
    public sealed record UpdateSystemSettingRequest(
        string ValueText,
        int ExpectedVersion,
        string? Reason,
        string? RowVersion = null);

    public sealed record BatchUpdateSystemSettingItemRequest(
        string Key,
        string ValueText,
        int ExpectedVersion,
        string? RowVersion = null);

    public sealed record BatchUpdateSystemSettingsRequest(
        IReadOnlyList<BatchUpdateSystemSettingItemRequest> Items,
        string? Reason);

    public sealed record TestSmsGatewayRequest(
        string PhoneNumber,
        string? Message);

    public static void MapStaffSystemSettingsRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/staff/system-settings")
            .WithTags("Staff - System Settings");

        group.MapGet("/", async (
            string? category,
            GetSystemSettingsHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(category, cancellationToken);
            return result.ToHttpResult(StaffErrors.SystemSettingsListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Lists system settings filtered optionally by category.")
        .RequireAuthorization($"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}settings.view");

        group.MapGet("/{key}", async (
            string key,
            GetSystemSettingsHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.GetByKeyAsync(key, cancellationToken);
            return result.ToHttpResult(StaffErrors.SystemSettingsGetByKeySuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets a single system setting definition by key.")
        .RequireAuthorization($"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}settings.view");

        group.MapPut("/{key}", async (
            string key,
            UpdateSystemSettingRequest request,
            ICurrentActorContext actorContext,
            UpdateSystemSettingHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(
                new UpdateSystemSettingCommand(key, request.ValueText, request.ExpectedVersion, staffId, request.Reason, request.RowVersion),
                cancellationToken);
            return result.ToHttpResult(StaffErrors.SystemSettingsUpdateSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Updates a system setting value with optimistic version check and audit trail.")
        .RequireAuthorization($"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}settings.manage");

        group.MapPut("/batch", async (
            BatchUpdateSystemSettingsRequest request,
            ICurrentActorContext actorContext,
            UpdateSystemSettingHandler handler,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var staffId = actorContext.ActorUserId ?? Guid.Empty;
            var items = (request.Items ?? [])
                .Select(i => new BatchUpdateSystemSettingItem(i.Key, i.ValueText, i.ExpectedVersion, i.RowVersion))
                .ToArray();
            var result = await handler.HandleBatchAsync(
                new BatchUpdateSystemSettingsCommand(items, staffId, request.Reason),
                cancellationToken);
            return result.ToHttpResult(StaffErrors.SystemSettingsUpdateSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Atomically updates multiple system settings in a single transaction with optimistic concurrency and audit trail.")
        .RequireAuthorization($"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}settings.manage");

        group.MapPost("/sms-gateway/test", async (
            TestSmsGatewayRequest request,
            ISmsGatewayTestService smsGatewayTestService,
            IStringLocalizer<StaffResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(request.PhoneNumber))
            {
                return Result.Failure<SmsGatewayTestResult>(
                    DomainError.Validation(StaffErrors.SystemSettingsSmsGatewayTestInvalidPhone))
                    .ToHttpResult(StaffErrors.SystemSettingsSmsGatewayTestSuccess, localizer, sharedLocalizer, httpContext);
            }

            var result = await smsGatewayTestService.SendTestSmsAsync(
                request.PhoneNumber,
                request.Message,
                cancellationToken);
            return result.ToHttpResult(StaffErrors.SystemSettingsSmsGatewayTestSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Tests the configured Android SMS Gateway by dispatching an actual test SMS regardless of the active OTP provider toggle.")
        .RequireAuthorization($"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}settings.manage");
    }
}
