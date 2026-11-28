using Hamoola.Administration.Domain.Enums;
using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.Administration.Application.DTOs;

public sealed record VerificationCaseDetailDto(
    Guid CaseId,
    Guid VerificationRequestId,
    Guid UserId,
    Guid UserProfileId,
    Guid SnapshotId,
    string AccountType,
    int SubmissionNumber,
    string FullName,
    string PhoneNumber,
    VerificationCaseStatus Status,
    Guid? ActiveClaimId,
    string? ActiveReviewerName,
    DateTimeOffset? ClaimExpiresAtUtc,
    bool IsClaimActive,
    bool IsResubmission,
    DateTimeOffset SubmittedAtUtc,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? LastReopenedAtUtc,
    int ReopenCount,
    VerificationSnapshotContractDto? Snapshot,
    IReadOnlyList<DocumentAuditItemDto> DocumentAudits,
    DraftSubjectType? DraftSubjectType = null);

public sealed record DocumentAuditItemDto(
    Guid DocumentId,
    string DocumentType,
    string FileName,
    string MimeType,
    long FileSizeBytes,
    string Sha256Hash,
    DateOnly? ExpiryDate,
    DocumentAuditStatus AuditStatus,
    string? ReasonCode,
    string? ReviewerNotes,
    DateTimeOffset? AuditedAtUtc,
    Guid? AuditedByReviewerId);

public sealed record ReviewDocumentRequest(
    DocumentAuditStatus Status,
    string? ReasonCode,
    string? Notes);

public sealed record DocumentAuditRecordDto(
    Guid Id,
    Guid CaseId,
    Guid DocumentId,
    Guid ReviewerId,
    DocumentAuditStatus Status,
    string? ReasonCode,
    string? ReviewerNotes,
    DateTimeOffset AuditedAtUtc);

