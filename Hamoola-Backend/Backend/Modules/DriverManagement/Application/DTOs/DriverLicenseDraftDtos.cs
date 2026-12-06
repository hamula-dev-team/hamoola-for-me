using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.DriverManagement.Domain.Enums;

namespace Hamoola.DriverManagement.Application.DTOs;

public sealed record DriverLicenseDraftViewDto(
    Guid DraftId,
    Guid UserProfileId,
    string DraftStatus,
    string? LicenseNumber,
    DriverLicenseType? LicenseType,
    DateOnly? IssueDate,
    DateOnly? ExpiryDate,
    string? IssuingAuthority,
    int EditVersion,
    DateTimeOffset LastActivityAtUtc,
    IReadOnlyList<DraftDocumentViewDto> Documents,
    OfficialDriverLicenseViewDto? OfficialLicense,
    string? RejectionReasonSummary = null,
    IReadOnlyList<PendingDocumentUploadOperationDto>? PendingUploadOperations = null);

public sealed record OfficialDriverLicenseViewDto(
    bool IsDriverLicenseApproved,
    string? DriverLicenseNumber,
    string? LicenseType,
    DateOnly? IssueDate,
    DateOnly? ExpiryDate,
    string? IssuingAuthority,
    Guid? ApprovedLicenseSnapshotId,
    int OfficialLicenseVersion);

public sealed record UpdateDriverLicenseDraftRequest(
    int ExpectedEditVersion,
    string? LicenseNumber,
    DriverLicenseType? LicenseType,
    DateOnly? IssueDate,
    DateOnly? ExpiryDate,
    string? IssuingAuthority);

public sealed record DriverLicenseReadinessDto(
    bool IsReady,
    IReadOnlyList<string> MissingFields,
    IReadOnlyList<string> MissingDocuments,
    IReadOnlyList<string> RejectedDocumentsToReplace);

public sealed record SubmitDriverLicenseDraftRequest(int ExpectedEditVersion);

public sealed record SubmitDriverLicenseDraftResponse(
    Guid SnapshotId,
    Guid RequestId,
    Guid? VerificationCaseId,
    string Status,
    int SubmissionNumber);
