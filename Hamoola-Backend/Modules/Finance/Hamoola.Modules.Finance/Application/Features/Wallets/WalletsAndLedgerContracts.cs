namespace Hamoola.Modules.Finance.Application.Features.Wallets;

/// <summary>AdminWeb wallet moderation request requiring optimistic concurrency version and reason.</summary>
public sealed record WalletModerationRequest(
    int ConcurrencyVersion,
    string Reason);

/// <summary>AdminWeb manual wallet adjustment request posted as a balanced double-entry <c>Adjustment</c> commit.</summary>
public sealed record WalletAdjustmentRequest(
    int ConcurrencyVersion,
    string Direction,
    decimal Amount,
    string Reason);

/// <summary>AdminWeb request to reverse a posted ledger commit.</summary>
public sealed record ReverseLedgerCommitRequest(
    string Reason);

/// <summary>Filter and pagination parameters for AdminWeb user wallets management.</summary>
public sealed record WalletListQuery(
    string? RoleGroup = null,
    string? CurrencyCode = null,
    string? Status = null,
    string? Search = null,
    int Page = 1,
    int PageSize = 50);

/// <summary>Server-aggregated wallet totals across all records grouped by currency.</summary>
public sealed record WalletCurrencySummaryDto(
    string CurrencyCode,
    decimal TotalAvailable,
    decimal TotalHeld,
    int ActiveCount,
    int FrozenCount,
    int ClosedCount,
    int TotalCount,
    decimal TotalSecurityDeposit = 0m,
    decimal TotalSecurityDepositLocked = 0m,
    decimal TotalSecurityDepositShortfall = 0m);

/// <summary>Operational wallet DTO aligned with <c>AdminWeb/src/features/finance-ledger-sagas</c>.</summary>
public sealed record WalletRecordDto(
    Guid WalletId,
    Guid OwnerAccountId,
    string OwnerDisplayName,
    string? OwnerRoleLabel,
    string CurrencyCode,
    decimal AvailableBalance,
    decimal HeldBalance,
    string WalletStatus,
    DateTimeOffset? FrozenAtUtc,
    string? FreezeReason,
    DateTimeOffset? ClosedAtUtc,
    string? CloseReason,
    bool HasOpenObligations,
    bool IsSelfOwnedWallet,
    long LastAppliedLedgerSequence,
    int ConcurrencyVersion,
    DateTimeOffset BalanceUpdatedAtUtc,
    decimal SecurityDepositBalance = 0m,
    decimal SecurityDepositLockedAmount = 0m,
    decimal SecurityDepositShortfallAmount = 0m);

/// <summary>Result comparing cached wallet balances against authoritative ledger sums.</summary>
public sealed record WalletReconciliationResultDto(
    Guid WalletId,
    bool IsBalanced,
    decimal ProjectedAvailable,
    decimal LedgerAvailable,
    decimal ProjectedHeld,
    decimal LedgerHeld,
    decimal AvailableDelta,
    decimal HeldDelta,
    DateTimeOffset CheckedAtUtc,
    decimal ProjectedSecurityDeposit = 0m,
    decimal LedgerSecurityDeposit = 0m,
    decimal SecurityDepositDelta = 0m);

/// <summary>Append-only ledger entry DTO aligned with <c>AdminWeb/src/features/finance-ledger-sagas</c>.</summary>
public sealed record LedgerEntryDto(
    Guid LedgerEntryId,
    int LineNumber,
    Guid LedgerAccountId,
    string AccountCode,
    string AccountName,
    string AccountType,
    Guid? WalletId,
    string BalanceBucket,
    string EntrySide,
    decimal Amount,
    string CurrencyCode,
    long LedgerSequence,
    string? EntryMemo,
    string? AccountDisplayKey = null,
    string? OwnerDisplayName = null,
    string? OwnerRoleLabel = null,
    string? TreasuryAccountDisplayAr = null,
    string? TreasuryAccountDisplayEn = null,
    string? ProviderCode = null,
    string? ProviderCategory = null,
    string? ProviderNameAr = null,
    string? ProviderNameEn = null,
    string? ProviderLogoUrl = null);

/// <summary>Immutable double-entry ledger commit DTO aligned with <c>AdminWeb/src/features/finance-ledger-sagas</c>.</summary>
public sealed record LedgerCommitDto(
    Guid LedgerCommitId,
    string CommitReference,
    string SourceOperationType,
    Guid SourceOperationId,
    string? SourceOperationCode,
    string CommitType,
    string CurrencyCode,
    decimal TotalDebitAmount,
    decimal TotalCreditAmount,
    long PostedSequence,
    Guid? ReversesLedgerCommitId,
    string? ReversesCommitReference,
    Guid? ReversedByLedgerCommitId,
    string? ReversedByCommitReference,
    bool IsReversalDisabled,
    bool IsSelfOwnedCommit,
    Guid CreatedByActorUserId,
    string? CreatedByActorName,
    DateTimeOffset PostedAtUtc,
    string? Notes,
    IReadOnlyList<LedgerEntryDto>? Entries,
    Guid? AffectedOwnerAccountId = null,
    string? AffectedOwnerDisplayName = null,
    string? AffectedOwnerRoleLabel = null,
    string? ProviderCode = null,
    string? ProviderCategory = null,
    string? ProviderNameAr = null,
    string? ProviderNameEn = null,
    string? ProviderLogoUrl = null,
    string? TreasuryAccountDisplayAr = null,
    string? TreasuryAccountDisplayEn = null);
