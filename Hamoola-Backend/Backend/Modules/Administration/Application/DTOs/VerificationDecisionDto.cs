using Hamoola.Administration.Domain.Enums;

namespace Hamoola.Administration.Application.DTOs;

public sealed record ApproveVerificationCaseRequest(
    string? Notes);

public sealed record RejectVerificationCaseRequest(
    string? Notes,
    IReadOnlyList<RejectionReasonInputDto> RejectionReasons);

public sealed record RejectionReasonInputDto(
    RejectionTargetType TargetType,
    string? TargetIdentifier,
    string ReasonCode,
    string Description,
    bool RequiresReplacement);

public sealed record VerificationDecisionResultDto(
    Guid DecisionId,
    Guid CaseId,
    VerificationDecisionType DecisionType,
    VerificationProcessingStatus ProcessingStatus,
    DateTimeOffset DecidedAtUtc,
    string? ReviewNotes,
    IReadOnlyList<RejectionReasonInputDto> RejectionReasons);

