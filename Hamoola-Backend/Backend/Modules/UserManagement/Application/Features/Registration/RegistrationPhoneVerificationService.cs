using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class RegistrationPhoneVerificationService(
    IRegistrationStore registrationStore,
    IIdentityRegistrationOtp identityOtp,
    IRegistrationTokenProtector tokenProtector,
    RegistrationSecurityKeys securityKeys,
    TimeProvider timeProvider) : IRegistrationPhoneVerificationService
{
    public async Task<RegistrationOperationResult<RegistrationPhoneOperationResponse>> VerifyOtpAsync(
        Guid registrationBindingId,
        string accessToken,
        string otp,
        string clientIpAddress,
        CancellationToken cancellationToken)
    {
        await using var lease = await registrationStore.AcquireLockAsync(cancellationToken);
        var operation = await registrationStore.FindOperationByRegistrationBindingIdAsync(registrationBindingId, cancellationToken);
        if (operation is null)
        {
            return Failed(RegistrationFailure.RegistrationNotFound);
        }

        var accessFailure = ValidateAccess(operation, accessToken);
        if (accessFailure != RegistrationFailure.None)
        {
            return Failed(accessFailure);
        }

        if (operation.Process.Status != RegistrationProcessStatus.PendingVerification)
        {
            return operation.Process.Status is RegistrationProcessStatus.Verified or
                RegistrationProcessStatus.PendingIdentityCreation or RegistrationProcessStatus.IdentityCreated or
                RegistrationProcessStatus.PendingProfileCreation or RegistrationProcessStatus.RetryPending or
                RegistrationProcessStatus.Completed
                ? Succeeded(ToResponse(operation))
                : Failed(RegistrationFailure.RegistrationNotReady);
        }

        var result = await identityOtp.VerifyOtpAsync(
            registrationBindingId, otp, clientIpAddress, cancellationToken);

        IdentityVerificationProof? recoveredProof = null;
        var proof = result.VerificationProof;
        var proofExpiresAt = result.VerificationProofExpiresAtUtc;
        var phoneNumberE164 = result.PhoneNumberE164;
        if (!result.Succeeded && result.Failure == IdentityOtpFailure.AlreadyVerified)
        {
            recoveredProof = await identityOtp.GetCurrentVerificationProofAsync(registrationBindingId, cancellationToken);
            proof = recoveredProof?.Proof;
            proofExpiresAt = recoveredProof?.ExpiresAtUtc;
        }

        if (proof is null || proofExpiresAt is null || string.IsNullOrWhiteSpace(phoneNumberE164))
        {
            return Failed(StartRegistrationService.MapIdentityFailure(result.Failure));
        }

        var purpose = VerificationProofPurpose(registrationBindingId, phoneNumberE164);
        operation.EncryptedVerificationProof = tokenProtector.EncryptSensitiveValue(proof, purpose);
        operation.ProofEncryptionKeyVersion = securityKeys.KeyVersion;
        operation.VerificationProofExpiresAtUtc = proofExpiresAt;
        operation.Process.PhoneNumberE164 = phoneNumberE164;
        operation.Process.Status = RegistrationProcessStatus.Verified;
        operation.Process.LastError = null;
        operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
        await registrationStore.SaveAsync(operation, cancellationToken);
        return Succeeded(ToResponse(operation));
    }

    public async Task<RegistrationOperationResult<RegistrationPhoneOperationResponse>> ResendOtpAsync(
        Guid registrationBindingId,
        string accessToken,
        string clientIpAddress,
        CancellationToken cancellationToken)
    {
        await using var lease = await registrationStore.AcquireLockAsync(cancellationToken);
        var operation = await registrationStore.FindOperationByRegistrationBindingIdAsync(registrationBindingId, cancellationToken);
        if (operation is null)
        {
            return Failed(RegistrationFailure.RegistrationNotFound);
        }

        var accessFailure = ValidateAccess(operation, accessToken);
        if (accessFailure != RegistrationFailure.None)
        {
            return Failed(accessFailure);
        }

        if (operation.Process.Status != RegistrationProcessStatus.PendingVerification)
        {
            return Failed(RegistrationFailure.RegistrationNotReady);
        }

        var result = await identityOtp.ResendOtpAsync(
            registrationBindingId, clientIpAddress, cancellationToken);
        if (!result.Succeeded)
        {
            return Failed(StartRegistrationService.MapIdentityFailure(result.Failure));
        }

        operation.OtpExpiresAtUtc = result.ExpiresAtUtc ?? default;
        operation.ResendAvailableAtUtc = result.ResendAvailableAtUtc ?? default;
        operation.OtpDispatchSucceeded = true;
        operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
        await registrationStore.SaveAsync(operation, cancellationToken);
        return Succeeded(ToResponse(operation));
    }

    internal static string VerificationProofPurpose(Guid bindingId, string phoneNumberE164) =>
        $"registration-proof|{bindingId:N}|{phoneNumberE164}";

    private RegistrationFailure ValidateAccess(RegistrationOperation operation, string accessToken)
    {
        var now = timeProvider.GetUtcNow();
        if (operation.RegistrationAccessTokenExpiresAtUtc <= now)
        {
            return RegistrationFailure.AccessTokenExpired;
        }

        return tokenProtector.ValidateAccessToken(
            operation.Process.RegistrationBindingId,
            accessToken,
            operation.RegistrationAccessTokenHash,
            operation.RegistrationAccessTokenExpiresAtUtc,
            now)
            ? RegistrationFailure.None
            : RegistrationFailure.InvalidAccessToken;
    }

    private static RegistrationPhoneOperationResponse ToResponse(RegistrationOperation operation) => new(
        operation.Process.RegistrationBindingId,
        operation.Process.Status,
        operation.MaskedPhoneNumber,
        operation.OtpExpiresAtUtc == default ? null : operation.OtpExpiresAtUtc,
        operation.ResendAvailableAtUtc == default ? null : operation.ResendAvailableAtUtc);

    private static RegistrationOperationResult<RegistrationPhoneOperationResponse> Succeeded(
        RegistrationPhoneOperationResponse value) => new(true, RegistrationFailure.None, value);

    private static RegistrationOperationResult<RegistrationPhoneOperationResponse> Failed(
        RegistrationFailure failure) => new(false, failure);
}
