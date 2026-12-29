namespace Hamoola.Modules.Finance.Application.Features.SecurityDeposits;

public sealed record ResolvedSecurityDepositPolicyDto(
    bool HasActivePolicy,
    Guid? PolicyId,
    int? PolicyVersion,
    Guid? OverrideId,
    string ActorRoleCode,
    string CurrencyCode,
    string EnforcementMode,
    decimal? RequiredAmount,
    decimal? ReserveRatePerSettlement,
    int? ReplenishGraceHours,
    int? CooldownReleaseHours,
    decimal SlashMakerCheckerThreshold,
    bool IsOverridden,
    DateTimeOffset? EffectiveFromUtc,
    DateTimeOffset? EffectiveToUtc,
    int UncoveredClaimReviewDays = 14);

public sealed record SecurityDepositPolicyDto(
    Guid PolicyId,
    string ActorRoleCode,
    string CurrencyCode,
    string EnforcementMode,
    decimal? RequiredAmount,
    decimal? ReserveRatePerSettlement,
    int? ReplenishGraceHours,
    int? CooldownReleaseHours,
    decimal SlashMakerCheckerThreshold,
    int PolicyVersion,
    DateTimeOffset EffectiveFromUtc,
    DateTimeOffset? EffectiveToUtc,
    bool IsActive,
    string AuditReason,
    Guid CreatedByActorUserId,
    DateTimeOffset CreatedAtUtc,
    int ConcurrencyVersion,
    int UncoveredClaimReviewDays = 14);

public sealed record PublishSecurityDepositPolicyRequest(
    string ActorRoleCode,
    string CurrencyCode,
    string EnforcementMode,
    decimal? RequiredAmount,
    decimal? ReserveRatePerSettlement,
    int? ReplenishGraceHours,
    int? CooldownReleaseHours,
    decimal SlashMakerCheckerThreshold,
    DateTimeOffset? EffectiveFromUtc,
    DateTimeOffset? EffectiveToUtc,
    string AuditReason,
    int? UncoveredClaimReviewDays = null);

public sealed record SecurityDepositUserOverrideDto(
    Guid OverrideId,
    Guid OwnerAccountId,
    string OwnerDisplayName,
    string? OwnerRoleLabel,
    string CurrencyCode,
    string? EnforcementMode,
    decimal? RequiredAmount,
    decimal? ReserveRatePerSettlement,
    int? ReplenishGraceHours,
    int? CooldownReleaseHours,
    decimal? SlashMakerCheckerThreshold,
    string Reason,
    DateTimeOffset EffectiveFromUtc,
    DateTimeOffset? EffectiveToUtc,
    bool IsActive,
    Guid ApprovedByActorUserId,
    DateTimeOffset CreatedAtUtc,
    int ConcurrencyVersion);

public sealed record UpsertSecurityDepositOverrideRequest(
    Guid OwnerAccountId,
    string CurrencyCode,
    string? EnforcementMode,
    decimal? RequiredAmount,
    decimal? ReserveRatePerSettlement,
    int? ReplenishGraceHours,
    int? CooldownReleaseHours,
    decimal? SlashMakerCheckerThreshold,
    DateTimeOffset? EffectiveFromUtc,
    DateTimeOffset? EffectiveToUtc,
    string Reason);

public sealed record DeactivateSecurityDepositOverrideRequest(
    int ConcurrencyVersion,
    string Reason);

public sealed record SecurityDepositCaseDto(
    Guid CaseId,
    string CaseReference,
    Guid ViolatorOwnerAccountId,
    string ViolatorDisplayName,
    string? ViolatorRoleLabel,
    Guid? HarmedOwnerAccountId,
    string? HarmedDisplayName,
    Guid? LoadId,
    string? LoadCode,
    string CurrencyCode,
    string PolicySnapshotJson,
    decimal LockedAmount,
    decimal CompensationAmount,
    decimal PenaltyAmount,
    decimal ShortfallAmount,
    string CaseStatus,
    string? DecisionType,
    string Reason,
    string? DecisionReason,
    string? EvidenceRef,
    Guid? ProposedByActorUserId,
    DateTimeOffset? ProposedAtUtc,
    Guid? ResolvedByActorUserId,
    DateTimeOffset? ResolvedAtUtc,
    Guid CreatedByActorUserId,
    DateTimeOffset CreatedAtUtc,
    Guid? LedgerCommitId,
    DateTimeOffset? EdgeAlertSentAtUtc,
    DateTimeOffset? ReplenishDueAtUtc,
    bool IsSelfOwnedCase,
    bool CanCurrentActorApproveProposal,
    int ConcurrencyVersion,
    decimal PaidCompensationAmount = 0m,
    decimal UncoveredCompensationAmount = 0m,
    decimal PaidPenaltyAmount = 0m,
    decimal UncoveredPenaltyAmount = 0m,
    string? UncoveredClaimReviewStatus = null,
    DateTimeOffset? UncoveredClaimReviewDueAtUtc = null,
    string? UncoveredClaimReviewNotes = null);

public sealed record LockSecurityDepositCaseRequest(
    Guid ViolatorOwnerAccountId,
    Guid? HarmedOwnerAccountId,
    Guid? LoadId,
    string? LoadCode,
    string CurrencyCode,
    decimal Amount,
    string Reason,
    string? EvidenceRef,
    string? ViolatorRoleCode = null);

public sealed record AdjudicateSecurityDepositCaseRequest(
    int ConcurrencyVersion,
    string DecisionType,
    decimal CompensationAmount,
    decimal PenaltyAmount,
    Guid? HarmedOwnerAccountId,
    string DecisionReason,
    string? EvidenceRef);

public sealed record SecurityDepositCaseActionRequest(
    int ConcurrencyVersion,
    string Reason);

public sealed record ResolveUncoveredClaimReviewRequest(
    int ConcurrencyVersion,
    string ResolutionStatus,
    string Notes);

public sealed record SecurityDepositRoleReadinessItemDto(
    string ActorRoleCode,
    bool HasActivePolicy,
    string? EnforcementMode,
    bool IsSupportedInR1,
    string StatusCode);

public sealed record SecurityDepositReadinessStatusDto(
    string CurrencyCode,
    bool IsReady,
    IReadOnlyList<SecurityDepositRoleReadinessItemDto> Roles);

public sealed record SecurityDepositCaseListQuery(
    string? Status = null,
    string? CurrencyCode = null,
    Guid? ViolatorOwnerAccountId = null,
    int Page = 1,
    int PageSize = 50);

public sealed record MySecurityDepositSummaryDto(
    string CurrencyCode,
    decimal SecurityDepositBalance,
    decimal SecurityDepositLockedAmount,
    decimal SecurityDepositFreeBalance,
    decimal SecurityDepositShortfallAmount,
    decimal AvailableBalance,
    decimal HeldBalance,
    int OpenCasesCount,
    bool NeedsReplenishment,
    decimal ReplenishmentGapAmount,
    DateTimeOffset? ReplenishDueAtUtc,
    DateTimeOffset? EdgeAlertSentAtUtc,
    ResolvedSecurityDepositPolicyDto? EffectivePolicy,
    DateTimeOffset? ReplenishmentStartedAtUtc = null,
    string EligibilityStatus = "PolicyUnavailable",
    bool IsEligible = false,
    string BlockReasonCode = "PolicyUnavailable",
    int PendingUncoveredClaimsCount = 0,
    decimal PendingUncoveredClaimsTotal = 0m);

public sealed record SelfServiceSecurityDepositRequest(
    string CurrencyCode,
    decimal Amount,
    string? Reason = null,
    string? IdempotencyKey = null);
