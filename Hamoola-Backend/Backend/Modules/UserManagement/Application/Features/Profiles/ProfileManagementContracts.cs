using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed record UpdateMyProfileRequest(
    string FullName,
    IdentityProfileData? IdentityData,
    CommercialRegistryData? CommercialRegistryData,
    AuthorizedRepresentativeData? RepresentativeData,
    DriverLicenseData? DriverLicenseData,
    DriverVehicleData? VehicleData);

public sealed record CommercialRequesterProfileView(
    CommercialRegistryData? RegistryData,
    AuthorizedRepresentativeData? RepresentativeData);

public sealed record DriverProfileView(
    DriverLicenseData? LicenseData,
    DriverVehicleData? VehicleData);

public sealed record TransportOfficeProfileView(
    string? CommercialRegistrationNumber,
    string? BrokerLicenseNumber,
    DateOnly? BrokerLicenseExpiryDate,
    string? OfficeManagerName);

public sealed record TransportCompanyProfileView(
    string? CommercialRegistrationNumber,
    string? TaxNumber,
    string? FleetOperatorLicenseNumber,
    DateOnly? FleetOperatorLicenseExpiryDate,
    string? AuthorizedManagerName);

public sealed record UserProfileView(
    Guid ProfileId,
    Guid UserId,
    string FullName,
    UserAccountType AccountType,
    UserProfileType ProfileType,
    IdentityProfileData? IdentityData,
    CommercialRequesterProfileView? CommercialRequester,
    DriverProfileView? Driver,
    IReadOnlyList<ProfileDocumentView> Documents,
    ProfileVerificationStatusView Verification,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    TransportOfficeProfileView? TransportOffice = null,
    TransportCompanyProfileView? TransportCompany = null);

public sealed record ProfileRequirement(
    string Code,
    bool Required,
    bool Conditional = false);

public sealed record ProfileRequirementsResponse(
    UserProfileType ProfileType,
    bool VerificationSupported,
    IReadOnlyList<ProfileRequirement> Fields,
    IReadOnlyList<ProfileRequirement> Documents);

public enum ProfileOperationFailure
{
    None,
    ProfileNotFound,
    ProfileInconsistent,
    InvalidRequest,
    InvalidProfileType,
    VerificationLocked,
    DocumentNotFound,
    InvalidDocumentType,
    InvalidImage,
    FileTooLarge,
    RequirementsNotSupported,
    ProfileIncomplete,
    VerificationNotFound,
    VerificationNotSubmitted,
    VerificationAlreadyClosed,
    DraftApproved,
    ReopenReasonRequired,
    ReviewFailure
}

public sealed record ProfileOperationResult<T>(
    bool Succeeded,
    ProfileOperationFailure Failure,
    T? Value = default,
    IReadOnlyList<string>? MissingFields = null)
{
    public static ProfileOperationResult<T> Success(T value) =>
        new(true, ProfileOperationFailure.None, value);

    public static ProfileOperationResult<T> Failed(
        ProfileOperationFailure failure,
        IReadOnlyList<string>? missingFields = null) =>
        new(false, failure, MissingFields: missingFields);
}

public sealed record ProfileDocumentUploadResponse(ProfileDocumentView Document);

public sealed record SubmitVerificationResponse(
    Guid VerificationId,
    VerificationStatus Status,
    int SubmissionNumber,
    DateTimeOffset SubmittedAtUtc);

public sealed record VerificationHistoryItem(
    VerificationEventType Type,
    int SubmissionNumber,
    Guid ActorUserId,
    DateTimeOffset OccurredAtUtc,
    string? InternalReason);

public sealed record VerificationReviewQueueItem(
    Guid VerificationId,
    Guid UserId,
    string FullName,
    UserProfileType ProfileType,
    VerificationStatus Status,
    int SubmissionNumber,
    DateTimeOffset SubmittedAtUtc);

public sealed record VerificationReviewQueueResponse(
    IReadOnlyList<VerificationReviewQueueItem> Items,
    int Page,
    int PageSize,
    int TotalCount);

public sealed record VerificationReviewDetails(
    Guid VerificationId,
    Guid UserId,
    VerificationStatus Status,
    ProfileVerificationSnapshot? CurrentSubmission,
    IReadOnlyList<VerificationHistoryItem> History);

public sealed record ReviewDecisionRequest(string? InternalReason);
public sealed record ReopenVerificationRequest(string InternalReason);

public sealed record VerificationReviewActionResponse(
    Guid VerificationId,
    VerificationStatus Status,
    int SubmissionNumber,
    DateTimeOffset UpdatedAtUtc);

public sealed record ProfileDocumentContent(
    string ContentType,
    string FileName,
    byte[] Content);
