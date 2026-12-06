using Hamoola.Administration.Domain.Enums;
using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.Administration.Application.DTOs;

public sealed record VerificationQueueItemDto(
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
    DraftSubjectType? DraftSubjectType = null);

public sealed record VerificationQueueFilter(
    string? AccountType = null,
    VerificationCaseStatus? Status = null,
    bool? IsResubmission = null,
    string? SearchTerm = null,
    DateTimeOffset? FromDateUtc = null,
    DateTimeOffset? ToDateUtc = null,
    int Page = 1,
    int PageSize = 20,
    DraftSubjectType? DraftSubjectType = null);

public sealed record ClaimCaseResponseDto(
    Guid ClaimId,
    Guid CaseId,
    Guid ReviewerId,
    string ReviewerName,
    DateTimeOffset ClaimedAtUtc,
    DateTimeOffset ExpiresAtUtc,
    int TtlSecondsRemaining,
    VerificationClaimStatus Status);

public sealed record RenewClaimResponseDto(
    Guid ClaimId,
    Guid CaseId,
    DateTimeOffset ExpiresAtUtc,
    int TtlSecondsRemaining,
    int ExtensionCount);

public sealed record ReleaseClaimRequest(
    string? Reason);

public sealed record ReleaseClaimResponseDto(
    Guid ClaimId,
    Guid CaseId,
    DateTimeOffset ReleasedAtUtc,
    VerificationCaseStatus CaseStatus);

