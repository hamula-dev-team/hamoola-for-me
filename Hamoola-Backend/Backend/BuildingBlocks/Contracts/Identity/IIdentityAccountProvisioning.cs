namespace Hamoola.BuildingBlocks.Contracts.Identity;

public interface IIdentityAccountProvisioning
{
    Task<IdentityAccountProvisioningResult> ProvisionAsync(
        IdentityAccountProvisioningRequest request,
        CancellationToken cancellationToken);
}

public sealed record IdentityAccountProvisioningRequest(
    Guid ProvisioningRequestId,
    Guid RegistrationBindingId,
    string VerificationProof,
    string PhoneNumber,
    string Password);

public sealed record IdentityAccountProvisioningResult(
    bool Succeeded,
    IdentityAccountProvisioningFailure Failure,
    Guid? IdentityUserId = null);

public enum IdentityAccountProvisioningFailure
{
    None,
    InvalidRequest,
    InvalidPhoneNumber,
    VerificationProofInvalid,
    PhoneNumberAlreadyRegistered,
    PasswordRejected,
    IdempotencyConflict,
    DependencyUnavailable
}
