namespace Hamoola.UserManagement.Domain.Entities;

public enum UserAccountType
{
    ServiceRequester,
    Driver,
    TransportOffice
}

public enum RequesterProfileType
{
    IndividualRequester,
    CommercialRequester
}

public enum RegistrationProcessStatus
{
    PendingVerification,
    Verified,
    PendingIdentityCreation,
    IdentityCreated,
    PendingProfileCreation,
    RetryPending,
    Completed,
    Failed,
    Cancelled
}

public sealed class RegistrationProcess
{
    public Guid RegistrationBindingId { get; init; }
    public Guid ProvisioningRequestId { get; init; }
    public Guid? IdentityUserId { get; set; }
    public UserAccountType AccountType { get; init; }
    public RequesterProfileType? RequesterProfileType { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string? PhoneNumberE164 { get; set; }
    public RegistrationProcessStatus Status { get; set; }
    public bool TermsAccepted { get; init; }
    public string TermsVersion { get; init; } = string.Empty;
    public DateTimeOffset TermsAcceptedAtUtc { get; init; }
    public int RetryCount { get; set; }
    public string? LastError { get; set; }
    public DateTimeOffset? NextRetryAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}
