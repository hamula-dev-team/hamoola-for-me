using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Features.Admin;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Identity.APIs.Endpoints;

internal sealed record AdminUserActionRequest(string? RowVersion, string? Reason);
internal sealed record AdminLockUserRequest(string? RowVersion, DateTimeOffset? LockedUntil, string? Reason);
internal sealed record AdminChangePhoneRequest(string? RowVersion, string? CountryCode, string? PhoneNumber, string? Reason);
internal sealed record AdminSessionReasonRequest(string? Reason);
internal sealed record AdminDeletionReviewRequest(string? RowVersion, string? ReasonOrNote);
internal sealed record AdminTogglePortalRequest(string? RowVersion);
internal sealed record AdminCreateNationalityRequest(string? Code, string? NameAr, string? NameEn);
internal sealed record AdminUpdateNationalityRequest(string? RowVersion, string? NameAr, string? NameEn);
internal sealed record AdminToggleNationalityRequest(string? RowVersion);
internal sealed record AdminPublishTermsRequest(
    string? TargetRole,
    string? VersionCode,
    string? TitleAr,
    string? TitleEn,
    string? ContentAr,
    string? ContentEn);

internal static class AdminIdentityEndpoints
{
    private const string RoutePrefix = "/api/v1/admin/identity";

    private static string Perm(string permission)
        => $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}{permission}";

    private static Guid StaffId(ICurrentActorContext actorContext)
        => actorContext.ActorUserId ?? Guid.Empty;

    public static void MapAdminIdentityRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup(RoutePrefix)
            .WithTags("Admin - Identity");

        MapUserDirectoryAndSecurityEndpoints(group);
        MapSessionOtpAndTermsEndpoints(group);
        MapDeletionAndCatalogEndpoints(group);
    }

    private static void MapUserDirectoryAndSecurityEndpoints(RouteGroupBuilder group)
    {
        group.MapGet("/users", async (
            string? search,
            string? role,
            string? globalStatus,
            string? segment,
            string? verificationStatus,
            int page,
            int pageSize,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ListUsersAsync(search, role, globalStatus, page, pageSize, ct, segment, verificationStatus);
            return result.ToHttpResult(IdentityErrors.AdminUsersListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.users.view"))
        .WithSummary("Lists external identity users with search, role, status filters, and pagination.");

        group.MapGet("/users/{userId:guid}", async (
            Guid userId,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.GetUserDetailAsync(userId, ct);
            return result.ToHttpResult(IdentityErrors.AdminUsersDetailSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.users.view"))
        .WithSummary("Retrieves detailed external user profile and portal accounts.");

        group.MapPost("/users/{userId:guid}/lock", async (
            Guid userId,
            AdminLockUserRequest request,
            ICurrentActorContext actor,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.LockUserAsync(StaffId(actor), userId, request.RowVersion, request.LockedUntil, request.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminUsersLockSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.users.lock"))
        .WithSummary("Locks a user account, revokes active sessions, and writes an audit log.");

        group.MapPost("/users/{userId:guid}/unlock", async (
            Guid userId,
            AdminUserActionRequest request,
            ICurrentActorContext actor,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.UnlockUserAsync(StaffId(actor), userId, request.RowVersion, request.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminUsersUnlockSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.users.lock"))
        .WithSummary("Unlocks a locked user account and restores active status.");

        group.MapPost("/users/{userId:guid}/reset-lockout", async (
            Guid userId,
            AdminUserActionRequest request,
            ICurrentActorContext actor,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ResetLoginLockoutAsync(StaffId(actor), userId, request.RowVersion, request.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminUsersResetLockoutSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.users.lock"))
        .WithSummary("Resets automatic failed-login lockout counters on a user.");

        group.MapPost("/users/{userId:guid}/ban", async (
            Guid userId,
            AdminUserActionRequest request,
            ICurrentActorContext actor,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.BanUserAsync(StaffId(actor), userId, request.RowVersion, request.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminUsersBanSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.users.ban"))
        .WithSummary("Bans a user globally and revokes all active sessions.");

        group.MapPost("/users/{userId:guid}/unban", async (
            Guid userId,
            AdminUserActionRequest request,
            ICurrentActorContext actor,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.UnbanUserAsync(StaffId(actor), userId, request.RowVersion, request.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminUsersUnbanSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(HamoolaAuthConstants.PolicyAdminSuperAdmin)
        .WithSummary("Unbans a banned user (SUPER_ADMIN only).");

        group.MapPost("/users/{userId:guid}/change-phone", async (
            Guid userId,
            AdminChangePhoneRequest request,
            ICurrentActorContext actor,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ChangePhoneAsync(StaffId(actor), userId, request.RowVersion, request.CountryCode, request.PhoneNumber, request.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminUsersChangePhoneSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.users.change_phone"))
        .WithSummary("Changes a user's verified phone number and revokes all active sessions.");

        group.MapPost("/users/{userId:guid}/accounts/{accountId:guid}/suspend", async (
            Guid userId,
            Guid accountId,
            AdminUserActionRequest request,
            ICurrentActorContext actor,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.SuspendPortalAccountAsync(StaffId(actor), userId, accountId, request.RowVersion, request.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminAccountsSuspendSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.accounts.suspend"))
        .WithSummary("Suspends a user's portal account.");

        group.MapPost("/users/{userId:guid}/accounts/{accountId:guid}/unsuspend", async (
            Guid userId,
            Guid accountId,
            AdminUserActionRequest request,
            ICurrentActorContext actor,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.UnsuspendPortalAccountAsync(StaffId(actor), userId, accountId, request.RowVersion, request.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminAccountsUnsuspendSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.accounts.suspend"))
        .WithSummary("Unsuspends a suspended portal account.");

        group.MapPost("/users/{userId:guid}/accounts/{accountId:guid}/revoke", async (
            Guid userId,
            Guid accountId,
            AdminUserActionRequest request,
            ICurrentActorContext actor,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.RevokePortalAccountAsync(StaffId(actor), userId, accountId, request.RowVersion, request.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminAccountsRevokeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.accounts.revoke"))
        .WithSummary("Revokes a user's portal account.");

        group.MapPost("/users/{userId:guid}/accounts/{accountId:guid}/restore", async (
            Guid userId,
            Guid accountId,
            AdminUserActionRequest request,
            ICurrentActorContext actor,
            AdminUserManagementHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.RestorePortalAccountAsync(StaffId(actor), userId, accountId, request.RowVersion, request.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminAccountsRestoreSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(HamoolaAuthConstants.PolicyAdminSuperAdmin)
        .WithSummary("Restores a revoked portal account (SUPER_ADMIN only).");
    }

    private static void MapSessionOtpAndTermsEndpoints(RouteGroupBuilder group)
    {
        group.MapGet("/users/{userId:guid}/sessions", async (
            Guid userId,
            string? filter,
            int page,
            int pageSize,
            AdminSessionAndSupportHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ListUserSessionsAsync(userId, filter, page, pageSize, ct);
            return result.ToHttpResult(IdentityErrors.AdminSessionsListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.sessions.manage"))
        .WithSummary("Lists a user's refresh-token sessions with active/revoked/expired filtering.");

        group.MapPost("/users/{userId:guid}/sessions/{tokenFamilyId:guid}/revoke", async (
            Guid userId,
            Guid tokenFamilyId,
            AdminSessionReasonRequest? request,
            ICurrentActorContext actor,
            AdminSessionAndSupportHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.RevokeSessionAsync(StaffId(actor), userId, tokenFamilyId, request?.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminSessionsRevokeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.sessions.manage"))
        .WithSummary("Revokes a specific user session family.");

        group.MapPost("/users/{userId:guid}/sessions/revoke-all", async (
            Guid userId,
            AdminSessionReasonRequest? request,
            ICurrentActorContext actor,
            AdminSessionAndSupportHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.RevokeAllSessionsAsync(StaffId(actor), userId, request?.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminSessionsRevokeAllSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.sessions.manage"))
        .WithSummary("Revokes all active sessions for a user.");

        group.MapPost("/users/{userId:guid}/devices/{deviceRecordId:guid}/revoke", async (
            Guid userId,
            Guid deviceRecordId,
            AdminSessionReasonRequest? request,
            ICurrentActorContext actor,
            AdminSessionAndSupportHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.RevokeDeviceAsync(StaffId(actor), userId, deviceRecordId, request?.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminDevicesRevokeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.sessions.manage"))
        .WithSummary("Revokes trust for a secondary device and terminates its active sessions.");

        group.MapPost("/users/{userId:guid}/devices/reset-primary", async (
            Guid userId,
            AdminSessionReasonRequest? request,
            ICurrentActorContext actor,
            AdminSessionAndSupportHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ResetPrimaryDeviceAsync(StaffId(actor), userId, request?.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminDevicesResetPrimarySuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.sessions.manage"))
        .WithSummary("Revokes the user's primary device so the next verified device can become primary.");

        group.MapPost("/users/{userId:guid}/devices/revoke-all", async (
            Guid userId,
            AdminSessionReasonRequest? request,
            ICurrentActorContext actor,
            AdminSessionAndSupportHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.RevokeAllDevicesAsync(StaffId(actor), userId, request?.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminDevicesRevokeAllSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.sessions.manage"))
        .WithSummary("Revokes all trusted devices and active sessions for a user.");

        group.MapGet("/users/{userId:guid}/otp-logs", async (
            Guid userId,
            string? purpose,
            int page,
            int pageSize,
            AdminSessionAndSupportHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ListOtpLogsAsync(userId, purpose, page, pageSize, ct);
            return result.ToHttpResult(IdentityErrors.AdminOtpLogsSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.otp.support"))
        .WithSummary("Lists masked OTP diagnostic logs for a user.");

        group.MapPost("/users/{userId:guid}/otp-rate-limit/reset", async (
            Guid userId,
            AdminSessionReasonRequest? request,
            ICurrentActorContext actor,
            AdminSessionAndSupportHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ResetOtpRateLimitAsync(StaffId(actor), userId, request?.Reason, ct);
            return result.ToHttpResult(IdentityErrors.AdminOtpResetRateLimitSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.otp.support"))
        .WithSummary("Resets the OTP rate-limit window for a user.");

        group.MapGet("/users/{userId:guid}/terms-acceptances", async (
            Guid userId,
            int page,
            int pageSize,
            AdminSessionAndSupportHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ListTermsAcceptancesAsync(userId, page, pageSize, ct);
            return result.ToHttpResult(IdentityErrors.AdminTermsAcceptancesSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.users.view"))
        .WithSummary("Lists terms versions accepted by a user.");
    }

    private static void MapDeletionAndCatalogEndpoints(RouteGroupBuilder group)
    {
        group.MapGet("/deletion-requests", async (
            string? search,
            string? status,
            int page,
            int pageSize,
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ListDeletionRequestsAsync(search, status, page, pageSize, ct);
            return result.ToHttpResult(IdentityErrors.AdminDeletionListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.deletion.manage"))
        .WithSummary("Lists account deletion requests with search, status filtering, tab counts, and pagination.");

        group.MapPost("/deletion-requests/{requestId:guid}/reject", async (
            Guid requestId,
            AdminDeletionReviewRequest request,
            ICurrentActorContext actor,
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.RejectDeletionRequestAsync(StaffId(actor), requestId, request.RowVersion, request.ReasonOrNote, ct);
            return result.ToHttpResult(IdentityErrors.AdminDeletionRejectSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.deletion.manage"))
        .WithSummary("Rejects a pending account deletion request and restores active user access.");

        group.MapPost("/deletion-requests/{requestId:guid}/approve", async (
            Guid requestId,
            AdminDeletionReviewRequest request,
            ICurrentActorContext actor,
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ApproveDeletionRequestAsync(StaffId(actor), requestId, request.RowVersion, request.ReasonOrNote, ct);
            return result.ToHttpResult(IdentityErrors.AdminDeletionApproveSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.deletion.manage"))
        .WithSummary("Approves an account deletion request, anonymizes user PII, and revokes all portal accounts and sessions.");

        group.MapGet("/portals", async (
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ListPortalsAsync(ct);
            return result.ToHttpResult(IdentityErrors.AdminPortalsListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.portals.manage"))
        .WithSummary("Lists all configured identity portals.");

        group.MapPost("/portals/{portalCode}/toggle", async (
            string portalCode,
            AdminTogglePortalRequest? request,
            ICurrentActorContext actor,
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.TogglePortalAsync(StaffId(actor), portalCode, request?.RowVersion, ct);
            return result.ToHttpResult(IdentityErrors.AdminPortalsToggleSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.portals.manage"))
        .WithSummary("Toggles active status of a non-admin portal.");

        group.MapGet("/nationalities", async (
            int page,
            int pageSize,
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ListNationalitiesAsync(page, pageSize, ct);
            return result.ToHttpResult(IdentityErrors.AdminNationalitiesListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.catalogs.manage"))
        .WithSummary("Lists Arab nationalities catalog with pagination.");

        group.MapPost("/nationalities", async (
            AdminCreateNationalityRequest request,
            ICurrentActorContext actor,
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.CreateNationalityAsync(StaffId(actor), request.Code, request.NameAr, request.NameEn, ct);
            return result.ToHttpResult(IdentityErrors.AdminNationalitiesCreateSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.catalogs.manage"))
        .WithSummary("Creates a new Arab nationality catalog entry.");

        group.MapPut("/nationalities/{code}", async (
            string code,
            AdminUpdateNationalityRequest request,
            ICurrentActorContext actor,
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.UpdateNationalityAsync(StaffId(actor), code, request.RowVersion, request.NameAr, request.NameEn, ct);
            return result.ToHttpResult(IdentityErrors.AdminNationalitiesUpdateSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.catalogs.manage"))
        .WithSummary("Updates an Arab nationality catalog entry.");

        group.MapPost("/nationalities/{code}/toggle", async (
            string code,
            AdminToggleNationalityRequest? request,
            ICurrentActorContext actor,
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ToggleNationalityAsync(StaffId(actor), code, request?.RowVersion, ct);
            return result.ToHttpResult(IdentityErrors.AdminNationalitiesToggleSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.catalogs.manage"))
        .WithSummary("Toggles active status of an Arab nationality catalog entry.");

        group.MapGet("/terms", async (
            string? targetRole,
            int page,
            int pageSize,
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.ListTermsAsync(targetRole, page, pageSize, ct);
            return result.ToHttpResult(IdentityErrors.AdminTermsListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.terms.manage"))
        .WithSummary("Lists published terms and conditions versions.");

        group.MapPost("/terms", async (
            AdminPublishTermsRequest request,
            ICurrentActorContext actor,
            AdminDeletionAndCatalogHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken ct) =>
        {
            var result = await handler.PublishTermsAsync(
                StaffId(actor),
                request.TargetRole,
                request.VersionCode,
                request.TitleAr,
                request.TitleEn,
                request.ContentAr,
                request.ContentEn,
                ct);
            return result.ToHttpResult(IdentityErrors.AdminTermsPublishSuccess, localizer, sharedLocalizer, httpContext);
        })
        .RequireAuthorization(Perm("identity.terms.manage"))
        .WithSummary("Publishes a new active terms version and deactivates prior versions for the target role.");
    }
}
