using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Features.Auth;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Identity.APIs.Endpoints;

internal sealed record IdentitySetPasswordRequest(string SetupToken, string Password, string ConfirmPassword);

internal sealed record IdentityLoginRequest(
    string PortalCode,
    string CountryCode,
    string PhoneNumber,
    string Password);

internal sealed record IdentityForgotPasswordVerifyOtpRequest(
    string PortalCode,
    string CountryCode,
    string PhoneNumber,
    string Code);

internal sealed record IdentityVerifyDeviceOtpRequest(
    string PortalCode,
    string CountryCode,
    string PhoneNumber,
    string Code);

internal sealed record IdentityChangePasswordRequest(
    string CurrentPassword,
    string NewPassword,
    string ConfirmNewPassword,
    string? RefreshToken = null);

internal sealed record IdentitySetPrimaryDeviceRequest(
    string CurrentPassword);

internal static class IdentityAuthEndpoints
{
    private const string IdentityAuthRoutePrefix = "/api/v1/identity/auth";

    public static void MapIdentityAuthRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup(IdentityAuthRoutePrefix)
            .WithTags("Identity - Auth");

        group.MapGet("/policy", async (
            GetPublicAuthPolicyHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthPolicyGetSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .WithSummary("Gets dynamic OTP and password policy rules from active system settings.");

        group.MapPost("/register", async (
            StartRegistrationCommand command,
            StartRegistrationHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(IdentityErrors.RegistrationStartSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .RequireRateLimiting("auth-strict")
        .WithSummary("Starts external portal registration and dispatches an OTP challenge.")
        .WithDescription("Validates phone number, portal eligibility, full name, and active terms acceptance before sending OTP.");

        group.MapPost("/resend-otp", async (
            ResendOtpCommand command,
            ResendOtpHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(IdentityErrors.OtpResendSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .WithSummary("Resends a verification OTP challenge subject to cooldown and hourly limits.");

        group.MapPost("/verify-otp", async (
            VerifyOtpCommand command,
            VerifyOtpHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(IdentityErrors.OtpVerifySuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .RequireRateLimiting("auth-strict")
        .WithSummary("Verifies a 6-digit OTP and returns a scoped setup_password JWT token.");

        group.MapPost("/set-password", async (
            IdentitySetPasswordRequest request,
            SetPasswordHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var clientMeta = RefreshTokenCookieHelper.ExtractClientMetadata(httpContext);
            var command = new SetPasswordCommand(
                request.SetupToken,
                request.Password,
                request.ConfirmPassword,
                ToIdentityMeta(clientMeta, httpContext));

            var result = await handler.HandleAsync(command, cancellationToken);
            var clientResult = result.IsSuccess
                ? Hamoola.BuildingBlocks.Results.Result.Success(ApplyTransportToken(result.Value, clientMeta.IsMobile, httpContext))
                : result;

            return clientResult.ToHttpResult(IdentityErrors.AuthSetPasswordSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .WithSummary("Sets the initial password using the post-OTP setup token and signs in.");

        group.MapPost("/login", async (
            IdentityLoginRequest request,
            LoginHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var clientMeta = RefreshTokenCookieHelper.ExtractClientMetadata(httpContext);
            var command = new LoginCommand(
                request.PortalCode,
                request.CountryCode,
                request.PhoneNumber,
                request.Password,
                ToIdentityMeta(clientMeta, httpContext));

            var outcome = await handler.HandleWithChallengeAsync(command, cancellationToken);
            if (outcome.Result.IsFailure && outcome.DeviceOtpChallenge is not null)
            {
                var error = outcome.Result.Error;
                var message = EndpointResultMapper.ResolveText(
                    localizer,
                    sharedLocalizer,
                    error.Code,
                    error.Args,
                    "Common.Errors.Forbidden");
                var envelope = ApiResponse.Fail(error.Code, message, null, httpContext.TraceIdentifier) with
                {
                    Meta = outcome.DeviceOtpChallenge
                };
                return Results.Json(envelope, statusCode: (int)error.Kind);
            }

            var clientResult = outcome.Result.IsSuccess
                ? Hamoola.BuildingBlocks.Results.Result.Success(ApplyTransportToken(outcome.Result.Value, clientMeta.IsMobile, httpContext))
                : outcome.Result;

            return clientResult.ToHttpResult(IdentityErrors.AuthLoginSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .RequireRateLimiting("auth-strict")
        .WithSummary("Authenticates a shipper, driver, or transport partner and issues a scoped JWT Access Token.");

        group.MapPost("/refresh", async (
            RefreshTokenHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var clientMeta = RefreshTokenCookieHelper.ExtractClientMetadata(httpContext);
            var incomingToken = await RefreshTokenCookieHelper.ResolveIncomingTokenAsync(
                httpContext,
                RefreshTokenCrypto.IdentityCookieName,
                cancellationToken);

            var result = await handler.HandleAsync(
                new RefreshTokenCommand(incomingToken, ToIdentityMeta(clientMeta, httpContext)),
                cancellationToken);

            if (result.IsFailure && !clientMeta.IsMobile)
            {
                RefreshTokenCookieHelper.ClearRefreshCookie(
                    httpContext,
                    RefreshTokenCrypto.IdentityCookieName,
                    IdentityAuthRoutePrefix);
            }

            var clientResult = result.IsSuccess
                ? Hamoola.BuildingBlocks.Results.Result.Success(ApplyTransportToken(result.Value, clientMeta.IsMobile, httpContext))
                : result;

            return clientResult.ToHttpResult(IdentityErrors.AuthRefreshSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .RequireRateLimiting("auth-refresh")
        .WithSummary("Rotates an active external user refresh token and returns a fresh JWT access token.");

        group.MapPost("/logout", async (
            LogoutHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var incomingToken = await RefreshTokenCookieHelper.ResolveIncomingTokenAsync(
                httpContext,
                RefreshTokenCrypto.IdentityCookieName,
                cancellationToken);

            var result = await handler.HandleAsync(new LogoutCommand(incomingToken), cancellationToken);
            RefreshTokenCookieHelper.ClearRefreshCookie(
                httpContext,
                RefreshTokenCrypto.IdentityCookieName,
                IdentityAuthRoutePrefix);

            return result.ToHttpResult(IdentityErrors.AuthLogoutSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .WithSummary("Revokes the active external user refresh token family and clears the auth cookie.");

        group.MapPost("/forgot-password/start", async (
            ForgotPasswordStartCommand command,
            ForgotPasswordStartHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(IdentityErrors.PasswordResetStartSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .RequireRateLimiting("auth-strict")
        .WithSummary("Starts a password reset flow and dispatches an OTP challenge based on system settings.");

        group.MapPost("/forgot-password/verify-otp", async (
            IdentityForgotPasswordVerifyOtpRequest request,
            VerifyOtpHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                new VerifyOtpCommand(request.PortalCode, request.CountryCode, request.PhoneNumber, request.Code, "PASSWORD_RESET"),
                cancellationToken);
            return result.ToHttpResult(IdentityErrors.PasswordResetVerifySuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .RequireRateLimiting("auth-strict")
        .WithSummary("Verifies a password reset OTP challenge and returns a scoped setup_password JWT token.");

        group.MapPost("/forgot-password/reset", async (
            ForgotPasswordResetCommand command,
            ForgotPasswordResetHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(IdentityErrors.PasswordResetResetSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .RequireRateLimiting("auth-strict")
        .WithSummary("Resets the user password using a verified PASSWORD_RESET token and revokes all active sessions.");

        group.MapGet("/me", async (
            ICurrentActorContext actorContext,
            GetCurrentUserHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.HandleAsync(userId, cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthMeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets the authenticated external user profile and portal verification status.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapPost("/verify-device-otp", async (
            IdentityVerifyDeviceOtpRequest request,
            VerifyDeviceOtpHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var clientMeta = RefreshTokenCookieHelper.ExtractClientMetadata(httpContext);
            var result = await handler.HandleAsync(
                new VerifyDeviceOtpCommand(
                    request.PortalCode,
                    request.CountryCode,
                    request.PhoneNumber,
                    request.Code,
                    ToIdentityMeta(clientMeta, httpContext)),
                cancellationToken);

            var clientResult = result.IsSuccess
                ? Hamoola.BuildingBlocks.Results.Result.Success(ApplyTransportToken(result.Value, clientMeta.IsMobile, httpContext))
                : result;

            return clientResult.ToHttpResult(IdentityErrors.AuthLoginSuccess, localizer, sharedLocalizer, httpContext);
        })
        .AllowAnonymous()
        .WithSummary("Verifies a secondary-device OTP challenge and opens a secondary session.");

        group.MapPost("/change-password", async (
            IdentityChangePasswordRequest request,
            ICurrentActorContext actorContext,
            ChangePasswordHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var currentToken = !string.IsNullOrWhiteSpace(request.RefreshToken)
                ? request.RefreshToken.Trim()
                : (httpContext.Request.Cookies.TryGetValue(RefreshTokenCrypto.IdentityCookieName, out var cookieToken) &&
                   !string.IsNullOrWhiteSpace(cookieToken)
                    ? cookieToken.Trim()
                    : null);
            var result = await handler.HandleAsync(
                new ChangePasswordCommand(
                    userId,
                    request.CurrentPassword,
                    request.NewPassword,
                    request.ConfirmNewPassword,
                    currentToken),
                cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthChangePasswordSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Changes the authenticated user password and revokes other active sessions.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapGet("/sessions", async (
            ICurrentActorContext actorContext,
            UserSessionsHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var currentToken = await RefreshTokenCookieHelper.ResolveIncomingTokenAsync(
                httpContext,
                RefreshTokenCrypto.IdentityCookieName,
                cancellationToken);
            var result = await handler.ListAsync(userId, currentToken, cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthSessionsListSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Lists active device sessions distinguishing the primary device and current session.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapDelete("/sessions/{tokenFamilyId:guid}", async (
            Guid tokenFamilyId,
            ICurrentActorContext actorContext,
            UserSessionsHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var result = await handler.RevokeSecondaryAsync(userId, tokenFamilyId, cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthSessionRevokeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Revokes a specific secondary device session (rejects revoking the primary device).")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapDelete("/sessions/others", async (
            ICurrentActorContext actorContext,
            UserSessionsHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var currentToken = await RefreshTokenCookieHelper.ResolveIncomingTokenAsync(
                httpContext,
                RefreshTokenCrypto.IdentityCookieName,
                cancellationToken);
            var result = await handler.RevokeAllSecondaryAsync(userId, currentToken, cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthSessionRevokeOthersSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Revokes all secondary device sessions except the current session and primary device.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapPost("/sessions/set-primary", async (
            IdentitySetPrimaryDeviceRequest request,
            ICurrentActorContext actorContext,
            UserSessionsHandler handler,
            IStringLocalizer<IdentityResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var clientMeta = RefreshTokenCookieHelper.ExtractClientMetadata(httpContext);
            var result = await handler.SetPrimaryDeviceAsync(
                new SetPrimaryDeviceCommand(userId, request.CurrentPassword, clientMeta.DeviceId),
                cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthSessionSetPrimarySuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Assigns the current device as the primary device after verifying current password.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);
    }

    private static IdentityRefreshMetadata ToIdentityMeta(
        RefreshTokenCookieHelper.RefreshClientMetadata meta,
        HttpContext httpContext)
    {
        var secChUaModel = httpContext.Request.Headers["Sec-CH-UA-Model"].FirstOrDefault();
        return new IdentityRefreshMetadata(
            meta.ClientPlatform,
            meta.DeviceId,
            meta.ClientIp,
            meta.UserAgent,
            meta.DeviceName,
            meta.DeviceModel,
            meta.OsName,
            secChUaModel);
    }

    private static AuthSessionResponse ApplyTransportToken(
        AuthSessionResponse response,
        bool isMobile,
        HttpContext httpContext) =>
        RefreshTokenCookieHelper.TryMoveRefreshTokenToCookie(
            httpContext,
            RefreshTokenCrypto.IdentityCookieName,
            IdentityAuthRoutePrefix,
            isMobile,
            response.RefreshToken,
            response.RefreshExpiresAt)
            ? response with { RefreshToken = null }
            : response;
}
