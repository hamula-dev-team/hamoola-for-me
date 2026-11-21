using System.Security.Cryptography;
using System.Text;
using Hamoola.BuildingBlocks.Contracts.Identity;

namespace Hamoola.Identity.Application;

public sealed class IdentityRegistrationOtpService(
    IIdentityPhoneNumberValidator phoneNumberValidator,
    IOtpStore otpStore,
    IOtpGenerator otpGenerator,
    IOtpDeliveryProvider deliveryProvider,
    IVerificationProofService verificationProofService,
    TimeProvider timeProvider,
    IdentityOtpSecurityKeys securityKeys) : IIdentityRegistrationOtp
{
    public async Task<IdentityPhoneValidationResult> ValidatePhoneNumberAsync(
        string phoneNumber,
        CancellationToken cancellationToken)
    {
        var validation = phoneNumberValidator.ValidatePhoneNumber(phoneNumber);
        if (!validation.IsValid || validation.PhoneNumberE164 is null)
        {
            return new IdentityPhoneValidationResult(false, false, null);
        }

        var available = await phoneNumberValidator.IsPhoneNumberAvailableAsync(
            validation.PhoneNumberE164, cancellationToken);
        return new IdentityPhoneValidationResult(true, available, validation.PhoneNumberE164);
    }

    public async Task<IdentityOtpResult> StartOtpChallengeAsync(
        Guid registrationBindingId,
        string phoneNumber,
        string clientIpAddress,
        CancellationToken cancellationToken)
    {
        var validation = phoneNumberValidator.ValidatePhoneNumber(phoneNumber);
        if (!validation.IsValid || validation.PhoneNumberE164 is null)
        {
            return Failed(IdentityOtpFailure.InvalidPhoneNumber);
        }

        var normalizedPhone = validation.PhoneNumberE164;
        if (!await phoneNumberValidator.IsPhoneNumberAvailableAsync(normalizedPhone, cancellationToken))
        {
            return Failed(IdentityOtpFailure.PhoneNumberAlreadyRegistered, normalizedPhone);
        }

        await using var lease = await otpStore.AcquireLockAsync(cancellationToken);
        var now = timeProvider.GetUtcNow();
        var existing = await otpStore.FindByRegistrationBindingIdAsync(registrationBindingId, cancellationToken);
        if (existing is not null)
        {
            if (!string.Equals(existing.PhoneNumberE164, normalizedPhone, StringComparison.Ordinal))
            {
                return Failed(IdentityOtpFailure.ChallengeAlreadyExists, existing.PhoneNumberE164);
            }

            var existingState = GetState(existing, now);
            if (existingState == IdentityOtpChallengeState.Pending)
            {
                return Succeeded(existing);
            }

            if (existingState == IdentityOtpChallengeState.Verified)
            {
                return Failed(IdentityOtpFailure.AlreadyVerified, existing.PhoneNumberE164);
            }
        }

        var latestForPhone = await otpStore.FindLatestByPhoneNumberAsync(normalizedPhone, cancellationToken);
        if (latestForPhone is not null && GetState(latestForPhone, now) == IdentityOtpChallengeState.Pending)
        {
            return Failed(IdentityOtpFailure.ChallengeAlreadyExists, normalizedPhone);
        }

        var sendLimitFailure = await ValidateSendLimitAsync(normalizedPhone, now, cancellationToken);
        if (sendLimitFailure != IdentityOtpFailure.None)
        {
            return Failed(sendLimitFailure, normalizedPhone);
        }

        return await CreateChallengeAsync(registrationBindingId, normalizedPhone, now, cancellationToken);
    }

    public async Task<IdentityOtpResult> VerifyOtpAsync(
        Guid registrationBindingId,
        string otp,
        string clientIpAddress,
        CancellationToken cancellationToken)
    {
        await using var lease = await otpStore.AcquireLockAsync(cancellationToken);
        var challenge = await otpStore.FindByRegistrationBindingIdAsync(registrationBindingId, cancellationToken);
        if (challenge is null)
        {
            return Failed(IdentityOtpFailure.ChallengeNotFound);
        }

        var now = timeProvider.GetUtcNow();
        var state = GetState(challenge, now);
        if (state == IdentityOtpChallengeState.Verified)
        {
            return Failed(IdentityOtpFailure.AlreadyVerified, challenge.PhoneNumberE164);
        }

        if (state == IdentityOtpChallengeState.Expired)
        {
            challenge.State = state;
            await otpStore.SaveAsync(challenge, cancellationToken);
            return Failed(IdentityOtpFailure.ChallengeExpired, challenge.PhoneNumberE164);
        }

        if (state == IdentityOtpChallengeState.Locked)
        {
            return Failed(IdentityOtpFailure.TooManyAttempts, challenge.PhoneNumberE164);
        }

        var suppliedDigest = ComputeOtpDigest(challenge, otp);
        if (!CryptographicOperations.FixedTimeEquals(challenge.OtpDigest, suppliedDigest))
        {
            challenge.FailedAttempts++;
            if (challenge.FailedAttempts >= IdentityOtpPolicy.MaximumFailedAttempts)
            {
                challenge.State = IdentityOtpChallengeState.Locked;
            }

            await otpStore.SaveAsync(challenge, cancellationToken);
            return Failed(
                challenge.State == IdentityOtpChallengeState.Locked
                    ? IdentityOtpFailure.TooManyAttempts
                    : IdentityOtpFailure.InvalidCode,
                challenge.PhoneNumberE164,
                challenge.FailedAttempts);
        }

        var proof = await verificationProofService.GenerateProofAsync(
            registrationBindingId,
            challenge.PhoneNumberE164,
            cancellationToken);
        challenge.State = IdentityOtpChallengeState.Verified;
        await otpStore.SaveAsync(challenge, cancellationToken);
        return Succeeded(
            challenge,
            proof,
            now + IdentityOtpPolicy.VerificationProofLifetime);
    }

    public async Task<IdentityOtpResult> ResendOtpAsync(
        Guid registrationBindingId,
        string clientIpAddress,
        CancellationToken cancellationToken)
    {
        await using var lease = await otpStore.AcquireLockAsync(cancellationToken);
        var challenge = await otpStore.FindByRegistrationBindingIdAsync(registrationBindingId, cancellationToken);
        if (challenge is null)
        {
            return Failed(IdentityOtpFailure.ChallengeNotFound);
        }

        var now = timeProvider.GetUtcNow();
        if (challenge.State == IdentityOtpChallengeState.Verified)
        {
            return Failed(IdentityOtpFailure.AlreadyVerified, challenge.PhoneNumberE164);
        }

        var sendLimitFailure = await ValidateSendLimitAsync(challenge.PhoneNumberE164, now, cancellationToken);
        if (sendLimitFailure != IdentityOtpFailure.None)
        {
            return Failed(sendLimitFailure, challenge.PhoneNumberE164);
        }

        return await CreateChallengeAsync(registrationBindingId, challenge.PhoneNumberE164, now, cancellationToken);
    }

    public async Task<IdentityOtpChallengeStatus?> GetOtpChallengeStatusAsync(
        Guid registrationBindingId,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        await using var lease = await otpStore.AcquireLockAsync(cancellationToken);
        var challenge = await otpStore.FindByRegistrationBindingIdAsync(registrationBindingId, cancellationToken);
        if (challenge is null)
        {
            return null;
        }

        var now = timeProvider.GetUtcNow();
        var state = GetState(challenge, now);
        if (challenge.State != state)
        {
            challenge.State = state;
            await otpStore.SaveAsync(challenge, cancellationToken);
        }

        return new IdentityOtpChallengeStatus(
            registrationBindingId,
            MaskPhoneNumber(challenge.PhoneNumberE164),
            state,
            challenge.ExpiresAtUtc,
            challenge.ResendAvailableAtUtc,
            challenge.FailedAttempts,
            challenge.ResendCount);
    }

    public async Task CleanupExpiredChallengesAsync(CancellationToken cancellationToken)
    {
        await using var lease = await otpStore.AcquireLockAsync(cancellationToken);
        await otpStore.RemoveExpiredAsync(timeProvider.GetUtcNow(), cancellationToken);
    }

    public async Task<Hamoola.BuildingBlocks.Contracts.Identity.IdentityVerificationProof?> GetCurrentVerificationProofAsync(
        Guid registrationBindingId,
        CancellationToken cancellationToken)
    {
        var proof = await verificationProofService.GetCurrentProofAsync(registrationBindingId, cancellationToken);
        return proof is null
            ? null
            : new Hamoola.BuildingBlocks.Contracts.Identity.IdentityVerificationProof(proof.Proof, proof.ExpiresAtUtc);
    }

    private async Task<IdentityOtpResult> CreateChallengeAsync(
        Guid registrationBindingId,
        string phoneNumberE164,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var sendTimes = await otpStore.GetSendTimesAsync(phoneNumberE164, cancellationToken);
        var previousSends = sendTimes
            .Count(sentAt => sentAt > now - IdentityOtpPolicy.ResendWindow);
        var otp = otpGenerator.GenerateOtp();
        if (otp.Length != 6 || otp.Any(character => !char.IsAsciiDigit(character)))
        {
            throw new InvalidOperationException("The OTP generator must return exactly six ASCII digits.");
        }

        var challengeId = Guid.NewGuid();
        var challenge = new OtpChallengeRecord
        {
            ChallengeId = challengeId,
            RegistrationBindingId = registrationBindingId,
            PhoneNumberE164 = phoneNumberE164,
            OtpDigest = ComputeOtpDigest(challengeId, registrationBindingId, phoneNumberE164, otp),
            HmacKeyVersion = securityKeys.KeyVersion,
            CreatedAtUtc = now,
            ExpiresAtUtc = now + IdentityOtpPolicy.OtpLifetime,
            ResendAvailableAtUtc = now + IdentityOtpPolicy.ResendCooldown,
            ResendCount = Math.Max(0, previousSends),
            State = IdentityOtpChallengeState.Pending
        };

        try
        {
            await deliveryProvider.DeliverAsync(
                new DeliveredOtp(phoneNumberE164, otp, challenge.ExpiresAtUtc), cancellationToken);
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return Failed(IdentityOtpFailure.DeliveryFailed, phoneNumberE164);
        }

        await otpStore.SaveAsync(challenge, cancellationToken);
        await otpStore.RecordSendAsync(phoneNumberE164, now, cancellationToken);
        return Succeeded(challenge);
    }

    private async Task<IdentityOtpFailure> ValidateSendLimitAsync(string phoneNumberE164, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var sendTimes = await otpStore.GetSendTimesAsync(phoneNumberE164, cancellationToken);
        var sends = sendTimes
            .Where(sentAt => sentAt > now - IdentityOtpPolicy.ResendWindow)
            .OrderBy(sentAt => sentAt)
            .ToArray();

        if (sends.Length >= IdentityOtpPolicy.MaximumAdditionalResendsPerHour + 1)
        {
            return IdentityOtpFailure.HourlyResendLimit;
        }

        if (sends.Length > 0 && sends[^1] + IdentityOtpPolicy.ResendCooldown > now)
        {
            return IdentityOtpFailure.ResendCooldown;
        }

        return IdentityOtpFailure.None;
    }

    private byte[] ComputeOtpDigest(OtpChallengeRecord challenge, string otp) =>
        ComputeOtpDigest(challenge.ChallengeId, challenge.RegistrationBindingId, challenge.PhoneNumberE164, otp);

    private byte[] ComputeOtpDigest(
        Guid challengeId,
        Guid bindingId,
        string phoneNumberE164,
        string otp)
    {
        var material = Encoding.UTF8.GetBytes(
            $"registration-otp|{challengeId:N}|{bindingId:N}|{phoneNumberE164}|{otp}");
        return HMACSHA256.HashData(securityKeys.HmacKey, material);
    }

    private static IdentityOtpChallengeState GetState(OtpChallengeRecord challenge, DateTimeOffset now) =>
        challenge.State == IdentityOtpChallengeState.Pending && now >= challenge.ExpiresAtUtc
            ? IdentityOtpChallengeState.Expired
            : challenge.State;

    private static string MaskPhoneNumber(string phoneNumberE164) =>
        phoneNumberE164.Length <= 5 ? "*****" : $"{phoneNumberE164[..4]}*****{phoneNumberE164[^2..]}";

    private static IdentityOtpResult Succeeded(OtpChallengeRecord challenge) =>
        Succeeded(challenge, (string?)null);

    private static IdentityOtpResult Succeeded(
        OtpChallengeRecord challenge,
        string? proof,
        DateTimeOffset? proofExpiresAtUtc = null) =>
        new(true, IdentityOtpFailure.None, challenge.ChallengeId, challenge.PhoneNumberE164,
            challenge.ExpiresAtUtc, challenge.ResendAvailableAtUtc, challenge.FailedAttempts, proof, proofExpiresAtUtc);

    private static IdentityOtpResult Failed(
        IdentityOtpFailure failure,
        string? phoneNumberE164 = null,
        int failedAttempts = 0) =>
        new(false, failure, PhoneNumberE164: phoneNumberE164, FailedAttempts: failedAttempts);
}
