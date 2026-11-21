using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class RegistrationSessionService(
    IRegistrationStore registrationStore,
    IRegistrationTokenProtector tokenProtector,
    RegistrationOptions options,
    TimeProvider timeProvider) : IRegistrationSessionService
{
    public async Task<RegistrationOperationResult<RegistrationStatusResponse>> GetRegistrationStatusAsync(
        Guid registrationBindingId,
        string accessToken,
        CancellationToken cancellationToken)
    {
        await using var lease = await registrationStore.AcquireLockAsync(cancellationToken);
        var operation = await registrationStore.FindOperationByRegistrationBindingIdAsync(registrationBindingId, cancellationToken);
        if (operation is null)
        {
            return Failed<RegistrationStatusResponse>(RegistrationFailure.RegistrationNotFound);
        }

        var validation = Validate(operation, accessToken);
        if (validation != RegistrationFailure.None)
        {
            return Failed<RegistrationStatusResponse>(validation);
        }

        return new RegistrationOperationResult<RegistrationStatusResponse>(
            true, RegistrationFailure.None, ToStatus(operation));
    }

    public async Task<RegistrationOperationResult<StartRegistrationResponse>> RefreshRegistrationAccessAsync(
        Guid registrationBindingId,
        string accessToken,
        CancellationToken cancellationToken)
    {
        await using var lease = await registrationStore.AcquireLockAsync(cancellationToken);
        var operation = await registrationStore.FindOperationByRegistrationBindingIdAsync(registrationBindingId, cancellationToken);
        if (operation is null)
        {
            return Failed<StartRegistrationResponse>(RegistrationFailure.RegistrationNotFound);
        }

        var validation = Validate(operation, accessToken);
        if (validation != RegistrationFailure.None)
        {
            return Failed<StartRegistrationResponse>(validation);
        }

        var token = tokenProtector.CreateAccessToken(
            registrationBindingId,
            timeProvider.GetUtcNow(),
            options.AccessTokenLifetime);
        operation.RegistrationAccessTokenHash = token.Hash;
        operation.EncryptedRegistrationAccessToken = token.EncryptedToken;
        operation.TokenEncryptionKeyVersion = token.KeyVersion;
        operation.RegistrationAccessTokenExpiresAtUtc = token.ExpiresAtUtc;
        operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
        await registrationStore.SaveAsync(operation, cancellationToken);

        return new RegistrationOperationResult<StartRegistrationResponse>(
            true,
            RegistrationFailure.None,
            ToStartResponse(operation, token.Token));
    }

    public async Task<bool> ValidateRegistrationAccessTokenAsync(
        Guid registrationBindingId,
        string accessToken,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        await using var lease = await registrationStore.AcquireLockAsync(cancellationToken);
        var operation = await registrationStore.FindOperationByRegistrationBindingIdAsync(registrationBindingId, cancellationToken);
        return operation is not null && Validate(operation, accessToken) == RegistrationFailure.None;
    }

    public async Task<bool> ExpireRegistrationAsync(
        Guid registrationBindingId,
        CancellationToken cancellationToken)
    {
        await using var lease = await registrationStore.AcquireLockAsync(cancellationToken);
        var operation = await registrationStore.FindOperationByRegistrationBindingIdAsync(registrationBindingId, cancellationToken);
        if (operation is null || operation.Process.Status != RegistrationProcessStatus.PendingVerification ||
            operation.IdempotencyExpiresAtUtc > timeProvider.GetUtcNow())
        {
            return false;
        }

        operation.Process.Status = RegistrationProcessStatus.Cancelled;
        operation.Process.LastError = "RegistrationExpired";
        operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
        operation.EncryptedRegistrationAccessToken = null;
        operation.EncryptedVerificationProof = null;
        await registrationStore.SaveAsync(operation, cancellationToken);
        return true;
    }

    private RegistrationFailure Validate(RegistrationOperation operation, string accessToken)
    {
        if (operation.RegistrationAccessTokenExpiresAtUtc <= timeProvider.GetUtcNow())
        {
            return RegistrationFailure.AccessTokenExpired;
        }

        return tokenProtector.ValidateAccessToken(
            operation.Process.RegistrationBindingId,
            accessToken,
            operation.RegistrationAccessTokenHash,
            operation.RegistrationAccessTokenExpiresAtUtc,
            timeProvider.GetUtcNow())
            ? RegistrationFailure.None
            : RegistrationFailure.InvalidAccessToken;
    }

    internal static RegistrationStatusResponse ToStatus(RegistrationOperation operation) => new(
        operation.Process.RegistrationBindingId,
        operation.Process.AccountType,
        operation.Process.RequesterProfileType,
        operation.Process.FullName,
        operation.Process.Status,
        operation.MaskedPhoneNumber,
        operation.Process.IdentityUserId,
        operation.Process.RetryCount,
        operation.Process.LastError,
        operation.Process.CreatedAtUtc,
        operation.Process.UpdatedAtUtc);

    private StartRegistrationResponse ToStartResponse(RegistrationOperation operation, string? token = null)
    {
        token ??= tokenProtector.DecryptAccessToken(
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

    private static RegistrationOperationResult<T> Failed<T>(RegistrationFailure failure) =>
        new(false, failure);
}
