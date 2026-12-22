using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record ForgotPasswordStartCommand(
    string PortalCode,
    string CountryCode,
    string PhoneNumber);

public sealed record ForgotPasswordStartResponse(
    string PortalCode,
    string CountryCode,
    string PhoneNumber,
    int OtpLength,
    int OtpExpiresInSeconds,
    int ResendCooldownSeconds,
    string DeliveryProvider,
    string? DevPreviewCode);

/// <summary>Initiates a password reset OTP challenge for an active external portal account.</summary>
public sealed class ForgotPasswordStartHandler(
    IRegistrationRepository registrationRepository,
    IPhoneNumberValidator phoneValidator,
    OtpChallengeDispatcher otpDispatcher)
{
    public async Task<Result<ForgotPasswordStartResponse>> HandleAsync(
        ForgotPasswordStartCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.PortalCode))
        {
            return Result.Failure<ForgotPasswordStartResponse>(
                DomainError.Validation(IdentityErrors.PasswordResetStartInvalidInput));
        }

        if (UserPortalAccount.ResolvePortalDefaults(command.PortalCode) is null)
        {
            return Result.Failure<ForgotPasswordStartResponse>(
                DomainError.Validation(IdentityErrors.PasswordResetStartInvalidPortal));
        }

        var portalCode = command.PortalCode.Trim().ToUpperInvariant();
        var portal = await registrationRepository.GetActiveTransactionalPortalAsync(portalCode, cancellationToken);
        if (portal is null)
        {
            return Result.Failure<ForgotPasswordStartResponse>(
                DomainError.Validation(IdentityErrors.PasswordResetStartInvalidPortal));
        }

        if (!phoneValidator.TryNormalize(command.CountryCode, command.PhoneNumber, out var phone))
        {
            return Result.Failure<ForgotPasswordStartResponse>(
                DomainError.Validation(IdentityErrors.PasswordResetStartInvalidPhone));
        }

        var user = await registrationRepository.FindUserByPhoneAsync(
            phone.CountryCode,
            phone.PhoneNumber,
            cancellationToken);

        if (user is null)
        {
            return Result.Failure<ForgotPasswordStartResponse>(
                DomainError.NotFound(IdentityErrors.PasswordResetStartUserNotFound));
        }

        if (!user.IsPhoneVerified || !user.HasPassword)
        {
            return Result.Failure<ForgotPasswordStartResponse>(
                DomainError.Forbidden(IdentityErrors.AuthLoginRegistrationIncomplete));
        }

        if (!user.CanAccessPortal(portalCode))
        {
            return Result.Failure<ForgotPasswordStartResponse>(
                DomainError.Forbidden(IdentityErrors.AuthLoginWrongPortal));
        }

        var account = await registrationRepository.GetPortalAccountByUserIdAsync(user.Id, cancellationToken);
        if (account is null)
        {
            return Result.Failure<ForgotPasswordStartResponse>(
                DomainError.NotFound(IdentityErrors.PasswordResetStartUserNotFound));
        }

        var accessError = UserAccessGuard.EvaluatePasswordResetStart(user, account);
        if (accessError is not null)
        {
            return Result.Failure<ForgotPasswordStartResponse>(accessError);
        }

        var issueResult = await otpDispatcher.IssueAndSendAsync(
            user.Id,
            portalCode,
            phone.CountryCode,
            phone.PhoneNumber,
            OtpPurpose.PasswordReset,
            user.PreferredLanguage,
            (otp, ct) => registrationRepository.SaveOtpChallengeAsync(otp, ct),
            cancellationToken);

        if (issueResult.IsFailure)
        {
            return Result.Failure<ForgotPasswordStartResponse>(issueResult.Error);
        }

        var issued = issueResult.Value;
        return Result.Success(new ForgotPasswordStartResponse(
            portalCode,
            phone.CountryCode,
            phone.PhoneNumber,
            issued.Policy.CodeLength,
            issued.Policy.ExpirySeconds,
            issued.Policy.ResendCooldownSeconds,
            issued.Policy.DeliveryProvider,
            issued.DevPreviewCode));
    }
}
