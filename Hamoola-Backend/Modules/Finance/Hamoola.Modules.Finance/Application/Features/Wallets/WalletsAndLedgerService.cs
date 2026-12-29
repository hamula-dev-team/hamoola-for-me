using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Providers;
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

    public async Task<Result<(IReadOnlyList<WalletRecordDto> Items, PaginationMeta Meta)>> ListWalletsPagedAsync(
        WalletListQuery query,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<(IReadOnlyList<WalletRecordDto>, PaginationMeta)>.Failure(guard.Error!);

        var (page, pageSize) = PaginationMeta.Normalize(query.Page, query.PageSize);
        var dbQuery = db.Wallets.AsNoTracking();

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(query.CurrencyCode);
        if (normalizedCurrency is not null)
        {
            dbQuery = dbQuery.Where(w => w.CurrencyCode == normalizedCurrency);
        }

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            var statusTrim = query.Status.Trim();
            dbQuery = dbQuery.Where(w => w.WalletStatus == statusTrim);
        }

        var requiresAccountFilter = !string.IsNullOrWhiteSpace(query.RoleGroup)
            && !string.Equals(query.RoleGroup, "ALL", StringComparison.OrdinalIgnoreCase)
            || !string.IsNullOrWhiteSpace(query.Search);

        if (!requiresAccountFilter)
        {
            var totalCount = await dbQuery.CountAsync(ct);
            var pageWallets = await dbQuery
                .OrderByDescending(w => w.BalanceUpdatedAtUtc)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync(ct);

            var pageDtos = await MapWalletsAsync(pageWallets, actor.AccountId, ct);
            var meta = new PaginationMeta(page, pageSize, totalCount, page * pageSize < totalCount);
            return Result<(IReadOnlyList<WalletRecordDto>, PaginationMeta)>.Success((pageDtos, meta));
        }

        // Bounded scan when filtering by cross-module owner display name or role segment.
        var allCandidates = await dbQuery
            .OrderByDescending(w => w.BalanceUpdatedAtUtc)
            .Take(1000)
            .ToListAsync(ct);
        var mapped = await MapWalletsAsync(allCandidates, actor.AccountId, ct);

        IEnumerable<WalletRecordDto> filtered = mapped;
        if (!string.IsNullOrWhiteSpace(query.RoleGroup)
            && !string.Equals(query.RoleGroup, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            var targetGroup = query.RoleGroup.Trim().ToUpperInvariant();
            filtered = filtered.Where(w => NormalizeOwnerRoleGroup(w.OwnerRoleLabel) == targetGroup);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var needle = query.Search.Trim();
            filtered = filtered.Where(w =>
                w.OwnerDisplayName.Contains(needle, StringComparison.OrdinalIgnoreCase)
                || w.WalletId.ToString().Contains(needle, StringComparison.OrdinalIgnoreCase)
                || w.OwnerAccountId.ToString().Contains(needle, StringComparison.OrdinalIgnoreCase));
        }

        var matchedList = filtered.ToList();
        var pagedItems = matchedList.Skip((page - 1) * pageSize).Take(pageSize).ToList();
        var filteredMeta = new PaginationMeta(page, pageSize, matchedList.Count, page * pageSize < matchedList.Count);
        return Result<(IReadOnlyList<WalletRecordDto>, PaginationMeta)>.Success((pagedItems, filteredMeta));
    }

    public async Task<Result<IReadOnlyList<WalletCurrencySummaryDto>>> ListWalletSummariesAsync(CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<WalletCurrencySummaryDto>>.Failure(guard.Error!);

        // Translate conditional counts via SUM(CASE WHEN ...) so PostgreSQL executes one single GROUP BY query.
        var rows = await db.Wallets
            .AsNoTracking()
            .GroupBy(w => w.CurrencyCode)
            .Select(g => new
            {
                CurrencyCode = g.Key,
                TotalAvailable = g.Sum(x => x.AvailableBalance),
                TotalHeld = g.Sum(x => x.HeldBalance),
                ActiveCount = g.Sum(x => x.WalletStatus == "Active" ? 1 : 0),
                FrozenCount = g.Sum(x => x.WalletStatus == "Frozen" ? 1 : 0),
                ClosedCount = g.Sum(x => x.WalletStatus == "Closed" ? 1 : 0),
                TotalWallets = g.Count(),
                TotalSecurityDepositBalance = g.Sum(x => x.SecurityDepositBalance),
                TotalSecurityDepositLocked = g.Sum(x => x.SecurityDepositLockedAmount),
                TotalSecurityDepositShortfall = g.Sum(x => x.SecurityDepositShortfallAmount)
            })
            .OrderBy(x => x.CurrencyCode)
            .ToListAsync(ct);

        var summaries = rows
            .Select(r => new WalletCurrencySummaryDto(
                r.CurrencyCode,
                r.TotalAvailable,
                r.TotalHeld,
                r.ActiveCount,
                r.FrozenCount,
                r.ClosedCount,
                r.TotalWallets,
                r.TotalSecurityDepositBalance,
                r.TotalSecurityDepositLocked,
                r.TotalSecurityDepositShortfall))
            .ToList();

        return Result<IReadOnlyList<WalletCurrencySummaryDto>>.Success(summaries);
    }

    private static string? NormalizeOwnerRoleGroup(string? rawRole)
    {
        if (string.IsNullOrWhiteSpace(rawRole)) return null;
        return rawRole.Trim() switch
        {
            "SHIPPER_INDIVIDUAL" or "ShipperIndividual" => "SHIPPER_INDIVIDUAL",
            "SHIPPER_BUSINESS" or "ShipperBusiness" or "ShipperOwner" => "SHIPPER_BUSINESS",
            "TRANSPORT_PARTNER" or "PARTNER_DISPATCHER" or "PartnerDispatcher" or "TransportPartner" => "TRANSPORT_PARTNER",
            "INDEPENDENT_DRIVER" or "IndependentDriver" => "INDEPENDENT_DRIVER",
            _ => null,
        };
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
        decimal ledgerSecurityDeposit = 0m;
        foreach (var e in entries)
        {
            var signed = e.EntrySide == "Credit" ? e.Amount : -e.Amount;
            if (e.BalanceBucket == "Available") ledgerAvailable += signed;
            else if (e.BalanceBucket == "Held") ledgerHeld += signed;
            else if (e.BalanceBucket == "SecurityDeposit") ledgerSecurityDeposit += signed;
        }

        var availDelta = wallet.AvailableBalance - ledgerAvailable;
        var heldDelta = wallet.HeldBalance - ledgerHeld;
        var depositDelta = wallet.SecurityDepositBalance - ledgerSecurityDeposit;
        return Result<WalletReconciliationResultDto>.Success(new WalletReconciliationResultDto(
            WalletId: wallet.WalletId,
            IsBalanced: availDelta == 0m && heldDelta == 0m && depositDelta == 0m,
            ProjectedAvailable: wallet.AvailableBalance,
            LedgerAvailable: ledgerAvailable,
            ProjectedHeld: wallet.HeldBalance,
            LedgerHeld: ledgerHeld,
            AvailableDelta: availDelta,
            HeldDelta: heldDelta,
            CheckedAtUtc: timeProvider.GetUtcNow(),
            ProjectedSecurityDeposit: wallet.SecurityDepositBalance,
            LedgerSecurityDeposit: ledgerSecurityDeposit,
            SecurityDepositDelta: depositDelta));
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
        var guard = EnsureSuperAdmin();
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

        var platformAccountsByLedgerId = accountIds.Count == 0
            ? new Dictionary<Guid, PlatformFinancialAccount>()
            : await db.PlatformFinancialAccounts
                .AsNoTracking()
                .Where(p => accountIds.Contains(p.LinkedLedgerAccountId))
                .ToDictionaryAsync(p => p.LinkedLedgerAccountId, ct);

        var providerIds = platformAccountsByLedgerId.Values
            .Select(p => p.FinancialProviderId)
            .Distinct()
            .ToList();
        var providersById = providerIds.Count == 0
            ? new Dictionary<Guid, FinancialProvider>()
            : await db.FinancialProviders
                .AsNoTracking()
                .Where(p => providerIds.Contains(p.ProviderId))
                .ToDictionaryAsync(p => p.ProviderId, ct);

        var ownerSummaries = await accountDisplayReader.GetAccountSummariesAsync([guard.Value.AccountId], ct);
        ownerSummaries.TryGetValue(guard.Value.AccountId, out var mySummary);

        var dtos = entries.Select(e =>
        {
            var acc = accounts.GetValueOrDefault(e.LedgerAccountId);
            platformAccountsByLedgerId.TryGetValue(e.LedgerAccountId, out var plat);
            var prov = plat is not null ? providersById.GetValueOrDefault(plat.FinancialProviderId) : null;
            return MapEntryDto(
                e,
                acc,
                e.WalletId.HasValue ? mySummary?.DisplayName : null,
                e.WalletId.HasValue ? mySummary?.RoleLabel : null,
                plat,
                prov);
        }).ToList();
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
                HasOpenObligations: w.HeldBalance > 0m || w.SecurityDepositLockedAmount > 0m || w.SecurityDepositShortfallAmount > 0m,
                IsSelfOwnedWallet: currentActorAccountId.HasValue && w.OwnerAccountId == currentActorAccountId.Value,
                LastAppliedLedgerSequence: w.LastAppliedLedgerSequence,
                ConcurrencyVersion: w.ConcurrencyVersion,
                BalanceUpdatedAtUtc: w.BalanceUpdatedAtUtc,
                SecurityDepositBalance: w.SecurityDepositBalance,
                SecurityDepositLockedAmount: w.SecurityDepositLockedAmount,
                SecurityDepositShortfallAmount: w.SecurityDepositShortfallAmount);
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

        // Batched entry links to resolve affected wallets and linked platform treasury accounts even on list calls
        var commitEntryLinks = await db.LedgerEntries
            .AsNoTracking()
            .Where(e => commitIds.Contains(e.LedgerCommitId))
            .Select(e => new { e.LedgerCommitId, e.LedgerAccountId, e.WalletId })
            .ToListAsync(ct);

        var topUpOpIds = commits
            .Where(c => c.SourceOperationType is "WalletTopUpRequest" or "WalletTopUp")
            .Select(c => c.SourceOperationId)
            .Distinct()
            .ToList();
        var payoutOpIds = commits
            .Where(c => c.SourceOperationType == "PayoutRequest")
            .Select(c => c.SourceOperationId)
            .Distinct()
            .ToList();
        var escrowOpIds = commits
            .Where(c => c.SourceOperationType == "EscrowOperation")
            .Select(c => c.SourceOperationId)
            .Distinct()
            .ToList();

        var topUpsById = topUpOpIds.Count == 0
            ? []
            : await db.WalletTopUpRequests
                .AsNoTracking()
                .Where(t => topUpOpIds.Contains(t.TopupRequestId))
                .Select(t => new { t.TopupRequestId, t.OwnerAccountId, t.PlatformFinancialAccountId, t.FinancialProviderId })
                .ToDictionaryAsync(t => t.TopupRequestId, ct);

        var payoutsById = payoutOpIds.Count == 0
            ? []
            : await db.PayoutRequests
                .AsNoTracking()
                .Where(p => payoutOpIds.Contains(p.PayoutRequestId))
                .Select(p => new { p.PayoutRequestId, p.OwnerAccountId, p.PlatformFinancialAccountId, p.FinancialProviderId })
                .ToDictionaryAsync(p => p.PayoutRequestId, ct);

        var escrowsById = escrowOpIds.Count == 0
            ? []
            : await db.EscrowOperations
                .AsNoTracking()
                .Where(e => escrowOpIds.Contains(e.EscrowOperationId))
                .Select(e => new { e.EscrowOperationId, e.OwnerAccountId })
                .ToDictionaryAsync(e => e.EscrowOperationId, ct);

        var distinctWalletIds = commitEntryLinks
            .Where(e => e.WalletId.HasValue)
            .Select(e => e.WalletId!.Value)
            .Distinct()
            .ToList();
        var walletsById = distinctWalletIds.Count == 0
            ? new Dictionary<Guid, Wallet>()
            : await db.Wallets
                .AsNoTracking()
                .Where(w => distinctWalletIds.Contains(w.WalletId))
                .ToDictionaryAsync(w => w.WalletId, ct);

        var distinctLedgerAccountIds = commitEntryLinks
            .Select(e => e.LedgerAccountId)
            .Distinct()
            .ToList();
        var explicitPlatformIds = topUpsById.Values.Select(t => t.PlatformFinancialAccountId)
            .Concat(payoutsById.Values.Where(p => p.PlatformFinancialAccountId.HasValue).Select(p => p.PlatformFinancialAccountId!.Value))
            .Distinct()
            .ToList();

        var platformAccounts = (distinctLedgerAccountIds.Count == 0 && explicitPlatformIds.Count == 0)
            ? []
            : await db.PlatformFinancialAccounts
                .AsNoTracking()
                .Where(p => distinctLedgerAccountIds.Contains(p.LinkedLedgerAccountId) || explicitPlatformIds.Contains(p.PlatformAccountId))
                .ToListAsync(ct);

        var platformById = platformAccounts.ToDictionary(p => p.PlatformAccountId);
        var platformByLedgerId = platformAccounts
            .GroupBy(p => p.LinkedLedgerAccountId)
            .ToDictionary(g => g.Key, g => g.First());

        var distinctProviderIds = platformAccounts.Select(p => p.FinancialProviderId)
            .Concat(topUpsById.Values.Select(t => t.FinancialProviderId))
            .Concat(payoutsById.Values.Select(p => p.FinancialProviderId))
            .Distinct()
            .ToList();

        var providersById = distinctProviderIds.Count == 0
            ? new Dictionary<Guid, FinancialProvider>()
            : await db.FinancialProviders
                .AsNoTracking()
                .Where(p => distinctProviderIds.Contains(p.ProviderId))
                .ToDictionaryAsync(p => p.ProviderId, ct);

        var allAccountSummaryIds = commits.Select(c => c.CreatedByActorUserId)
            .Concat(walletsById.Values.Select(w => w.OwnerAccountId))
            .Concat(topUpsById.Values.Select(t => t.OwnerAccountId))
            .Concat(payoutsById.Values.Select(p => p.OwnerAccountId))
            .Concat(escrowsById.Values.Select(e => e.OwnerAccountId))
            .Distinct()
            .ToList();

        var accountSummaries = await accountDisplayReader.GetAccountSummariesAsync(allAccountSummaryIds, ct);

        Dictionary<Guid, LedgerAccount> accountsMap = [];
        if (includeEntries && distinctLedgerAccountIds.Count > 0)
        {
            accountsMap = await db.LedgerAccounts
                .AsNoTracking()
                .Where(a => distinctLedgerAccountIds.Contains(a.LedgerAccountId))
                .ToDictionaryAsync(a => a.LedgerAccountId, ct);
        }

        var linksByCommit = commitEntryLinks
            .GroupBy(l => l.LedgerCommitId)
            .ToDictionary(g => g.Key, g => g.ToList());

        return commits.Select(c =>
        {
            reversedByMap.TryGetValue(c.LedgerCommitId, out var reversedBy);
            string? reversesRef = null;
            if (c.ReversesLedgerCommitId.HasValue)
            {
                revSourceRefs.TryGetValue(c.ReversesLedgerCommitId.Value, out reversesRef);
            }
            accountSummaries.TryGetValue(c.CreatedByActorUserId, out var actorSummary);

            var opCode = ResolveFriendlyOperationCode(c.SourceOperationType, c.SourceOperationId, reversesRef);

            Guid? affectedOwnerId = null;
            PlatformFinancialAccount? linkedPlatformAccount = null;
            FinancialProvider? linkedProvider = null;

            if (topUpsById.TryGetValue(c.SourceOperationId, out var topUp))
            {
                affectedOwnerId = topUp.OwnerAccountId;
                platformById.TryGetValue(topUp.PlatformFinancialAccountId, out linkedPlatformAccount);
                providersById.TryGetValue(topUp.FinancialProviderId, out linkedProvider);
            }
            else if (payoutsById.TryGetValue(c.SourceOperationId, out var payout))
            {
                affectedOwnerId = payout.OwnerAccountId;
                if (payout.PlatformFinancialAccountId.HasValue)
                {
                    platformById.TryGetValue(payout.PlatformFinancialAccountId.Value, out linkedPlatformAccount);
                }
                providersById.TryGetValue(payout.FinancialProviderId, out linkedProvider);
            }
            else if (escrowsById.TryGetValue(c.SourceOperationId, out var escrow))
            {
                affectedOwnerId = escrow.OwnerAccountId;
            }

            if (linksByCommit.TryGetValue(c.LedgerCommitId, out var commitLinks))
            {
                if (!affectedOwnerId.HasValue)
                {
                    var firstWalletId = commitLinks.FirstOrDefault(l => l.WalletId.HasValue)?.WalletId;
                    if (firstWalletId.HasValue && walletsById.TryGetValue(firstWalletId.Value, out var w))
                    {
                        affectedOwnerId = w.OwnerAccountId;
                    }
                }

                if (linkedPlatformAccount is null)
                {
                    foreach (var link in commitLinks)
                    {
                        if (platformByLedgerId.TryGetValue(link.LedgerAccountId, out var foundPlat))
                        {
                            linkedPlatformAccount = foundPlat;
                            break;
                        }
                    }
                }
            }

            if (linkedProvider is null && linkedPlatformAccount is not null)
            {
                providersById.TryGetValue(linkedPlatformAccount.FinancialProviderId, out linkedProvider);
            }

            AccountDisplaySummary? ownerSummary = null;
            if (affectedOwnerId.HasValue)
            {
                accountSummaries.TryGetValue(affectedOwnerId.Value, out ownerSummary);
            }

            var entryDtos = includeEntries
                ? c.Entries
                    .OrderBy(e => e.LineNumber)
                    .Select(e =>
                    {
                        var acc = accountsMap.GetValueOrDefault(e.LedgerAccountId);
                        AccountDisplaySummary? lineOwner = null;
                        if (e.WalletId.HasValue && walletsById.TryGetValue(e.WalletId.Value, out var lineWallet))
                        {
                            accountSummaries.TryGetValue(lineWallet.OwnerAccountId, out lineOwner);
                        }

                        platformByLedgerId.TryGetValue(e.LedgerAccountId, out var linePlat);
                        var lineProv = linePlat is not null
                            ? providersById.GetValueOrDefault(linePlat.FinancialProviderId)
                            : null;

                        return MapEntryDto(
                            e,
                            acc,
                            lineOwner?.DisplayName,
                            lineOwner?.RoleLabel,
                            linePlat,
                            lineProv);
                    })
                    .ToList()
                : null;

            return new LedgerCommitDto(
                LedgerCommitId: c.LedgerCommitId,
                CommitReference: c.CommitReference,
                SourceOperationType: c.SourceOperationType,
                SourceOperationId: c.SourceOperationId,
                SourceOperationCode: opCode,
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
                Entries: entryDtos,
                AffectedOwnerAccountId: affectedOwnerId,
                AffectedOwnerDisplayName: ownerSummary?.DisplayName ?? (affectedOwnerId.HasValue ? affectedOwnerId.Value.ToString("N")[..8] : null),
                AffectedOwnerRoleLabel: ownerSummary?.RoleLabel,
                ProviderCode: linkedProvider?.ProviderCode,
                ProviderCategory: linkedProvider?.ProviderCategory,
                ProviderNameAr: linkedProvider?.NameAr,
                ProviderNameEn: linkedProvider?.NameEn,
                ProviderLogoUrl: linkedProvider?.LogoUrl,
                TreasuryAccountDisplayAr: linkedPlatformAccount?.AccountDisplayNameAr,
                TreasuryAccountDisplayEn: linkedPlatformAccount?.AccountDisplayNameEn);
        }).ToList();
    }

    private static string ResolveFriendlyOperationCode(
        string sourceOperationType,
        Guid sourceOperationId,
        string? reversesCommitReference)
    {
        var shortHex = sourceOperationId.ToString("N")[^6..].ToUpperInvariant();
        return sourceOperationType switch
        {
            "WalletTopUpRequest" or "WalletTopUp" => $"TOP-{shortHex}",
            "PayoutRequest" => $"PAY-{shortHex}",
            "EscrowOperation" => $"ESC-{shortHex}",
            "WalletAdjustment" => $"ADJ-{shortHex}",
            "TreasuryInternalTransfer" => $"TRN-{shortHex}",
            "TreasuryCapitalFunding" => $"FND-{shortHex}",
            "SecurityDepositCase" => $"SDC-{shortHex}",
            "SecurityDepositSelfDeposit" => $"DEP-{shortHex}",
            "SecurityDepositSelfRefund" => $"RFD-{shortHex}",
            "DevOpeningBalance" => $"OPN-{shortHex}",
            "LedgerReversal" => !string.IsNullOrWhiteSpace(reversesCommitReference)
                ? reversesCommitReference
                : $"REV-{shortHex}",
            _ => $"OP-{shortHex}",
        };
    }

    private static string ResolveAccountDisplayKey(
        LedgerEntry entry,
        LedgerAccount? account,
        PlatformFinancialAccount? treasuryAccount)
    {
        if (entry.WalletId.HasValue || string.Equals(account?.AccountType, "Wallet", StringComparison.OrdinalIgnoreCase))
        {
            return entry.BalanceBucket switch
            {
                "Held" => "WalletHeld",
                "SecurityDeposit" => "WalletSecurityDeposit",
                _ => "WalletAvailable",
            };
        }

        if (treasuryAccount is not null || (account?.AccountCode?.StartsWith("SYS:PLAT:", StringComparison.OrdinalIgnoreCase) == true))
        {
            return "PlatformTreasury";
        }

        if (account?.AccountCode?.StartsWith("SYS:REV:PENALTIES", StringComparison.OrdinalIgnoreCase) == true)
        {
            return "PlatformPenaltyRevenue";
        }

        return account?.AccountCode?.ToUpperInvariant() switch
        {
            DoubleEntryLedgerService.TopUpClearingCode => "TopUpClearing",
            DoubleEntryLedgerService.PayoutClearingCode => "PayoutClearing",
            DoubleEntryLedgerService.PlatformFeeRevenueCode => "PlatformFeeRevenue",
            DoubleEntryLedgerService.AdjustmentOffsetCode => "AdjustmentOffset",
            DoubleEntryLedgerService.PlatformTreasuryEquityCode => "PlatformTreasuryEquity",
            DoubleEntryLedgerService.TreasuryTransferFeeExpenseCode => "TreasuryTransferFeeExpense",
            _ => "SystemOther",
        };
    }

    private static LedgerEntryDto MapEntryDto(
        LedgerEntry entry,
        LedgerAccount? account,
        string? ownerDisplayName = null,
        string? ownerRoleLabel = null,
        PlatformFinancialAccount? treasuryAccount = null,
        FinancialProvider? provider = null) => new(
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
        EntryMemo: entry.EntryMemo,
        AccountDisplayKey: ResolveAccountDisplayKey(entry, account, treasuryAccount),
        OwnerDisplayName: ownerDisplayName,
        OwnerRoleLabel: ownerRoleLabel,
        TreasuryAccountDisplayAr: treasuryAccount?.AccountDisplayNameAr,
        TreasuryAccountDisplayEn: treasuryAccount?.AccountDisplayNameEn,
        ProviderCode: provider?.ProviderCode,
        ProviderCategory: provider?.ProviderCategory,
        ProviderNameAr: provider?.NameAr,
        ProviderNameEn: provider?.NameEn,
        ProviderLogoUrl: provider?.LogoUrl);
}
