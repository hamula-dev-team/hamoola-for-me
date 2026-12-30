namespace Hamoola.Modules.Verification.Application.Abstractions;

/// <summary>Per-section verification state inside a unified dossier.</summary>
public sealed record VerificationSectionDto(
    string SectionType,
    string Status,
    string? RejectionReason,
    DateTimeOffset? SubmittedAt,
    DateTimeOffset? ReviewedAt,
    bool CanEdit,
    string? RejectType = null,
    string? RejectionCode = null);

/// <summary>Uploaded verification attachment metadata without exposing internal storage keys.</summary>
public sealed record VerificationDocumentDto(
    Guid Id,
    string DocumentType,
    string MimeType,
    int FileSizeBytes,
    DateTimeOffset UpdatedAt,
    string? SectionType = null,
    string? DownloadUrl = null,
    string? ChecksumSha256 = null);

/// <summary>Applicant-submitted national identity draft values.</summary>
public sealed record PersonalIdDraftDto(
    string? FirstName,
    string? SecondName,
    string? ThirdName,
    string? LastName,
    string? IdDocumentType,
    string? NationalityCode,
    string? IdNumber,
    string? IdIssuingAuthority,
    DateOnly? IdIssueDate,
    DateOnly? IdExpiryDate,
    string? PlaceOfBirth,
    DateOnly? DateOfBirth);

/// <summary>Applicant-facing state of the latest personal identity verification request and attachments.</summary>
public sealed record MyPersonalIdVerificationDto(
    Guid? RequestId,
    string Status,
    short AttemptNumber,
    DateTimeOffset? SubmittedAt,
    DateTimeOffset? ReviewedAt,
    string? RejectionReason,
    bool IsLockedForReview,
    bool CanEdit,
    PersonalIdDraftDto? Draft,
    IReadOnlyList<VerificationDocumentDto> Documents,
    IReadOnlyList<VerificationSectionDto>? Sections = null,
    string ExpiryStatus = "VALID",
    DateOnly? NextDocumentExpiry = null);

public sealed record PersonalIdEditEligibility(
    string? Status,
    bool IsLockedForReview);

public sealed record CompanyDraftDto(
    string? CompanyRole,
    string? EnterpriseName,
    string? CommercialRegistrationNumber,
    DateOnly? CrExpiryDate,
    string? TransportLicenseNumber,
    DateOnly? TransportLicenseExpiryDate);

public sealed record MyCompanyVerificationDto(
    Guid? RequestId,
    string Status,
    short AttemptNumber,
    DateTimeOffset? SubmittedAt,
    DateTimeOffset? ReviewedAt,
    string? RejectionReason,
    bool IsLockedForReview,
    bool CanEdit,
    bool IsPersonalIdVerified,
    CompanyDraftDto? Draft,
    IReadOnlyList<VerificationDocumentDto> Documents,
    IReadOnlyList<VerificationSectionDto>? Sections = null,
    string ExpiryStatus = "VALID",
    DateOnly? NextDocumentExpiry = null);

public sealed record DriverDraftDto(
    string? DriverType,
    string? LicenseNumber,
    string? LicenseCategory,
    DateOnly? LicenseExpiryDate);

public sealed record MyDriverVerificationDto(
    Guid? RequestId,
    Guid? PersonalIdRequestId,
    Guid? SubmissionGroupId,
    string Status,
    short AttemptNumber,
    DateTimeOffset? SubmittedAt,
    DateTimeOffset? ReviewedAt,
    string? RejectionReason,
    bool IsLockedForReview,
    bool CanEdit,
    bool IsAlreadyVerified,
    PersonalIdDraftDto? PersonalIdDraft,
    DriverDraftDto? DriverDraft,
    IReadOnlyList<VerificationDocumentDto> Documents,
    IReadOnlyList<VerificationSectionDto>? Sections = null,
    string ExpiryStatus = "VALID",
    DateOnly? NextDocumentExpiry = null);

public sealed record MyPartnerVerificationDto(
    Guid? RequestId,
    Guid? PersonalIdRequestId,
    Guid? SubmissionGroupId,
    string Status,
    short AttemptNumber,
    DateTimeOffset? SubmittedAt,
    DateTimeOffset? ReviewedAt,
    string? RejectionReason,
    bool IsLockedForReview,
    bool CanEdit,
    bool IsAlreadyVerified,
    PersonalIdDraftDto? PersonalIdDraft,
    CompanyDraftDto? CompanyDraft,
    IReadOnlyList<VerificationDocumentDto> Documents,
    IReadOnlyList<VerificationSectionDto>? Sections = null,
    string ExpiryStatus = "VALID",
    DateOnly? NextDocumentExpiry = null);

public sealed record StoredDocumentAccessDto(
    Guid RequestId,
    Guid OwnerUserId,
    string DocumentType,
    string FileStorageKey,
    string MimeType,
    string? RequestStatus = null,
    Guid? AssignedStaffId = null,
    DateTimeOffset? AssignmentExpiresAt = null,
    Guid? PortalAccountId = null);

/// <summary>Pending queue revocation or expiration notice requiring acknowledgement by the affected officer.</summary>
public sealed record AdminQueueNoticeDto(
    Guid RequestId,
    string RequestType,
    string ReasonCode,
    DateTimeOffset CreatedAt,
    DateTimeOffset? BlockedUntil);

/// <summary>Admin-configurable visual highlight toggles and colors for Verification Queue and Sidebar indicators.</summary>
public sealed record AdminQueueVisualPolicyDto(
    bool IndicatorsEnabled = true,
    bool AvailableEnabled = true,
    string AvailableColor = "#10B981",
    bool InReviewEnabled = true,
    string InReviewColor = "#F59E0B",
    bool RejectedEnabled = true,
    string RejectedColor = "#EF4444");

/// <summary>Summary counters and active assignment policy thresholds for the admin verification queue.</summary>
public sealed record AdminVerificationQueueSummaryDto(
    int AvailableCount,
    int MyActiveCount,
    int? TeamActiveCount,
    int ReviewTimeoutMinutes,
    int MaxActiveAssignmentsPerStaff,
    int CooldownMinutes = 5,
    IReadOnlyList<AdminQueueNoticeDto>? PendingNotices = null,
    int RejectedCount = 0,
    AdminQueueVisualPolicyDto? VisualPolicy = null);

public sealed record AdminVerificationRequestRecord(
    Guid RequestId,
    Guid UserId,
    Guid PortalAccountId,
    string RequestType,
    Guid? SubmissionGroupId,
    short AttemptNumber,
    string Status,
    DateTimeOffset? SubmittedAt,
    DateTimeOffset? ReviewedAt,
    Guid? ReviewedByStaffId,
    string? RejectionReason,
    Guid? AssignedStaffId,
    DateTimeOffset? AssignedAt,
    DateTimeOffset? AssignmentExpiresAt,
    int AssignmentVersion,
    IReadOnlyDictionary<string, string> SubmittedDraft,
    IReadOnlyList<VerificationDocumentDto> Documents,
    IReadOnlyList<VerificationSectionDto>? Sections = null);

/// <summary>Scoped verification queue item projection with colleague-isolation redaction applied.</summary>
public sealed record AdminVerificationRequestDto(
    Guid RequestId,
    Guid UserId,
    Guid PortalAccountId,
    string RequestType,
    string SubRoleLabel,
    Guid? SubmissionGroupId,
    short AttemptNumber,
    string Status,
    string ApplicantName,
    string ApplicantPhone,
    DateTimeOffset? SubmittedAt,
    DateTimeOffset? ReviewedAt,
    Guid? ReviewedByStaffId,
    string? RejectionReason,
    bool IsAssignedToCaller,
    bool IsAssignedToOther,
    Guid? AssignedStaffId,
    string? AssignedStaffNameAr,
    string? AssignedStaffNameEn,
    string? AssignedStaffEmployeeCode,
    DateTimeOffset? AssignedAt,
    DateTimeOffset? AssignmentExpiresAt,
    int? AssignmentVersion,
    IReadOnlyDictionary<string, string> SubmittedDraft,
    IReadOnlyList<VerificationDocumentDto> Documents,
    IReadOnlyList<VerificationSectionDto>? Sections = null);

public sealed record AdminSectionDecisionInput(
    string SectionType,
    string Decision,
    string? RejectionReason = null,
    string? RejectionCode = null,
    string? RejectType = null);

public sealed record RejectionReasonDto(
    string Code,
    string TitleAr,
    string TitleEn,
    string? DescriptionAr,
    string? DescriptionEn,
    string DefaultRejectType,
    IReadOnlyList<string> ApplicableSections,
    bool IsActive,
    int SortOrder,
    string? RowVersion = null);

public sealed record UpsertRejectionReasonRequest(
    string Code,
    string TitleAr,
    string TitleEn,
    string? DescriptionAr,
    string? DescriptionEn,
    string DefaultRejectType,
    IReadOnlyList<string> ApplicableSections,
    bool IsActive,
    int SortOrder,
    string? ExpectedRowVersion = null);

public sealed record VerificationAuditEventDto(
    Guid Id,
    Guid RequestId,
    string? SectionCode,
    string EventType,
    string ActorType,
    Guid? ActorId,
    string Payload,
    DateTimeOffset CreatedAt);

public sealed record DecideDossierOutcome(
    bool Succeeded,
    string? ErrorCode,
    Guid RequestId,
    string DossierStatus,
    string AccountVerificationStatus,
    Guid? IdentityId,
    Guid? CompanyId,
    Guid? ShipperId,
    Guid? DriverId,
    Guid? PartnerId);

public sealed record QueueOperationOutcome(
    bool Succeeded,
    string? ErrorCode,
    AdminVerificationRequestRecord? Request);

public sealed record CloseVerificationOutcome(
    bool Succeeded,
    string? ErrorCode);
