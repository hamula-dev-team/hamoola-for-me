namespace Hamoola.UserManagement.Domain.Entities;

public enum IdentityDocumentType
{
    NationalId,
    Passport,
    NationalIdCard
}

public enum ProfileDocumentType
{
    PersonalPhoto,
    IdentityFront,
    IdentityBack,
    IdentitySelfie,
    CommercialRegistryFront,
    CommercialRegistryBack,
    CommercialRegistryPdf,
    TaxCard,
    RepresentativeAuthorization,
    DriverLicenseFront,
    DriverLicenseBack,
    VehicleFront,
    VehicleBack,
    VehicleSide,
    VehiclePlate
}

public enum VerificationStatus
{
    Draft,
    Submitted,
    Approved,
    Rejected
}

public enum VerificationEventType
{
    Submitted,
    Approved,
    Rejected,
    Reopened,
    DraftedAfterApprovedChange
}

public sealed record IdentityProfileData
{
    public string? FullName { get; init; }
    public IdentityDocumentType? DocumentType { get; init; }
    public string? Nationality { get; init; }
    public string? DocumentNumber { get; init; }
    public string? IssuingAuthority { get; init; }
    public DateOnly? IssueDate { get; init; }
    public DateOnly? ExpiryDate { get; init; }
    public string? BirthPlace { get; init; }
    public DateOnly? BirthDate { get; init; }
    public Guid? PersonalPhotoDocumentId { get; init; }
    public Guid? IdentityFrontDocumentId { get; init; }
    public Guid? IdentityBackDocumentId { get; init; }
    public Guid? SelfieDocumentId { get; init; }
}

public sealed record CommercialRegistryData
{
    public string? BusinessName { get; init; }
    public string? RegistrationNumber { get; init; }
    public string? LegalForm { get; init; }
    public string? BusinessActivity { get; init; }
    public string? IssuingOffice { get; init; }
    public DateOnly? RegistrationDate { get; init; }
    public DateOnly? RenewalOrExpiryDate { get; init; }
    public string? RegisteredAddress { get; init; }
    public string? BusinessDescription { get; init; }
    public string? TaxNumber { get; init; }
    public Guid? TaxCardDocumentId { get; init; }
    public bool? ApplicantIsRegisteredOwnerOrManager { get; init; }
    public Guid? RegistryFrontDocumentId { get; init; }
    public Guid? RegistryBackDocumentId { get; init; }
    public Guid? RegistryPdfDocumentId { get; init; }
}

public sealed record AuthorizedRepresentativeData
{
    public string? FullName { get; init; }
    public IdentityDocumentType? IdentityDocumentType { get; init; }
    public string? IdentityDocumentNumber { get; init; }
    public Guid? AuthorizationDocumentId { get; init; }
}

public sealed record DriverLicenseData
{
    public string? LicenseNumber { get; init; }
    public string? Category { get; init; }
    public string? IssuingAuthority { get; init; }
    public DateOnly? IssueDate { get; init; }
    public DateOnly? ExpiryDate { get; init; }
    public Guid? FrontDocumentId { get; init; }
    public Guid? BackDocumentId { get; init; }
}

public sealed record DriverVehicleData
{
    public string? VehicleType { get; init; }
    public string? Category { get; init; }
    public string? Manufacturer { get; init; }
    public string? Model { get; init; }
    public int? Year { get; init; }
    public string? PlateNumber { get; init; }
    public string? Color { get; init; }
    public decimal? MaximumCapacity { get; init; }
    public string? CapacityUnit { get; init; }
    public string? BodyType { get; init; }
    public decimal? Volume { get; init; }
    public int? TrailersCount { get; init; }
    public IReadOnlyList<string> CargoTypes { get; init; } = [];
    public IReadOnlyList<string> ServiceAreas { get; init; } = [];
    public string? OperatingNotes { get; init; }
    public Guid? FrontDocumentId { get; init; }
    public Guid? BackDocumentId { get; init; }
    public Guid? SideDocumentId { get; init; }
    public Guid? PlateDocumentId { get; init; }
}

public sealed class ProfileDocumentRecord
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public ProfileDocumentType Type { get; init; }
    public string ContentType { get; init; } = string.Empty;
    public string FileName { get; init; } = string.Empty;
    public byte[] Content { get; init; } = [];
    public DateTimeOffset UploadedAtUtc { get; init; }
}

public sealed record ProfileDocumentView(
    Guid Id,
    ProfileDocumentType Type,
    string ContentType,
    long Length,
    DateTimeOffset UploadedAtUtc);

public sealed class ProfileVerificationCase
{
    public Guid Id { get; init; }
    public Guid UserProfileId { get; init; }
    public Guid UserId { get; init; }
    public VerificationStatus Status { get; set; }
    public int SubmissionNumber { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public List<ProfileVerificationEvent> Events { get; } = [];
}

public sealed record ProfileVerificationSnapshot(
    int SubmissionNumber,
    UserProfileType ProfileType,
    string FullName,
    IdentityProfileData? IdentityData,
    CommercialRegistryData? CommercialRegistryData,
    AuthorizedRepresentativeData? RepresentativeData,
    DriverLicenseData? DriverLicenseData,
    DriverVehicleData? VehicleData,
    IReadOnlyList<ProfileDocumentView> Documents);

public sealed record ProfileVerificationEvent(
    VerificationEventType Type,
    int SubmissionNumber,
    Guid ActorUserId,
    DateTimeOffset OccurredAtUtc,
    string? InternalReason,
    ProfileVerificationSnapshot? Snapshot);

public sealed record ProfileVerificationStatusView(
    Guid? VerificationId,
    VerificationStatus? Status,
    int SubmissionNumber,
    bool CanEdit,
    DateTimeOffset? SubmittedAtUtc,
    DateTimeOffset? ReviewedAtUtc);
