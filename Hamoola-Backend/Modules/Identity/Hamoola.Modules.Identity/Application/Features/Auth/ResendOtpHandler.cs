using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record ResendOtpCommand(
    string PortalCode,
    string CountryCode,
    string PhoneNumber,
    string? Purpose);

public sealed record ResendOtpResponse(
    string PortalCode,
    string CountryCode,
    string PhoneNumber,
    string Purpose,
    int OtpLength,
    int OtpExpiresInSeconds,
    int ResendCooldownSeconds,
    string DeliveryProvider,
    string? DevPreviewCode);

public sealed class ResendOtpHandler(
    IRegistrationRepository repository,
    IPhoneNumberValidator phoneValidator,
    OtpChallengeDispatcher otpDispatcher,
    TimeProvider? timeProvider = null)
{
    public async Task<Result<ResendOtpResponse>> HandleAsync(
        ResendOtpCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.PortalCode))
        {
            return Result.Failure<ResendOtpResponse>(DomainError.Validation(IdentityErrors.OtpResendInvalidInput));
        }

        var portalDefaults = UserPortalAccount.ResolvePortalDefaults(command.PortalCode);
        if (portalDefaults is null)
        {
            return Result.Failure<ResendOtpResponse>(DomainError.Validation(IdentityErrors.OtpResendInvalidPortal));
        }

        var purpose = OtpPurpose.Registration;
        if (!string.IsNullOrWhiteSpace(command.Purpose) &&
            !IdentityEnumCodec.TryParse<OtpPurpose>(command.Purpose, out purpose))
        {
            return Result.Failure<ResendOtpResponse>(DomainError.Validation(IdentityErrors.OtpResendInvalidInput));
        }

        if (purpose == OtpPurpose.PhoneChange)
        {
            return Result.Failure<ResendOtpResponse>(DomainError.Validation(IdentityErrors.OtpResendInvalidInput));
        }

        var portalCode = command.PortalCode.Trim().ToUpperInvariant();
        var portal = await repository.GetActiveTransactionalPortalAsync(portalCode, cancellationToken);
        if (portal is null)
        {
            return Result.Failure<ResendOtpResponse>(DomainError.Validation(IdentityErrors.OtpResendInvalidPortal));
        }

        if (!phoneValidator.TryNormalize(command.CountryCode, command.PhoneNumber, out var phone))
        {
            return Result.Failure<ResendOtpResponse>(DomainError.Validation(IdentityErrors.OtpResendInvalidPhone));
        }

        var user = await repository.FindUserByPhoneAsync(phone.CountryCode, phone.PhoneNumber, cancellationToken);
        if (user is null || user.PrimaryRole != portalDefaults.Value.Role)
        {
            return Result.Failure<ResendOtpResponse>(DomainError.NotFound(IdentityErrors.OtpResendUserNotFound));
        }

        var account = await repository.GetPortalAccountByUserIdAsync(user.Id, cancellationToken);
        if (account is null || !string.Equals(account.PortalCode, portalCode, StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure<ResendOtpResponse>(DomainError.NotFound(IdentityErrors.OtpResendUserNotFound));
        }

        if (purpose == OtpPurpose.Registration && user.HasPassword && user.IsPhoneVerified)
        {
            return Result.Failure<ResendOtpResponse>(DomainError.Conflict(IdentityErrors.OtpResendAlreadyCompleted));
        }

        var accessError = purpose switch
        {
            OtpPurpose.DeviceVerification => UserAccessGuard.EvaluateLogin(
                user,
                account,
                (timeProvider ?? TimeProvider.System).GetUtcNow()),
            _ => UserAccessGuard.EvaluatePasswordResetStart(user, account)
        };
        if (accessError is not null)
        {
            return Result.Failure<ResendOtpResponse>(accessError);
        }

        var issueResult = await otpDispatcher.IssueAndSendAsync(
            user.Id,
            portalCode,
            phone.CountryCode,
            phone.PhoneNumber,
            purpose,
            user.PreferredLanguage,
            (otp, ct) => repository.SaveOtpChallengeAsync(otp, ct),
            cancellationToken);

        if (issueResult.IsFailure)
        {
            return Result.Failure<ResendOtpResponse>(issueResult.Error);
        }

        var issued = issueResult.Value;
        return Result.Success(new ResendOtpResponse(
            portalCode,
            phone.CountryCode,
            phone.PhoneNumber,
            IdentityEnumCodec.ToDatabaseValue(purpose),
            issued.Policy.CodeLength,
            issued.Policy.ExpirySeconds,
            issued.Policy.ResendCooldownSeconds,
            issued.Policy.DeliveryProvider,
            issued.DevPreviewCode));
    }
}
