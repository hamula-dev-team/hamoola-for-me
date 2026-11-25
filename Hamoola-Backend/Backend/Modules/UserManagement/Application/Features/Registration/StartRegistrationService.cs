using System.Security.Cryptography;
using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class StartRegistrationService(
    IRegistrationStore registrationStore,
    IIdentityRegistrationOtp identityOtp,
    IRegistrationEligibilityService eligibilityService,
    IRegistrationTokenProtector tokenProtector,
    RegistrationOptions options,
    RegistrationSecurityKeys securityKeys,
    TimeProvider timeProvider)
{
    public async Task<RegistrationOperationResult<RegistrationPhoneValidationResponse>> ValidatePhoneAsync(
        RegistrationPhoneValidationRequest request,
        CancellationToken cancellationToken)
    {
        var result = await identityOtp.ValidatePhoneNumberAsync(request.PhoneNumber, cancellationToken);
        return new RegistrationOperationResult<RegistrationPhoneValidationResponse>(
            true,
            RegistrationFailure.None,
            new RegistrationPhoneValidationResponse(result.IsValid, result.IsAvailable, result.PhoneNumberE164));
    }

    public async Task<RegistrationOperationResult<StartRegistrationResponse>> StartRegistrationAsync(
        StartRegistrationRequest request,
        string clientIpAddress,
        CancellationToken cancellationToken,
        ClientChannel? channel = null)
    {
        var now = timeProvider.GetUtcNow();
        var fingerprint = tokenProtector.ComputeRequestFingerprint(CreateCanonicalRequest(request));

        await using var lease = await registrationStore.AcquireLockAsync(cancellationToken);
        await registrationStore.CleanupExpiredAsync(now, cancellationToken);

        var existing = await registrationStore.FindByIdempotencyKeyAsync(request.IdempotencyKey, now, cancellationToken);
        if (existing is not null)
        {
            if (!CryptographicOperations.FixedTimeEquals(
                    Convert.FromHexString(existing.RequestFingerprint),
                    Convert.FromHexString(fingerprint)))
            {
                return Failed<StartRegistrationResponse>(RegistrationFailure.IdempotencyConflict);
            }

            return await ReplayOrRecoverAsync(existing, request, clientIpAddress, now, cancellationToken);
        }

        var eligibility = eligibilityService.Validate(request, channel);
        if (!eligibility.IsEligible || eligibility.AccountType is null || eligibility.FullName is null)
        {
            return Failed<StartRegistrationResponse>(eligibility.Failure);
        }

        var phone = await identityOtp.ValidatePhoneNumberAsync(request.PhoneNumber, cancellationToken);
        if (!phone.IsValid || phone.PhoneNumberE164 is null)
        {
            return Failed<StartRegistrationResponse>(RegistrationFailure.InvalidPhoneNumber);
        }

        if (!phone.IsAvailable)
        {
            return Failed<StartRegistrationResponse>(RegistrationFailure.PhoneNumberAlreadyRegistered);
        }

        var bindingId = Guid.NewGuid();
        var accessToken = tokenProtector.CreateAccessToken(bindingId, now, options.AccessTokenLifetime);
        var termsVersion = request.TermsVersion.Trim();
        var process = new RegistrationProcess
        {
            RegistrationBindingId = bindingId,
            ProvisioningRequestId = Guid.NewGuid(),
            AccountType = eligibility.AccountType.Value,
            RegistrationChannel = channel,
            FullName = eligibility.FullName,
            PhoneNumberE164 = null,
            Status = RegistrationProcessStatus.PendingVerification,
            TermsAccepted = true,
            TermsVersion = termsVersion,
            TermsAcceptedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        var operation = new RegistrationOperation
        {
            IdempotencyKey = request.IdempotencyKey,
            RequestFingerprint = fingerprint,
            FingerprintKeyVersion = securityKeys.KeyVersion,
            Process = process,
            RegistrationAccessTokenHash = accessToken.Hash,
            EncryptedRegistrationAccessToken = accessToken.EncryptedToken,
            TokenEncryptionKeyVersion = accessToken.KeyVersion,
            RegistrationAccessTokenExpiresAtUtc = accessToken.ExpiresAtUtc,
            IdempotencyExpiresAtUtc = now + options.IdempotencyRetention,
            MaskedPhoneNumber = MaskPhoneNumber(phone.PhoneNumberE164)
        };

        await registrationStore.CreateAsync(operation, cancellationToken);
        var otpResult = await identityOtp.StartOtpChallengeAsync(
            bindingId, request.PhoneNumber, clientIpAddress, cancellationToken);
        if (!otpResult.Succeeded)
        {
            operation.OtpDispatchSucceeded = false;
            if (otpResult.Failure == IdentityOtpFailure.PhoneNumberAlreadyRegistered)
            {
                process.Status = RegistrationProcessStatus.Failed;
                process.LastError = "PhoneNumberAlreadyRegistered";
            }

            process.UpdatedAtUtc = timeProvider.GetUtcNow();
            await registrationStore.SaveAsync(operation, cancellationToken);
            return Failed<StartRegistrationResponse>(MapIdentityFailure(otpResult.Failure));
        }

        ApplyOtpChallenge(operation, otpResult);
        process.UpdatedAtUtc = timeProvider.GetUtcNow();
        await registrationStore.SaveAsync(operation, cancellationToken);
        return Succeeded(ToResponse(operation));
    }

    private async Task<RegistrationOperationResult<StartRegistrationResponse>> ReplayOrRecoverAsync(
        RegistrationOperation operation,
        StartRegistrationRequest request,
        string clientIpAddress,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        if (operation.RegistrationAccessTokenExpiresAtUtc <= now)
        {
            var refreshed = tokenProtector.CreateAccessToken(
                operation.Process.RegistrationBindingId, now, options.AccessTokenLifetime);
            operation.RegistrationAccessTokenHash = refreshed.Hash;
            operation.EncryptedRegistrationAccessToken = refreshed.EncryptedToken;
            operation.TokenEncryptionKeyVersion = refreshed.KeyVersion;
            operation.RegistrationAccessTokenExpiresAtUtc = refreshed.ExpiresAtUtc;
        }

        if (operation.Process.Status == RegistrationProcessStatus.PendingVerification)
        {
            var challenge = await identityOtp.GetOtpChallengeStatusAsync(
                operation.Process.RegistrationBindingId, cancellationToken);
            if (challenge is null || challenge.State is IdentityOtpChallengeState.Expired or IdentityOtpChallengeState.Locked)
            {
                var restarted = await identityOtp.StartOtpChallengeAsync(
                    operation.Process.RegistrationBindingId,
                    request.PhoneNumber,
                    clientIpAddress,
                    cancellationToken);
                if (!restarted.Succeeded)
                {
                    await registrationStore.SaveAsync(operation, cancellationToken);
                    return Failed<StartRegistrationResponse>(MapIdentityFailure(restarted.Failure));
                }

                ApplyOtpChallenge(operation, restarted);
            }
            else
            {
                operation.OtpExpiresAtUtc = challenge.ExpiresAtUtc;
                operation.ResendAvailableAtUtc = challenge.ResendAvailableAtUtc;
                operation.OtpDispatchSucceeded = true;
            }
        }

        operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
        await registrationStore.SaveAsync(operation, cancellationToken);
        return Succeeded(ToResponse(operation));
    }

    private StartRegistrationResponse ToResponse(RegistrationOperation operation)
    {
        var token = tokenProtector.DecryptAccessToken(
            operation.Process.RegistrationBindingId,
            operation.EncryptedRegistrationAccessToken
                ?? throw new InvalidOperationException("The registration access token is unavailable."));

        return new StartRegistrationResponse(
            operation.Process.RegistrationBindingId,
            token,
            operation.RegistrationAccessTokenExpiresAtUtc,
            operation.Process.Status,
            operation.MaskedPhoneNumber,
            operation.OtpExpiresAtUtc == default ? null : operation.OtpExpiresAtUtc,
            operation.ResendAvailableAtUtc == default ? null : operation.ResendAvailableAtUtc);
    }

    private static void ApplyOtpChallenge(RegistrationOperation operation, IdentityOtpResult result)
    {
        operation.MaskedPhoneNumber = MaskPhoneNumber(result.PhoneNumberE164 ?? operation.MaskedPhoneNumber);
        operation.OtpExpiresAtUtc = result.ExpiresAtUtc ?? default;
        operation.ResendAvailableAtUtc = result.ResendAvailableAtUtc ?? default;
        operation.OtpDispatchSucceeded = true;
    }

    private static string CreateCanonicalRequest(StartRegistrationRequest request) =>
        string.Join('\n',
            request.AccountType?.Trim() ?? string.Empty,
            request.FullName?.Trim() ?? string.Empty,
            request.PhoneNumber?.Trim() ?? string.Empty,
            request.TermsAccepted,
            request.TermsVersion?.Trim() ?? string.Empty);

    internal static string MaskPhoneNumber(string phoneNumberE164) =>
        phoneNumberE164.Length > 5 ? $"{phoneNumberE164[..4]}*****{phoneNumberE164[^2..]}" : "*****";

    internal static RegistrationFailure MapIdentityFailure(IdentityOtpFailure failure) => failure switch
    {
        IdentityOtpFailure.InvalidPhoneNumber => RegistrationFailure.InvalidPhoneNumber,
        IdentityOtpFailure.PhoneNumberAlreadyRegistered => RegistrationFailure.PhoneNumberAlreadyRegistered,
        IdentityOtpFailure.ChallengeExpired => RegistrationFailure.OtpExpired,
        IdentityOtpFailure.InvalidCode => RegistrationFailure.InvalidOtp,
        IdentityOtpFailure.TooManyAttempts => RegistrationFailure.OtpLocked,
        IdentityOtpFailure.ResendCooldown => RegistrationFailure.ResendCooldown,
        IdentityOtpFailure.HourlyResendLimit => RegistrationFailure.HourlyResendLimit,
        _ => RegistrationFailure.DependencyUnavailable
    };

    private static RegistrationOperationResult<T> Succeeded<T>(T value) =>
        new(true, RegistrationFailure.None, value);

    private static RegistrationOperationResult<T> Failed<T>(RegistrationFailure failure) =>
        new(false, failure);
}
