using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record VerifyOtpCommand(
    string PortalCode,
    string CountryCode,
    string PhoneNumber,
    string Code,
    string? Purpose);

public sealed record VerifyOtpResponse(
    Guid UserId,
    Guid PortalAccountId,
    string PortalCode,
    string Role,
    string SetupToken,
    DateTimeOffset SetupTokenExpiresAt);

public sealed class VerifyOtpHandler(
    IRegistrationRepository repository,
    IPhoneNumberValidator phoneValidator,
    IOtpPolicyProvider policyProvider,
    IOtpCodeGenerator codeGenerator,
    ISetupTokenIssuer setupTokenIssuer,
    TimeProvider timeProvider)
{
    public async Task<Result<VerifyOtpResponse>> HandleAsync(
        VerifyOtpCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.PortalCode) || string.IsNullOrWhiteSpace(command.Code))
        {
            return Result.Failure<VerifyOtpResponse>(Error.Validation(IdentityErrors.OtpVerifyInvalidInput));
        }

        var portalDefaults = UserPortalAccount.ResolvePortalDefaults(command.PortalCode);
        if (portalDefaults is null)
        {
            return Result.Failure<VerifyOtpResponse>(Error.Validation(IdentityErrors.OtpVerifyInvalidPortal));
        }

        var purpose = OtpPurpose.Registration;
        if (!string.IsNullOrWhiteSpace(command.Purpose) &&
            !IdentityEnumCodec.TryParse<OtpPurpose>(command.Purpose, out purpose))
        {
            return Result.Failure<VerifyOtpResponse>(Error.Validation(IdentityErrors.OtpVerifyInvalidInput));
        }

        var portalCode = command.PortalCode.Trim().ToUpperInvariant();
        var portal = await repository.GetActiveTransactionalPortalAsync(portalCode, cancellationToken);
        if (portal is null)
        {
            return Result.Failure<VerifyOtpResponse>(Error.Validation(IdentityErrors.OtpVerifyInvalidPortal));
        }

        if (!phoneValidator.TryNormalize(command.CountryCode, command.PhoneNumber, out var phone))
        {
            return Result.Failure<VerifyOtpResponse>(Error.Validation(IdentityErrors.OtpVerifyInvalidPhone));
        }

        var trimmedCode = command.Code.Trim();
        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        if (trimmedCode.Length != policy.CodeLength || !trimmedCode.All(char.IsAsciiDigit))
        {
            return Result.Failure<VerifyOtpResponse>(Error.Validation(IdentityErrors.OtpVerifyInvalidInput));
        }

        var now = timeProvider.GetUtcNow();
        var outcome = await repository.VerifyLatestOtpAtomicAsync(
            phone.CountryCode,
            phone.PhoneNumber,
            portalCode,
            purpose,
            trimmedCode,
            policy.MaxAttempts,
            now,
            codeGenerator.VerifyHash,
            cancellationToken);

        return outcome.Status switch
        {
            OtpVerificationStatusCode.NotFound => Result.Failure<VerifyOtpResponse>(
                Error.NotFound(IdentityErrors.OtpVerifyChallengeNotFound)),
            OtpVerificationStatusCode.Expired => Result.Failure<VerifyOtpResponse>(
                Error.Validation(IdentityErrors.OtpVerifyExpired)),
            OtpVerificationStatusCode.MaxAttemptsExceeded => Result.Failure<VerifyOtpResponse>(
                Error.TooManyRequests(IdentityErrors.OtpVerifyMaxAttemptsExceeded)),
            OtpVerificationStatusCode.InvalidCode => Result.Failure<VerifyOtpResponse>(
                Error.Validation(
                    IdentityErrors.OtpVerifyInvalidCode,
                    new Dictionary<string, object?> { ["remaining"] = outcome.RemainingAttempts })),
            OtpVerificationStatusCode.Verified => IssueSuccess(outcome, purpose, policy.SetupTokenMinutes),
            _ => Result.Failure<VerifyOtpResponse>(Error.Unexpected(IdentityErrors.OtpVerifyChallengeNotFound))
        };
    }

    private Result<VerifyOtpResponse> IssueSuccess(
        OtpVerificationOutcome outcome,
        OtpPurpose purpose,
        int setupTokenMinutes)
    {
        var userId = outcome.UserId!.Value;
        var portalAccountId = outcome.PortalAccountId!.Value;
        var otpId = outcome.OtpId!.Value;
        var role = outcome.Role!.Value;
        var portalCode = outcome.PortalCode!;

        var token = setupTokenIssuer.IssuePasswordSetupToken(
            userId,
            portalAccountId,
            otpId,
            role,
            portalCode,
            purpose,
            setupTokenMinutes);

        return Result.Success(new VerifyOtpResponse(
            userId,
            portalAccountId,
            portalCode,
            IdentityEnumCodec.ToDatabaseValue(role),
            token.Token,
            token.ExpiresAt));
    }
}
