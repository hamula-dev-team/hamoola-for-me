using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class CompleteRegistrationService(
    IRegistrationStore registrationStore,
    IIdentityAccountProvisioning identityAccountProvisioning,
    IUserProfileCreationService userProfileCreationService,
    IRegistrationTokenProtector tokenProtector,
    TimeProvider timeProvider)
{
    private static readonly TimeSpan[] RetryIntervals =
    [
        TimeSpan.FromMinutes(1),
        TimeSpan.FromMinutes(5),
        TimeSpan.FromMinutes(15),
        TimeSpan.FromMinutes(30),
        TimeSpan.FromMinutes(60)
    ];

    public async Task<RegistrationOperationResult<CompleteRegistrationResponse>> CompleteAsync(
        Guid registrationBindingId,
        string accessToken,
        string? password,
        CancellationToken cancellationToken)
    {
        await using var lease = await registrationStore.AcquireLockAsync(cancellationToken);
        var operation = registrationStore.FindOperationByRegistrationBindingId(registrationBindingId);
        if (operation is null)
        {
            return Failed(RegistrationFailure.RegistrationNotFound);
        }

        var accessFailure = ValidateAccess(operation, accessToken);
        if (accessFailure != RegistrationFailure.None)
        {
            return Failed(accessFailure);
        }

        if (operation.Process.Status == RegistrationProcessStatus.Completed)
        {
            return Succeeded(ToResponse(operation));
        }

        if (operation.Process.IdentityUserId is not null)
        {
            return Failed(RegistrationFailure.ProfileCreationFailed, ToResponse(operation));
        }

        if (operation.Process.IdentityUserId is null)
        {
            if (operation.Process.Status is not (RegistrationProcessStatus.Verified or
                RegistrationProcessStatus.PendingIdentityCreation))
            {
                return Failed(RegistrationFailure.RegistrationNotReady);
            }

            if (string.IsNullOrWhiteSpace(password))
            {
                return Failed(RegistrationFailure.InvalidRequest);
            }

            var proof = DecryptProof(operation);
            if (proof is null)
            {
                operation.Process.Status = RegistrationProcessStatus.Failed;
                operation.Process.LastError = RegistrationFailure.VerificationProofExpired.ToString();
                operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
                registrationStore.Save(operation);
                return Failed(RegistrationFailure.VerificationProofExpired);
            }

            operation.Process.Status = RegistrationProcessStatus.PendingIdentityCreation;
            operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
            registrationStore.Save(operation);

            IdentityAccountProvisioningResult provisioningResult;
            try
            {
                provisioningResult = await identityAccountProvisioning.ProvisionAsync(
                    new IdentityAccountProvisioningRequest(
                        operation.Process.ProvisioningRequestId,
                        registrationBindingId,
                        proof,
                        operation.Process.PhoneNumberE164!,
                        password),
                    cancellationToken);
            }
            catch (Exception) when (!cancellationToken.IsCancellationRequested)
            {
                operation.Process.Status = RegistrationProcessStatus.Verified;
                operation.Process.LastError = RegistrationFailure.DependencyUnavailable.ToString();
                operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
                registrationStore.Save(operation);
                return Failed(RegistrationFailure.DependencyUnavailable);
            }

            if (!provisioningResult.Succeeded || provisioningResult.IdentityUserId is null)
            {
                var failure = MapProvisioningFailure(provisioningResult.Failure);
                operation.Process.Status = failure == RegistrationFailure.VerificationProofExpired
                    ? RegistrationProcessStatus.Failed
                    : RegistrationProcessStatus.Verified;
                operation.Process.LastError = failure.ToString();
                operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
                registrationStore.Save(operation);
                return Failed(failure);
            }

            operation.Process.IdentityUserId = provisioningResult.IdentityUserId;
            operation.Process.Status = RegistrationProcessStatus.IdentityCreated;
            operation.Process.LastError = null;
            operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
            registrationStore.Save(operation);
        }

        return await CreateProfileAsync(operation, isAutomaticRetry: false, cancellationToken);
    }

    public async Task RetryDueProfilesAsync(CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        foreach (var operation in registrationStore.GetAllOperations())
        {
            if (operation.Process.IdentityUserId is null ||
                operation.Process.Status is not (RegistrationProcessStatus.IdentityCreated or
                    RegistrationProcessStatus.PendingProfileCreation or RegistrationProcessStatus.RetryPending) ||
                (operation.Process.NextRetryAtUtc is not null && operation.Process.NextRetryAtUtc > now))
            {
                continue;
            }

            await RetryProfileAsync(operation.Process.RegistrationBindingId, cancellationToken);
        }
    }

    public async Task RetryProfileAsync(Guid registrationBindingId, CancellationToken cancellationToken)
    {
        await using var lease = await registrationStore.AcquireLockAsync(cancellationToken);
        var operation = registrationStore.FindOperationByRegistrationBindingId(registrationBindingId);
        if (operation is null || operation.Process.IdentityUserId is null ||
            operation.Process.Status is not (RegistrationProcessStatus.IdentityCreated or
                RegistrationProcessStatus.PendingProfileCreation or RegistrationProcessStatus.RetryPending) ||
            (operation.Process.NextRetryAtUtc is not null && operation.Process.NextRetryAtUtc > timeProvider.GetUtcNow()))
        {
            return;
        }

        await CreateProfileAsync(operation, isAutomaticRetry: true, cancellationToken);
    }

    private async Task<RegistrationOperationResult<CompleteRegistrationResponse>> CreateProfileAsync(
        RegistrationOperation operation,
        bool isAutomaticRetry,
        CancellationToken cancellationToken)
    {
        operation.Process.Status = RegistrationProcessStatus.PendingProfileCreation;
        operation.Process.NextRetryAtUtc = null;
        operation.Process.UpdatedAtUtc = timeProvider.GetUtcNow();
        registrationStore.Save(operation);

        ProfileCreationResult profileResult;
        try
        {
            profileResult = await userProfileCreationService.CreateUserProfileAsync(
                new CreateUserProfileRequest(
                    operation.Process.IdentityUserId!.Value,
                    operation.Process.AccountType,
                    operation.Process.RequesterProfileType,
                    operation.Process.FullName),
                cancellationToken);
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            profileResult = new ProfileCreationResult(false, null, RegistrationFailure.ProfileCreationFailed, IsTransient: true);
        }

        var now = timeProvider.GetUtcNow();
        if (profileResult.Succeeded)
        {
            operation.Process.Status = RegistrationProcessStatus.Completed;
            operation.Process.LastError = null;
            operation.Process.NextRetryAtUtc = null;
            operation.Process.UpdatedAtUtc = now;
            registrationStore.Save(operation);
            return Succeeded(ToResponse(operation));
        }

        operation.Process.LastError = RegistrationFailure.ProfileCreationFailed.ToString();
        if (!profileResult.IsTransient)
        {
            operation.Process.Status = RegistrationProcessStatus.Failed;
            operation.Process.NextRetryAtUtc = null;
        }
        else if (isAutomaticRetry)
        {
            operation.Process.RetryCount++;
        }

        if (profileResult.IsTransient && operation.Process.RetryCount >= RetryIntervals.Length)
        {
            operation.Process.Status = RegistrationProcessStatus.Failed;
            operation.Process.NextRetryAtUtc = null;
        }
        else if (profileResult.IsTransient)
        {
            operation.Process.Status = RegistrationProcessStatus.RetryPending;
            operation.Process.NextRetryAtUtc = now + RetryIntervals[operation.Process.RetryCount];
        }

        operation.Process.UpdatedAtUtc = now;
        registrationStore.Save(operation);
        return Failed(RegistrationFailure.ProfileCreationFailed, ToResponse(operation));
    }

    private string? DecryptProof(RegistrationOperation operation)
    {
        if (operation.EncryptedVerificationProof is null ||
            operation.VerificationProofExpiresAtUtc is null ||
            operation.VerificationProofExpiresAtUtc <= timeProvider.GetUtcNow() ||
            operation.Process.PhoneNumberE164 is null)
        {
            return null;
        }

        var purpose = RegistrationPhoneVerificationService.VerificationProofPurpose(
            operation.Process.RegistrationBindingId,
            operation.Process.PhoneNumberE164);
        return tokenProtector.DecryptSensitiveValue(operation.EncryptedVerificationProof, purpose);
    }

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

    private static RegistrationFailure MapProvisioningFailure(IdentityAccountProvisioningFailure failure) => failure switch
    {
        IdentityAccountProvisioningFailure.InvalidRequest => RegistrationFailure.InvalidRequest,
        IdentityAccountProvisioningFailure.InvalidPhoneNumber => RegistrationFailure.InvalidPhoneNumber,
        IdentityAccountProvisioningFailure.VerificationProofInvalid => RegistrationFailure.VerificationProofExpired,
        IdentityAccountProvisioningFailure.PhoneNumberAlreadyRegistered => RegistrationFailure.PhoneNumberAlreadyRegistered,
        IdentityAccountProvisioningFailure.PasswordRejected => RegistrationFailure.PasswordRejected,
        IdentityAccountProvisioningFailure.IdempotencyConflict => RegistrationFailure.IdempotencyConflict,
        IdentityAccountProvisioningFailure.DependencyUnavailable => RegistrationFailure.DependencyUnavailable,
        _ => RegistrationFailure.DependencyUnavailable
    };

    private static CompleteRegistrationResponse ToResponse(RegistrationOperation operation) => new(
        operation.Process.RegistrationBindingId,
        operation.Process.Status,
        operation.Process.IdentityUserId,
        operation.Process.RetryCount,
        operation.Process.NextRetryAtUtc);

    private static RegistrationOperationResult<CompleteRegistrationResponse> Succeeded(
        CompleteRegistrationResponse response) => new(true, RegistrationFailure.None, response);

    private static RegistrationOperationResult<CompleteRegistrationResponse> Failed(
        RegistrationFailure failure,
        CompleteRegistrationResponse? response = null) => new(false, failure, response);
}
