using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Text;
using Hamoola.Identity.Application.Interfaces;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;

namespace Hamoola.Identity.Application;

public sealed class PasswordManagementService(
    UserManager<ApplicationUser> userManager,
    IIdentityPhoneNumberValidator phoneNumberValidator,
    IPasswordRecoveryStore recoveryStore,
    IOtpGenerator otpGenerator,
    IOtpDeliveryProvider otpDeliveryProvider,
    IdentityOtpSecurityKeys otpSecurityKeys,
    IPasswordPolicyValidator passwordPolicyValidator,
    IIdentityUserOperationLocker userOperationLocker,
    IIdentitySessionStore sessionStore,
    TimeProvider timeProvider,
    ILogger<PasswordManagementService> logger) : IPasswordManagementService
{
    private static readonly ConditionalWeakTable<IPasswordRecoveryStore, InFlightSendTracker> InFlightTrackers = new();

    public async Task<PasswordManagementResult> ChangePasswordAsync(
        Guid userId,
        ChangePasswordRequest request,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty || string.IsNullOrEmpty(request.CurrentPassword) ||
            string.IsNullOrEmpty(request.NewPassword) || string.IsNullOrEmpty(request.ConfirmNewPassword))
        {
            return Failed(PasswordRecoveryFailure.InvalidRequest);
        }

        if (!string.Equals(request.NewPassword, request.ConfirmNewPassword, StringComparison.Ordinal))
        {
            return Failed(PasswordRecoveryFailure.PasswordsDoNotMatch);
        }

        await using var userLease = await userOperationLocker.AcquireAsync(userId, cancellationToken);
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null || !user.CanAuthenticate)
        {
            return Failed(PasswordRecoveryFailure.InvalidRequest);
        }

        if (!await userManager.CheckPasswordAsync(user, request.CurrentPassword))
        {
            return Failed(PasswordRecoveryFailure.CurrentPasswordIncorrect);
        }

        if (!await passwordPolicyValidator.ValidateAsync(user, request.NewPassword, cancellationToken))
        {
            return Failed(PasswordRecoveryFailure.PasswordRejected);
        }

        await using var sessionLease = await sessionStore.AcquireLockAsync(cancellationToken);
        var result = await userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            return Failed(PasswordRecoveryFailure.PasswordRejected);
        }

        var now = timeProvider.GetUtcNow();
        await sessionStore.RevokeAllSessionsAsync(userId, now, "PasswordChanged", cancellationToken);
        return new PasswordManagementResult(true);
    }

    public async Task<PasswordManagementResult> StartRecoveryAsync(
        StartPasswordRecoveryRequest request,
        CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        var normalizedPhone = phoneNumberValidator.NormalizePhoneNumber(request.PhoneNumber);
        var user = normalizedPhone is null
            ? null
            : await userManager.FindByNameAsync(normalizedPhone);
        var recoveryRequestId = Guid.NewGuid();
        var otp = otpGenerator.GenerateOtp();
        var isEligibleForDelivery = normalizedPhone is not null && user is { CanAuthenticate: true };
        var canAttemptDelivery = false;
        var digestPhone = normalizedPhone ?? string.Empty;
        var inFlightTracker = InFlightTrackers.GetOrCreateValue(recoveryStore);

        await using (var lease = await recoveryStore.AcquireLockAsync(cancellationToken))
        {
            var sendLimitReached = normalizedPhone is not null &&
                await IsSendLimitReachedAsync(normalizedPhone, now, inFlightTracker, cancellationToken);
            canAttemptDelivery = isEligibleForDelivery && !sendLimitReached;
            var record = new PasswordRecoveryRecord
            {
                RecoveryRequestId = recoveryRequestId,
                UserId = canAttemptDelivery ? user!.Id : null,
                PhoneNumberE164 = digestPhone,
                OtpDigest = ComputeOtpDigest(recoveryRequestId, digestPhone, otp),
                CreatedAtUtc = now,
                ExpiresAtUtc = now + IdentityOtpPolicy.OtpLifetime,
                ResendAvailableAtUtc = now + IdentityOtpPolicy.ResendCooldown,
                CanVerifyOtp = false
            };

            if (canAttemptDelivery)
            {
                inFlightTracker.Reserve(digestPhone, now);
            }

            await recoveryStore.SaveAsync(record, cancellationToken);
        }

        if (canAttemptDelivery && normalizedPhone is not null)
        {
            var deliverySucceeded = false;
            try
            {
                await otpDeliveryProvider.DeliverAsync(
                    new DeliveredOtp(
                        normalizedPhone,
                        otp,
                        now + IdentityOtpPolicy.OtpLifetime,
                        "PasswordRecovery"),
                    cancellationToken);
                deliverySucceeded = true;
            }
            catch (Exception) when (!cancellationToken.IsCancellationRequested)
            {
                logger.LogWarning(
                    "Password recovery OTP delivery failed for request {RecoveryRequestId}.",
                    recoveryRequestId);
                return Failed(PasswordRecoveryFailure.DependencyUnavailable);
            }
            finally
            {
                if (!deliverySucceeded)
                {
                    inFlightTracker.Release(digestPhone);
                }
            }

            try
            {
                await FinalizeSuccessfulDeliveryAsync(recoveryRequestId, digestPhone, now, cancellationToken);
            }
            finally
            {
                inFlightTracker.Release(digestPhone);
            }
        }

        return new PasswordManagementResult(
            true,
            Start: new PasswordRecoveryStartResponse(
                recoveryRequestId,
                now + IdentityOtpPolicy.OtpLifetime));
    }

    public async Task<PasswordManagementResult> VerifyRecoveryOtpAsync(
        VerifyPasswordRecoveryRequest request,
        CancellationToken cancellationToken)
    {
        if (request.RecoveryRequestId == Guid.Empty ||
            request.Otp.Length != 6 || request.Otp.Any(character => !char.IsAsciiDigit(character)))
        {
            return Failed(PasswordRecoveryFailure.InvalidOtp);
        }

        await using var lease = await recoveryStore.AcquireLockAsync(cancellationToken);
        var record = await recoveryStore.FindByIdAsync(request.RecoveryRequestId, cancellationToken);
        var now = timeProvider.GetUtcNow();
        if (record is null || record.UserId is null || !record.CanVerifyOtp || record.IsCompleted ||
            record.RecoveryTokenHash is not null || record.ExpiresAtUtc <= now)
        {
            return Failed(PasswordRecoveryFailure.InvalidOtp);
        }

        if (record.FailedAttempts >= IdentityOtpPolicy.MaximumFailedAttempts)
        {
            return Failed(PasswordRecoveryFailure.Locked);
        }

        var suppliedDigest = ComputeOtpDigest(record.RecoveryRequestId, record.PhoneNumberE164, request.Otp);
        if (!CryptographicOperations.FixedTimeEquals(record.OtpDigest, suppliedDigest))
        {
            record.FailedAttempts++;
            await recoveryStore.SaveAsync(record, cancellationToken);
            return Failed(record.FailedAttempts >= IdentityOtpPolicy.MaximumFailedAttempts
                ? PasswordRecoveryFailure.Locked
                : PasswordRecoveryFailure.InvalidOtp);
        }

        var user = await userManager.FindByIdAsync(record.UserId.Value.ToString());
        if (user is null || !user.CanAuthenticate)
        {
            return Failed(PasswordRecoveryFailure.InvalidOtp);
        }

        var recoveryToken = Microsoft.AspNetCore.WebUtilities.WebEncoders.Base64UrlEncode(
            RandomNumberGenerator.GetBytes(48));
        var recoveryTokenHash = SHA256.HashData(Encoding.UTF8.GetBytes(recoveryToken));
        var tokenExpiresAtUtc = now + IdentityOtpPolicy.VerificationProofLifetime;
        record.CanVerifyOtp = false;
        record.RecoveryTokenHash = recoveryTokenHash;
        record.RecoveryTokenExpiresAtUtc = tokenExpiresAtUtc;
        await recoveryStore.SaveAsync(record, cancellationToken);

        return new PasswordManagementResult(
            true,
            Verification: new PasswordRecoveryVerificationResponse(recoveryToken, tokenExpiresAtUtc));
    }

    public async Task<PasswordManagementResult> CompleteRecoveryAsync(
        CompletePasswordRecoveryRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.RecoveryToken) ||
            string.IsNullOrEmpty(request.NewPassword) || string.IsNullOrEmpty(request.ConfirmNewPassword))
        {
            return Failed(PasswordRecoveryFailure.InvalidToken);
        }

        if (!string.Equals(request.NewPassword, request.ConfirmNewPassword, StringComparison.Ordinal))
        {
            return Failed(PasswordRecoveryFailure.PasswordsDoNotMatch);
        }

        var tokenHash = SHA256.HashData(Encoding.UTF8.GetBytes(request.RecoveryToken));
        await using var recoveryLease = await recoveryStore.AcquireLockAsync(cancellationToken);
        var record = await recoveryStore.FindByTokenHashAsync(tokenHash, cancellationToken);
        var now = timeProvider.GetUtcNow();
        if (record is null || record.UserId is null || record.IsCompleted ||
            record.RecoveryTokenExpiresAtUtc is null || record.RecoveryTokenExpiresAtUtc <= now ||
            record.RecoveryTokenHash is null ||
            !CryptographicOperations.FixedTimeEquals(record.RecoveryTokenHash, tokenHash))
        {
            return Failed(PasswordRecoveryFailure.InvalidToken);
        }

        var userId = record.UserId.Value;
        await using var userLease = await userOperationLocker.AcquireAsync(userId, cancellationToken);
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null || !user.CanAuthenticate)
        {
            return Failed(PasswordRecoveryFailure.InvalidToken);
        }

        if (!await passwordPolicyValidator.ValidateAsync(user, request.NewPassword, cancellationToken))
        {
            return Failed(PasswordRecoveryFailure.PasswordRejected);
        }

        await using var sessionLease = await sessionStore.AcquireLockAsync(cancellationToken);
        var identityResetToken = await userManager.GeneratePasswordResetTokenAsync(user);
        var resetResult = await userManager.ResetPasswordAsync(user, identityResetToken, request.NewPassword);
        if (!resetResult.Succeeded)
        {
            return Failed(PasswordRecoveryFailure.PasswordRejected);
        }

        record.IsCompleted = true;
        record.RecoveryTokenHash = null;
        record.RecoveryTokenExpiresAtUtc = null;
        await recoveryStore.SaveAsync(record, cancellationToken);

        await sessionStore.RevokeAllSessionsAsync(userId, timeProvider.GetUtcNow(), "PasswordRecovered", cancellationToken);
        return new PasswordManagementResult(true);
    }

    private async Task FinalizeSuccessfulDeliveryAsync(
        Guid recoveryRequestId,
        string phoneNumberE164,
        DateTimeOffset sentAtUtc,
        CancellationToken cancellationToken)
    {
        await using var lease = await recoveryStore.AcquireLockAsync(cancellationToken);
        await recoveryStore.RecordSendAsync(phoneNumberE164, sentAtUtc, cancellationToken);

        var record = await recoveryStore.FindByIdAsync(recoveryRequestId, cancellationToken);
        if (record is null || record.ExpiresAtUtc <= timeProvider.GetUtcNow())
        {
            return;
        }

        record.CanVerifyOtp = true;
        await recoveryStore.SaveAsync(record, cancellationToken);
    }

    private async Task<bool> IsSendLimitReachedAsync(
        string phoneNumber,
        DateTimeOffset now,
        InFlightSendTracker inFlightTracker,
        CancellationToken cancellationToken)
    {
        var sendTimes = await recoveryStore.GetSendTimesAsync(phoneNumber, cancellationToken);
        var sends = sendTimes
            .Where(sentAt => sentAt > now - IdentityOtpPolicy.ResendWindow)
            .OrderBy(sentAt => sentAt)
            .ToArray();
        var (inFlightCount, latestReservedAtUtc) = inFlightTracker.GetSnapshot(phoneNumber, now);
        if (sends.Length + inFlightCount >= IdentityOtpPolicy.MaximumAdditionalResendsPerHour + 1)
        {
            return true;
        }

        if (sends.Length > 0 && sends[^1] + IdentityOtpPolicy.ResendCooldown > now)
        {
            return true;
        }

        return latestReservedAtUtc.HasValue && latestReservedAtUtc.Value + IdentityOtpPolicy.ResendCooldown > now;
    }

    private sealed class InFlightSendTracker
    {
        private readonly object _gate = new();
        private readonly Dictionary<string, List<DateTimeOffset>> _reservations = new(StringComparer.Ordinal);

        public void Reserve(string phoneNumber, DateTimeOffset reservedAtUtc)
        {
            lock (_gate)
            {
                if (!_reservations.TryGetValue(phoneNumber, out var list))
                {
                    list = [];
                    _reservations[phoneNumber] = list;
                }

                list.Add(reservedAtUtc);
            }
        }

        public void Release(string phoneNumber)
        {
            lock (_gate)
            {
                if (_reservations.TryGetValue(phoneNumber, out var list) && list.Count > 0)
                {
                    list.RemoveAt(0);
                    if (list.Count == 0)
                    {
                        _reservations.Remove(phoneNumber);
                    }
                }
            }
        }

        public (int Count, DateTimeOffset? LatestReservedAtUtc) GetSnapshot(string phoneNumber, DateTimeOffset now)
        {
            lock (_gate)
            {
                if (!_reservations.TryGetValue(phoneNumber, out var list))
                {
                    return (0, null);
                }

                list.RemoveAll(t => t <= now - IdentityOtpPolicy.ResendWindow);
                if (list.Count == 0)
                {
                    _reservations.Remove(phoneNumber);
                    return (0, null);
                }

                return (list.Count, list[^1]);
            }
        }
    }

    private byte[] ComputeOtpDigest(Guid requestId, string phoneNumber, string otp)
    {
        var material = Encoding.UTF8.GetBytes(
            $"password-recovery-otp|{requestId:N}|{phoneNumber}|{otp}");
        return HMACSHA256.HashData(otpSecurityKeys.HmacKey, material);
    }

    private static PasswordManagementResult Failed(PasswordRecoveryFailure failure) =>
        new(false, failure);
}
