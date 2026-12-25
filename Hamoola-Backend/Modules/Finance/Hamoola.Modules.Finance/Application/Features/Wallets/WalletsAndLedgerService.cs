using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.Wallets;

/// <summary>
/// Application service providing role-scoped wallet governance, ledger inspection,
/// reconciliation, reversal, and customer self-service wallet queries.
/// </summary>
internal sealed class WalletsAndLedgerService(
    IFinanceDbContext db,
    ICurrentActorContext actor,
    IAccountDisplayReader accountDisplayReader,
    DoubleEntryLedgerService ledgerService,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<WalletRecordDto>>> ListWalletsAsync(CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<WalletRecordDto>>.Failure(guard.Error!);

        var wallets = await db.Wallets
            .AsNoTracking()
            .OrderByDescending(w => w.BalanceUpdatedAtUtc)
            .Take(200)
            .ToListAsync(ct);

        var dtos = await MapWalletsAsync(wallets, actor.AccountId, ct);
        return Result<IReadOnlyList<WalletRecordDto>>.Success(dtos);
    }

    public async Task<Result<WalletReconciliationResultDto>> ReconcileWalletAsync(
        Guid walletId,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<WalletReconciliationResultDto>.Failure(guard.Error!);

        var wallet = await db.Wallets
            .AsNoTracking()
            .FirstOrDefaultAsync(w => w.WalletId == walletId, ct);
        if (wallet is null)
        {
            return Result<WalletReconciliationResultDto>.Failure(
                new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        var entries = await db.LedgerEntries
            .AsNoTracking()
            .Where(e => e.WalletId == walletId)
            .Select(e => new { e.BalanceBucket, e.EntrySide, e.Amount })
            .ToListAsync(ct);

        decimal ledgerAvailable = 0m;
        decimal ledgerHeld = 0m;
        foreach (var e in entries)
        {
            var signed = e.EntrySide == "Credit" ? e.Amount : -e.Amount;
            if (e.BalanceBucket == "Available") ledgerAvailable += signed;
            else if (e.BalanceBucket == "Held") ledgerHeld += signed;
        }

        var availDelta = wallet.AvailableBalance - ledgerAvailable;
        var heldDelta = wallet.HeldBalance - ledgerHeld;
        return Result<WalletReconciliationResultDto>.Success(new WalletReconciliationResultDto(
            WalletId: wallet.WalletId,
            IsBalanced: availDelta == 0m && heldDelta == 0m,
            ProjectedAvailable: wallet.AvailableBalance,
            LedgerAvailable: ledgerAvailable,
            ProjectedHeld: wallet.HeldBalance,
            LedgerHeld: ledgerHeld,
            AvailableDelta: availDelta,
            HeldDelta: heldDelta,
            CheckedAtUtc: timeProvider.GetUtcNow()));
    }

    public async Task<Result<WalletRecordDto>> FreezeWalletAsync(
        Guid walletId,
        WalletModerationRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<WalletRecordDto>.Failure(guard.Error!);

        var wallet = await db.Wallets.FirstOrDefaultAsync(w => w.WalletId == walletId, ct);
        if (wallet is null)
        {
            return Result<WalletRecordDto>.Failure(new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        if (actor.AccountId.HasValue && wallet.OwnerAccountId == actor.AccountId.Value)
        {
            return Result<WalletRecordDto>.Failure(
                new DomainError("Finance.Access.SelfOwnedWalletActionForbidden", ErrorKind.Forbidden));
        }

        var res = wallet.Freeze(request.ConcurrencyVersion, guard.Value, request.Reason, timeProvider.GetUtcNow());
        if (!res.IsSuccess) return Result<WalletRecordDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        var mapped = await MapWalletsAsync([wallet], actor.AccountId, ct);
        return Result<WalletRecordDto>.Success(mapped[0]);
    }

    public async Task<Result<WalletRecordDto>> UnfreezeWalletAsync(
        Guid walletId,
        WalletModerationRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<WalletRecordDto>.Failure(guard.Error!);

        var wallet = await db.Wallets.FirstOrDefaultAsync(w => w.WalletId == walletId, ct);
        if (wallet is null)
        {
            return Result<WalletRecordDto>.Failure(new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        if (actor.AccountId.HasValue && wallet.OwnerAccountId == actor.AccountId.Value)
        {
            return Result<WalletRecordDto>.Failure(
                new DomainError("Finance.Access.SelfOwnedWalletActionForbidden", ErrorKind.Forbidden));
        }

        var res = wallet.Unfreeze(request.ConcurrencyVersion, request.Reason, timeProvider.GetUtcNow());
        if (!res.IsSuccess) return Result<WalletRecordDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        var mapped = await MapWalletsAsync([wallet], actor.AccountId, ct);
        return Result<WalletRecordDto>.Success(mapped[0]);
    }

    public async Task<Result<WalletRecordDto>> CloseWalletAsync(
        Guid walletId,
        WalletModerationRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureSuperAdmin();
        if (!guard.IsSuccess) return Result<WalletRecordDto>.Failure(guard.Error!);

        var wallet = await db.Wallets.FirstOrDefaultAsync(w => w.WalletId == walletId, ct);
        if (wallet is null)
        {
            return Result<WalletRecordDto>.Failure(new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        if (actor.AccountId.HasValue && wallet.OwnerAccountId == actor.AccountId.Value)
        {
            return Result<WalletRecordDto>.Failure(
                new DomainError("Finance.Access.SelfOwnedWalletActionForbidden", ErrorKind.Forbidden));
        }

        var res = wallet.Close(request.ConcurrencyVersion, guard.Value, request.Reason, timeProvider.GetUtcNow());
        if (!res.IsSuccess) return Result<WalletRecordDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        var mapped = await MapWalletsAsync([wallet], actor.AccountId, ct);
        return Result<WalletRecordDto>.Success(mapped[0]);
    }

    public async Task<Result<WalletRecordDto>> PostWalletAdjustmentAsync(
        Guid walletId,
        WalletAdjustmentRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureSuperAdmin();
        if (!guard.IsSuccess) return Result<WalletRecordDto>.Failure(guard.Error!);

        if (request.Amount <= 0m)
        {
            return Result<WalletRecordDto>.Failure(
                new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            return Result<WalletRecordDto>.Failure(
                new DomainError("Finance.Wallets.ReasonRequired", ErrorKind.Validation));
        }

        var isCredit = string.Equals(request.Direction, "Credit", StringComparison.OrdinalIgnoreCase);
        var isDebit = string.Equals(request.Direction, "Debit", StringComparison.OrdinalIgnoreCase);
        if (!isCredit && !isDebit)
        {
            return Result<WalletRecordDto>.Failure(
                new DomainError("Finance.Wallets.InvalidDirection", ErrorKind.Validation));
        }

        var wallet = await db.Wallets.FirstOrDefaultAsync(w => w.WalletId == walletId, ct);
        if (wallet is null)
        {
            return Result<WalletRecordDto>.Failure(new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        if (actor.AccountId.HasValue && wallet.OwnerAccountId == actor.AccountId.Value)
        {
            return Result<WalletRecordDto>.Failure(
                new DomainError("Finance.Access.SelfOwnedWalletActionForbidden", ErrorKind.Forbidden));
        }

        if (wallet.ConcurrencyVersion != request.ConcurrencyVersion)
        {
            return Result<WalletRecordDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            wallet.OwnerAccountId,
            wallet.CurrencyCode,
            guard.Value,
            ct);
        if (!ensured.IsSuccess) return Result<WalletRecordDto>.Failure(ensured.Error!);

        var offsetRes = await ledgerService.EnsureSystemLedgerAccountAsync(
            DoubleEntryLedgerService.AdjustmentOffsetCode,
            "Platform Adjustment Offset",
            wallet.CurrencyCode,
            "Debit",
            guard.Value,
            ct);
        if (!offsetRes.IsSuccess) return Result<WalletRecordDto>.Failure(offsetRes.Error!);

        var walletAccountId = ensured.Value.LedgerAccount.LedgerAccountId;
        var offsetAccountId = offsetRes.Value!.LedgerAccountId;
        var walletSide = isCredit ? "Credit" : "Debit";
        var offsetSide = isCredit ? "Debit" : "Credit";
        var operationId = Guid.CreateVersion7();

        var commitRes = await ledgerService.PostBalancedCommitAsync(
            new PostLedgerCommitCommand(
                IdempotencyScope: "WalletAdjustment",
                IdempotencyKey: $"adj:{operationId:N}",
                SourceOperationType: "WalletAdjustment",
                SourceOperationId: operationId,
                CommitType: "Adjustment",
                CurrencyCode: wallet.CurrencyCode,
                CreatedByActorUserId: guard.Value,
                Notes: request.Reason.Trim(),
                Lines:
                [
                    new PostLedgerLineCommand(walletAccountId, "Available", walletSide, request.Amount, request.Reason.Trim()),
                    new PostLedgerLineCommand(offsetAccountId, "NotApplicable", offsetSide, request.Amount, request.Reason.Trim()),
                ]),
            ct);

        if (!commitRes.IsSuccess) return Result<WalletRecordDto>.Failure(commitRes.Error!);

        var refreshed = await db.Wallets.AsNoTracking().FirstAsync(w => w.WalletId == walletId, ct);
        var mapped = await MapWalletsAsync([refreshed], actor.AccountId, ct);
        return Result<WalletRecordDto>.Success(mapped[0]);
    }

    public async Task<Result<IReadOnlyList<LedgerCommitDto>>> ListLedgerCommitsAsync(CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<LedgerCommitDto>>.Failure(guard.Error!);

        var commits = await db.LedgerCommits
            .AsNoTracking()
            .OrderByDescending(c => c.PostedSequence)
            .Take(200)
            .ToListAsync(ct);

        var dtos = await MapCommitsAsync(commits, includeEntries: false, guard.Value, ct);
        return Result<IReadOnlyList<LedgerCommitDto>>.Success(dtos);
    }

    public async Task<Result<LedgerCommitDto>> GetLedgerCommitDetailsAsync(
        Guid ledgerCommitId,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<LedgerCommitDto>.Failure(guard.Error!);

        var commit = await db.LedgerCommits
            .AsNoTracking()
            .Include(c => c.Entries)
            .FirstOrDefaultAsync(c => c.LedgerCommitId == ledgerCommitId, ct);

        if (commit is null)
        {
            return Result<LedgerCommitDto>.Failure(
                new DomainError("Finance.Ledger.NotFound", ErrorKind.NotFound));
        }

        var dtos = await MapCommitsAsync([commit], includeEntries: true, guard.Value, ct);
        return Result<LedgerCommitDto>.Success(dtos[0]);
    }

    public async Task<Result<LedgerCommitDto>> ReverseLedgerCommitAsync(
        Guid ledgerCommitId,
        ReverseLedgerCommitRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<LedgerCommitDto>.Failure(guard.Error!);

        var reversalRes = await ledgerService.ReverseCommitAsync(ledgerCommitId, request.Reason, guard.Value, ct);
        if (!reversalRes.IsSuccess) return Result<LedgerCommitDto>.Failure(reversalRes.Error!);

        var dtos = await MapCommitsAsync([reversalRes.Value!], includeEntries: true, guard.Value, ct);
        return Result<LedgerCommitDto>.Success(dtos[0]);
    }

    public async Task<Result<IReadOnlyList<WalletRecordDto>>> ListMyWalletsAsync(CancellationToken ct = default)
    {
        var guard = EnsureCustomerWalletAccess();
        if (!guard.IsSuccess) return Result<IReadOnlyList<WalletRecordDto>>.Failure(guard.Error!);

        var accountId = guard.Value.AccountId;
        var wallets = await db.Wallets
            .AsNoTracking()
            .Where(w => w.OwnerAccountId == accountId)
            .OrderBy(w => w.CurrencyCode)
            .ToListAsync(ct);

        var dtos = await MapWalletsAsync(wallets, currentActorAccountId: null, ct);
        return Result<IReadOnlyList<WalletRecordDto>>.Success(dtos);
    }

    public async Task<Result<IReadOnlyList<LedgerEntryDto>>> ListMyWalletLedgerAsync(
        string currencyCode,
        CancellationToken ct = default)
    {
        var guard = EnsureCustomerWalletAccess();
        if (!guard.IsSuccess) return Result<IReadOnlyList<LedgerEntryDto>>.Failure(guard.Error!);

        var normalized = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalized is null)
        {
            return Result<IReadOnlyList<LedgerEntryDto>>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var walletId = await db.Wallets
            .AsNoTracking()
            .Where(w => w.OwnerAccountId == guard.Value.AccountId && w.CurrencyCode == normalized)
            .Select(w => (Guid?)w.WalletId)
            .FirstOrDefaultAsync(ct);

        if (!walletId.HasValue)
        {
            return Result<IReadOnlyList<LedgerEntryDto>>.Success([]);
        }

        var entries = await db.LedgerEntries
            .AsNoTracking()
            .Where(e => e.WalletId == walletId.Value)
            .OrderByDescending(e => e.LedgerSequence)
            .ThenBy(e => e.LineNumber)
            .Take(200)
            .ToListAsync(ct);

        var accountIds = entries.Select(e => e.LedgerAccountId).Distinct().ToList();
        var accounts = await db.LedgerAccounts
            .AsNoTracking()
            .Where(a => accountIds.Contains(a.LedgerAccountId))
            .ToDictionaryAsync(a => a.LedgerAccountId, ct);

        var dtos = entries.Select(e => MapEntryDto(e, accounts.GetValueOrDefault(e.LedgerAccountId))).ToList();
        return Result<IReadOnlyList<LedgerEntryDto>>.Success(dtos);
    }

    private Result<Guid> EnsureFinanceAdmin()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<Guid>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (!actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
        {
            return Result<Guid>.Failure(new DomainError("Finance.Access.FinanceAdminRequired", ErrorKind.Forbidden));
        }

        return Result<Guid>.Success(actor.ActorUserId.Value);
    }

    private Result<Guid> EnsureSuperAdmin()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<Guid>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (!actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin))
        {
            return Result<Guid>.Failure(new DomainError("Finance.Access.SuperAdminRequired", ErrorKind.Forbidden));
        }

        return Result<Guid>.Success(actor.ActorUserId.Value);
    }

    private Result<(Guid ActorUserId, Guid AccountId)> EnsureCustomerWalletAccess()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<(Guid, Guid)>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
        {
            return Result<(Guid, Guid)>.Failure(new DomainError("Finance.Access.FleetDriverForbidden", ErrorKind.Forbidden));
        }

        var accountId = actor.AccountId ?? actor.ActorUserId.Value;
        return Result<(Guid, Guid)>.Success((actor.ActorUserId.Value, accountId));
    }

    private async Task<IReadOnlyList<WalletRecordDto>> MapWalletsAsync(
        IReadOnlyList<Wallet> wallets,
        Guid? currentActorAccountId,
        CancellationToken ct)
    {
        if (wallets.Count == 0) return [];
        var ownerIds = wallets.Select(w => w.OwnerAccountId).Distinct().ToList();
        var summaries = await accountDisplayReader.GetAccountSummariesAsync(ownerIds, ct);

        return wallets.Select(w =>
        {
            summaries.TryGetValue(w.OwnerAccountId, out var summary);
            return new WalletRecordDto(
                WalletId: w.WalletId,
                OwnerAccountId: w.OwnerAccountId,
                OwnerDisplayName: summary?.DisplayName ?? w.OwnerAccountId.ToString("N")[..8],
                OwnerRoleLabel: summary?.RoleLabel,
                CurrencyCode: w.CurrencyCode,
                AvailableBalance: w.AvailableBalance,
                HeldBalance: w.HeldBalance,
                WalletStatus: w.WalletStatus,
                FrozenAtUtc: w.FrozenAtUtc,
                FreezeReason: w.FreezeReason,
                ClosedAtUtc: w.ClosedAtUtc,
                CloseReason: w.CloseReason,
                HasOpenObligations: w.HeldBalance > 0m,
                IsSelfOwnedWallet: currentActorAccountId.HasValue && w.OwnerAccountId == currentActorAccountId.Value,
                LastAppliedLedgerSequence: w.LastAppliedLedgerSequence,
                ConcurrencyVersion: w.ConcurrencyVersion,
                BalanceUpdatedAtUtc: w.BalanceUpdatedAtUtc);
        }).ToList();
    }

    private async Task<IReadOnlyList<LedgerCommitDto>> MapCommitsAsync(
        IReadOnlyList<LedgerCommit> commits,
        bool includeEntries,
        Guid currentActorUserId,
        CancellationToken ct)
    {
        if (commits.Count == 0) return [];

        var commitIds = commits.Select(c => c.LedgerCommitId).ToList();
        var revSourceIds = commits
            .Where(c => c.ReversesLedgerCommitId.HasValue)
            .Select(c => c.ReversesLedgerCommitId!.Value)
            .Distinct()
            .ToList();

        var reversedByMap = await db.LedgerCommits
            .AsNoTracking()
            .Where(c => c.ReversesLedgerCommitId.HasValue && commitIds.Contains(c.ReversesLedgerCommitId.Value))
            .Select(c => new { OriginalId = c.ReversesLedgerCommitId!.Value, c.LedgerCommitId, c.CommitReference })
            .ToDictionaryAsync(x => x.OriginalId, ct);

        var revSourceRefs = revSourceIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.LedgerCommits
                .AsNoTracking()
                .Where(c => revSourceIds.Contains(c.LedgerCommitId))
                .ToDictionaryAsync(c => c.LedgerCommitId, c => c.CommitReference, ct);

        var actorIds = commits.Select(c => c.CreatedByActorUserId).Distinct().ToList();
        var actorSummaries = await accountDisplayReader.GetAccountSummariesAsync(actorIds, ct);

        Dictionary<Guid, LedgerAccount> accountsMap = [];
        if (includeEntries)
        {
            var accountIds = commits.SelectMany(c => c.Entries).Select(e => e.LedgerAccountId).Distinct().ToList();
            if (accountIds.Count > 0)
            {
                accountsMap = await db.LedgerAccounts
                    .AsNoTracking()
                    .Where(a => accountIds.Contains(a.LedgerAccountId))
                    .ToDictionaryAsync(a => a.LedgerAccountId, ct);
            }
        }

        return commits.Select(c =>
        {
            reversedByMap.TryGetValue(c.LedgerCommitId, out var reversedBy);
            string? reversesRef = null;
            if (c.ReversesLedgerCommitId.HasValue)
            {
                revSourceRefs.TryGetValue(c.ReversesLedgerCommitId.Value, out reversesRef);
            }
            actorSummaries.TryGetValue(c.CreatedByActorUserId, out var actorSummary);

            var entryDtos = includeEntries
                ? c.Entries
                    .OrderBy(e => e.LineNumber)
                    .Select(e => MapEntryDto(e, accountsMap.GetValueOrDefault(e.LedgerAccountId)))
                    .ToList()
                : null;

            return new LedgerCommitDto(
                LedgerCommitId: c.LedgerCommitId,
                CommitReference: c.CommitReference,
                SourceOperationType: c.SourceOperationType,
                SourceOperationId: c.SourceOperationId,
                SourceOperationCode: null,
                CommitType: c.CommitType,
                CurrencyCode: c.CurrencyCode,
                TotalDebitAmount: c.TotalDebitAmount,
                TotalCreditAmount: c.TotalCreditAmount,
                PostedSequence: c.PostedSequence,
                ReversesLedgerCommitId: c.ReversesLedgerCommitId,
                ReversesCommitReference: reversesRef,
                ReversedByLedgerCommitId: reversedBy?.LedgerCommitId,
                ReversedByCommitReference: reversedBy?.CommitReference,
                IsReversalDisabled: reversedBy is not null || c.ReversesLedgerCommitId.HasValue,
                IsSelfOwnedCommit: c.CreatedByActorUserId == currentActorUserId,
                CreatedByActorUserId: c.CreatedByActorUserId,
                CreatedByActorName: actorSummary?.DisplayName,
                PostedAtUtc: c.PostedAtUtc,
                Notes: c.Notes,
                Entries: entryDtos);
        }).ToList();
    }

    private static LedgerEntryDto MapEntryDto(LedgerEntry entry, LedgerAccount? account) => new(
        LedgerEntryId: entry.LedgerEntryId,
        LineNumber: entry.LineNumber,
        LedgerAccountId: entry.LedgerAccountId,
        AccountCode: account?.AccountCode ?? entry.LedgerAccountId.ToString("N")[..8],
        AccountName: account?.AccountName ?? "—",
        AccountType: account?.AccountType ?? (entry.WalletId.HasValue ? "Wallet" : "System"),
        WalletId: entry.WalletId,
        BalanceBucket: entry.BalanceBucket,
        EntrySide: entry.EntrySide,
        Amount: entry.Amount,
        CurrencyCode: entry.CurrencyCode,
        LedgerSequence: entry.LedgerSequence,
        EntryMemo: entry.EntryMemo);
}
