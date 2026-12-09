using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.UserManagement.APIs;

public static class RegistrationApiEndpoints
{
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private const string ClientChannelHeader = "X-Hamoola-Client-Channel";

    public static IEndpointRouteBuilder MapUserManagementEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/user-management/account-types", (
                string? channel,
                HttpContext context,
                IStringLocalizer<SharedResource> localizer) =>
            {
                var rawChannel = !string.IsNullOrWhiteSpace(channel)
                    ? channel
                    : context.Request.Headers[ClientChannelHeader].ToString();

                IReadOnlyList<UserAccountType> allowedTypes;
                if (!string.IsNullOrWhiteSpace(rawChannel))
                {
                    if (!Enum.TryParse<ClientChannel>(rawChannel.Trim(), ignoreCase: false, out var parsedChannel) ||
                        !Enum.IsDefined(parsedChannel) ||
                        !parsedChannel.IsActiveRegistrationChannel())
                    {
                        return Results.Json(new RegistrationApiError(
                            "InvalidChannel", localizer["Registration_InvalidChannel"].Value), statusCode: 422);
                    }

                    allowedTypes = ChannelAccountTypePolicy.GetAllowedAccountTypes(parsedChannel);
                }
                else
                {
                    allowedTypes =
                    [
                        UserAccountType.Customer,
                        UserAccountType.IndividualMerchant,
                        UserAccountType.CompanyMerchant,
                        UserAccountType.Driver,
                        UserAccountType.TransportOffice,
                        UserAccountType.TransportCompany
                    ];
                }

                var options = allowedTypes
                    .Select(t => new RegistrationAccountTypeOption(
                        t.ToString(),
                        localizer[$"AccountType_{t}"].Value))
                    .ToList();

                return Results.Ok(new RegistrationAccountTypesResponse(options));
            })
            .WithName("GetRegistrationAccountTypes")
            .WithTags("User Management — Registration")
            .WithSummary("Get supported account types, optionally filtered by client channel");

        var registrations = endpoints.MapGroup("/api/user-management/registrations")
            .WithTags("User Management — Registration");

        registrations.MapPost("/phone/validate", async (
                RegistrationPhoneValidationRequest request,
                StartRegistrationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var result = await service.ValidatePhoneAsync(request, cancellationToken);
                var value = result.Value!;
                if (!value.IsValid)
                {
                    return Results.Json(new RegistrationApiError(
                        "InvalidPhoneNumber", localizer["Registration_InvalidPhoneNumber"].Value), statusCode: 422);
                }

                if (!value.IsAvailable)
                {
                    return Results.Json(new RegistrationApiError(
                        "PhoneNumberAlreadyRegistered", localizer["Registration_PhoneNumberAlreadyRegistered"].Value),
                        statusCode: 409);
                }

                return Results.Ok(value);
            })
            .WithName("ValidateRegistrationPhone")
            .WithSummary("Validate and normalize a registration phone number");

        registrations.MapPost("", async (
                StartRegistrationRequest request,
                HttpContext context,
                StartRegistrationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var rawChannel = context.Request.Headers[ClientChannelHeader].ToString();
                if (string.IsNullOrWhiteSpace(rawChannel) ||
                    !Enum.TryParse<ClientChannel>(rawChannel.Trim(), ignoreCase: false, out var parsedChannel) ||
                    !Enum.IsDefined(parsedChannel) ||
                    !parsedChannel.IsActiveRegistrationChannel())
                {
                    return Results.Json(new RegistrationApiError(
                        "InvalidChannel", localizer["Registration_InvalidChannel"].Value), statusCode: 422);
                }

                ClientChannel channel = parsedChannel;

                var result = await service.StartRegistrationAsync(
                    request, GetClientIpAddress(context), cancellationToken, channel);
                return result.Succeeded
                    ? Results.Ok(result.Value)
                    : ToHttpResult(result.Failure, localizer);
            })
            .RequireRateLimiting("registration-start-ip")
            .WithName("StartRegistration")
            .WithSummary("Start an idempotent user registration and dispatch the phone OTP");

        registrations.MapPost("/recover", async (
                RecoverRegistrationRequest request,
                HttpContext context,
                RegistrationRecoveryService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var result = await service.RecoverRegistrationAsync(
                    request, GetClientIpAddress(context), cancellationToken);
                return result.Succeeded
                    ? Results.Ok(result.Value)
                    : ToHttpResult(result.Failure, localizer);
            })
            .RequireRateLimiting("registration-start-ip")
            .WithName("RecoverRegistration")
            .WithSummary("Recover the same registration using its original idempotency key");

        registrations.MapGet("/{registrationBindingId:guid}", async (
                Guid registrationBindingId,
                HttpContext context,
                IRegistrationSessionService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var accessToken = GetAccessToken(context);
                var result = await service.GetRegistrationStatusAsync(
                    registrationBindingId, accessToken, cancellationToken);
                return result.Succeeded
                    ? Results.Ok(ToApiStatus(result.Value!, localizer))
                    : ToHttpResult(result.Failure, localizer);
            })
            .WithName("GetRegistrationStatus")
            .WithSummary("Get the authenticated status of a registration");

        registrations.MapPost("/{registrationBindingId:guid}/complete", async (
                Guid registrationBindingId,
                CompleteRegistrationRequest request,
                HttpContext context,
                CompleteRegistrationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var result = await service.CompleteAsync(
                    registrationBindingId,
                    GetAccessToken(context),
                    request.Password,
                    cancellationToken);
                if (result.Succeeded)
                {
                    return Results.Ok(result.Value);
                }

                if (result.Failure == RegistrationFailure.ProfileCreationFailed && result.Value is not null &&
                    result.Value.Status is RegistrationProcessStatus.IdentityCreated or
                        RegistrationProcessStatus.PendingProfileCreation or RegistrationProcessStatus.RetryPending)
                {
                    return Results.Json(result.Value, statusCode: StatusCodes.Status202Accepted);
                }

                return ToHttpResult(result.Failure, localizer);
            })
            .WithName("CompleteRegistration")
            .WithSummary("Create the Identity account and matching User Management profile after phone verification");

        registrations.MapPost("/{registrationBindingId:guid}/otp/verify", async (
                Guid registrationBindingId,
                VerifyRegistrationOtpRequest request,
                HttpContext context,
                IRegistrationPhoneVerificationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var result = await service.VerifyOtpAsync(
                    registrationBindingId,
                    GetAccessToken(context),
                    request.Otp,
                    GetClientIpAddress(context),
                    cancellationToken);
                return result.Succeeded ? Results.Ok(result.Value) : ToHttpResult(result.Failure, localizer);
            })
            .RequireRateLimiting("registration-verify-ip")
            .WithName("VerifyRegistrationOtp")
            .WithSummary("Verify the registration OTP without returning the internal proof");

        registrations.MapPost("/{registrationBindingId:guid}/otp/resend", async (
                Guid registrationBindingId,
                HttpContext context,
                IRegistrationPhoneVerificationService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var result = await service.ResendOtpAsync(
                    registrationBindingId,
                    GetAccessToken(context),
                    GetClientIpAddress(context),
                    cancellationToken);
                return result.Succeeded ? Results.Ok(result.Value) : ToHttpResult(result.Failure, localizer);
            })
            .RequireRateLimiting("registration-start-ip")
            .WithName("ResendRegistrationOtp")
            .WithSummary("Resend the registration OTP subject to phone and IP limits");

        registrations.MapPost("/{registrationBindingId:guid}/access/refresh", async (
                Guid registrationBindingId,
                HttpContext context,
                IRegistrationSessionService service,
                IStringLocalizer<SharedResource> localizer,
                CancellationToken cancellationToken) =>
            {
                var result = await service.RefreshRegistrationAccessAsync(
                    registrationBindingId, GetAccessToken(context), cancellationToken);
                return result.Succeeded ? Results.Ok(result.Value) : ToHttpResult(result.Failure, localizer);
            })
            .WithName("RefreshRegistrationAccess")
            .WithSummary("Rotate a still-valid registration access token");

        return endpoints;
    }

    private static string GetAccessToken(HttpContext context) =>
        context.Request.Headers[AccessTokenHeader].ToString();

    private static string GetClientIpAddress(HttpContext context) =>
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown";

    private static IResult ToHttpResult(
        RegistrationFailure failure,
        IStringLocalizer<SharedResource> localizer)
    {
        var statusCode = failure switch
        {
            RegistrationFailure.InvalidRequest or RegistrationFailure.InvalidAccountType or
            RegistrationFailure.InvalidFullName or RegistrationFailure.TermsNotAccepted or
            RegistrationFailure.TermsVersionNotApproved => 400,
            RegistrationFailure.AccountTypeNotAllowedForChannel => 403,
            RegistrationFailure.InvalidChannel or RegistrationFailure.InvalidPhoneNumber or RegistrationFailure.InvalidOtp or RegistrationFailure.OtpExpired => 422,
            RegistrationFailure.PhoneNumberAlreadyRegistered or RegistrationFailure.IdempotencyConflict or
            RegistrationFailure.RegistrationNotReady or RegistrationFailure.VerificationProofExpired => 409,
            RegistrationFailure.RegistrationNotFound => 404,
            RegistrationFailure.InvalidAccessToken or RegistrationFailure.AccessTokenExpired => 401,
            RegistrationFailure.OtpLocked or RegistrationFailure.ResendCooldown or
            RegistrationFailure.HourlyResendLimit => 429,
            RegistrationFailure.DependencyUnavailable or RegistrationFailure.ProfileCreationFailed => 503,
            _ => 400
        };

        var code = failure.ToString();
        var messageKey = failure switch
        {
            RegistrationFailure.InvalidRequest => "Registration_InvalidRequest",
            RegistrationFailure.InvalidAccountType => "Registration_InvalidAccountType",
            RegistrationFailure.InvalidChannel => "Registration_InvalidChannel",
            RegistrationFailure.AccountTypeNotAllowedForChannel => "Registration_AccountTypeNotAllowedForChannel",
            RegistrationFailure.InvalidFullName => "Registration_InvalidFullName",
            RegistrationFailure.TermsNotAccepted => "Registration_TermsNotAccepted",
            RegistrationFailure.TermsVersionNotApproved => "Registration_TermsVersionNotApproved",
            RegistrationFailure.InvalidPhoneNumber => "Registration_InvalidPhoneNumber",
            RegistrationFailure.PhoneNumberAlreadyRegistered => "Registration_PhoneNumberAlreadyRegistered",
            RegistrationFailure.IdempotencyConflict => "Registration_IdempotencyConflict",
            RegistrationFailure.RegistrationNotFound => "Registration_NotFound",
            RegistrationFailure.InvalidAccessToken => "Registration_AccessTokenInvalid",
            RegistrationFailure.AccessTokenExpired => "Registration_AccessTokenExpired",
            RegistrationFailure.InvalidOtp => "Registration_OtpInvalid",
            RegistrationFailure.OtpExpired => "Registration_OtpExpired",
            RegistrationFailure.OtpLocked => "Registration_OtpLocked",
            RegistrationFailure.ResendCooldown => "Registration_ResendCooldown",
            RegistrationFailure.HourlyResendLimit => "Registration_HourlyResendLimit",
            RegistrationFailure.DependencyUnavailable => "Registration_DependencyUnavailable",
            RegistrationFailure.RegistrationNotReady => "Registration_NotReady",
            RegistrationFailure.VerificationProofExpired => "Registration_VerificationProofExpired",
            RegistrationFailure.PasswordRejected => "Registration_PasswordRejected",
            RegistrationFailure.ProfileCreationFailed => "Registration_ProfileCreationFailed",
            _ => "Identity_OperationFailed"
        };

        return Results.Json(
            new RegistrationApiError(code, localizer[messageKey].Value),
            statusCode: statusCode);
    }

    private static RegistrationStatusApiResponse ToApiStatus(
        RegistrationStatusResponse status,
        IStringLocalizer<SharedResource> localizer)
    {
        var message = status.LastError switch
        {
            "InvalidRequest" => localizer["Registration_InvalidRequest"].Value,
            "InvalidAccountType" => localizer["Registration_InvalidAccountType"].Value,
            "InvalidChannel" => localizer["Registration_InvalidChannel"].Value,
            "AccountTypeNotAllowedForChannel" => localizer["Registration_AccountTypeNotAllowedForChannel"].Value,
            "InvalidFullName" => localizer["Registration_InvalidFullName"].Value,
            "TermsNotAccepted" => localizer["Registration_TermsNotAccepted"].Value,
            "TermsVersionNotApproved" => localizer["Registration_TermsVersionNotApproved"].Value,
            "InvalidPhoneNumber" => localizer["Registration_InvalidPhoneNumber"].Value,
            "PhoneNumberAlreadyRegistered" => localizer["Registration_PhoneNumberAlreadyRegistered"].Value,
            "IdempotencyConflict" => localizer["Registration_IdempotencyConflict"].Value,
            "RegistrationNotFound" => localizer["Registration_NotFound"].Value,
            "InvalidAccessToken" => localizer["Registration_AccessTokenInvalid"].Value,
            "AccessTokenExpired" => localizer["Registration_AccessTokenExpired"].Value,
            "InvalidOtp" => localizer["Registration_OtpInvalid"].Value,
            "OtpExpired" => localizer["Registration_OtpExpired"].Value,
            "OtpLocked" => localizer["Registration_OtpLocked"].Value,
            "ResendCooldown" => localizer["Registration_ResendCooldown"].Value,
            "HourlyResendLimit" => localizer["Registration_HourlyResendLimit"].Value,
            "DependencyUnavailable" => localizer["Registration_DependencyUnavailable"].Value,
            "RegistrationNotReady" => localizer["Registration_NotReady"].Value,
            "VerificationProofExpired" => localizer["Registration_VerificationProofExpired"].Value,
            "PasswordRejected" => localizer["Registration_PasswordRejected"].Value,
            "ProfileCreationFailed" => localizer["Registration_ProfileCreationFailed"].Value,
            "RegistrationExpired" => localizer["Registration_AccessTokenExpired"].Value,
            null => null,
            _ => localizer["Identity_OperationFailed"].Value
        };

        return new RegistrationStatusApiResponse(
            status.RegistrationBindingId,
            status.AccountType,
            status.FullName,
            status.Status,
            status.MaskedPhoneNumber,
            status.IdentityUserId,
            status.RetryCount,
            status.LastError,
            message,
            status.CreatedAtUtc,
            status.UpdatedAtUtc);
    }
}

public sealed record RegistrationApiError(string Code, string Message);

public sealed record RegistrationAccountTypesResponse(IReadOnlyList<RegistrationAccountTypeOption> AccountTypes);
public sealed record RegistrationAccountTypeOption(
    string Code,
    string DisplayName);

public sealed record RegistrationStatusApiResponse(
    Guid RegistrationBindingId,
    UserAccountType AccountType,
    string FullName,
    RegistrationProcessStatus Status,
    string? MaskedPhoneNumber,
    Guid? IdentityUserId,
    int RetryCount,
    string? LastErrorCode,
    string? LastErrorMessage,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);
