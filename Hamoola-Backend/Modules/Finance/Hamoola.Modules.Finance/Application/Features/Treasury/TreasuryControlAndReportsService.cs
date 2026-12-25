using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Application.Features.Transfers;
using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Providers;
using Hamoola.Modules.Finance.Domain.Treasury;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.Treasury;

/// <summary>
/// Provides real-time treasury solvency monitoring, per-account running-balance statements,
/// inter-account liquidity transfers, SuperAdmin capital funding, bank statement reconciliation,
/// and executive cashflow/revenue analytics.
/// </summary>
internal sealed class TreasuryControlAndReportsService(
    IFinanceDbContext db,
    ICurrentActorContext actor,
    IAccountDisplayReader accountDisplayReader,
    DoubleEntryLedgerService ledgerService,
    IFinanceTransactionRunner transactionRunner,
    TimeProvider timeProvider,
    TransferReceiptStorageService? receiptStorage = null)
{
    public async Task<Result<TreasuryCurrencyOverviewDto>> GetTreasuryOverviewAsync(
        string currencyCode,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<TreasuryCurrencyOverviewDto>.Failure(guard.Error!);

        var normalized = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalized is null)
        {
            return Result<TreasuryCurrencyOverviewDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var platformAccounts = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .Where(a => a.CurrencyCode == normalized)
            .OrderBy(a => a.SortOrder)
            .ThenBy(a => a.AccountDisplayNameAr)
            .ToListAsync(ct);

        var providerIds = platformAccounts.Select(a => a.FinancialProviderId).Distinct().ToList();
        var providersById = providerIds.Count == 0
            ? new Dictionary<Guid, FinancialProvider>()
            : await db.FinancialProviders
                .AsNoTracking()
                .Where(p => providerIds.Contains(p.ProviderId))
                .ToDictionaryAsync(p => p.ProviderId, ct);

        var systemAccounts = await db.LedgerAccounts
            .AsNoTracking()
            .Where(a => a.CurrencyCode == normalized && a.AccountType == "System")
            .ToListAsync(ct);

        var entrySums = await db.LedgerEntries
            .AsNoTracking()
            .Where(e => e.CurrencyCode == normalized)
            .GroupBy(e => new { e.LedgerAccountId, e.EntrySide })
            .Select(g => new { g.Key.LedgerAccountId, g.Key.EntrySide, Total = g.Sum(x => x.Amount) })
            .ToListAsync(ct);

        var debitByAccount = new Dictionary<Guid, decimal>();
        var creditByAccount = new Dictionary<Guid, decimal>();
        foreach (var row in entrySums)
        {
            if (row.EntrySide == "Debit")
                debitByAccount[row.LedgerAccountId] = debitByAccount.GetValueOrDefault(row.LedgerAccountId) + row.Total;
            else
                creditByAccount[row.LedgerAccountId] = creditByAccount.GetValueOrDefault(row.LedgerAccountId) + row.Total;
        }

        var utcTodayStart = new DateTimeOffset(timeProvider.GetUtcNow().UtcDateTime.Date, TimeSpan.Zero);
        var platIds = platformAccounts.Select(a => a.PlatformAccountId).ToList();
        var todayCollections = platIds.Count == 0
            ? new Dictionary<Guid, decimal>()
            : await db.WalletTopUpRequests
                .AsNoTracking()
                .Where(t => platIds.Contains(t.PlatformFinancialAccountId)
                    && t.CreatedAtUtc >= utcTodayStart
                    && (t.TopupStatus == "PendingFinanceReview" || t.TopupStatus == "ApprovedCredited"))
                .GroupBy(t => t.PlatformFinancialAccountId)
                .Select(g => new { PlatformAccountId = g.Key, Total = g.Sum(x => x.Amount) })
                .ToDictionaryAsync(x => x.PlatformAccountId, x => x.Total, ct);

        var latestSnapshots = platIds.Count == 0
            ? new Dictionary<Guid, TreasuryReconciliationSnapshot>()
            : (await db.TreasuryReconciliationSnapshots
                .AsNoTracking()
                .Where(s => platIds.Contains(s.PlatformAccountId))
                .OrderByDescending(s => s.CheckedAtUtc)
                .ToListAsync(ct))
                .GroupBy(s => s.PlatformAccountId)
                .ToDictionary(g => g.Key, g => g.First());

        var accountMonitors = new List<TreasuryAccountMonitorDto>(platformAccounts.Count);
        decimal banksLiquidity = 0m;
        decimal eWalletsLiquidity = 0m;
        decimal remittanceLiquidity = 0m;
        int negativeCount = 0;

        foreach (var acc in platformAccounts)
        {
            providersById.TryGetValue(acc.FinancialProviderId, out var prov);
            var inflow = debitByAccount.GetValueOrDefault(acc.LinkedLedgerAccountId);
            var outflow = creditByAccount.GetValueOrDefault(acc.LinkedLedgerAccountId);
            var balance = inflow - outflow;
            latestSnapshots.TryGetValue(acc.PlatformAccountId, out var snap);

            if (balance < 0m) negativeCount++;

            var category = prov?.ProviderCategory ?? "Bank";
            if (category == "Bank") banksLiquidity += balance;
            else if (category == "MobileEWallet") eWalletsLiquidity += balance;
            else remittanceLiquidity += balance;

            accountMonitors.Add(BuildAccountMonitorDto(
                acc,
                prov,
                todayCollections.GetValueOrDefault(acc.PlatformAccountId),
                balance,
                inflow,
                outflow,
                snap));
        }

        var walletAggs = await db.Wallets
            .AsNoTracking()
            .Where(w => w.CurrencyCode == normalized && w.WalletStatus != "Closed")
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Count = g.Count(),
                Available = g.Sum(x => x.AvailableBalance),
                Held = g.Sum(x => x.HeldBalance),
            })
            .FirstOrDefaultAsync(ct);

        var customerAvailable = walletAggs?.Available ?? 0m;
        var customerHeld = walletAggs?.Held ?? 0m;
        var customerLiabilities = customerAvailable + customerHeld;

        decimal GetSystemCreditNormalBalance(string code)
        {
            var sys = systemAccounts.FirstOrDefault(a => string.Equals(a.AccountCode, code, StringComparison.OrdinalIgnoreCase));
            if (sys is null) return 0m;
            return creditByAccount.GetValueOrDefault(sys.LedgerAccountId) - debitByAccount.GetValueOrDefault(sys.LedgerAccountId);
        }

        decimal GetSystemDebitNormalBalance(string code)
        {
            var sys = systemAccounts.FirstOrDefault(a => string.Equals(a.AccountCode, code, StringComparison.OrdinalIgnoreCase));
            if (sys is null) return 0m;
            return debitByAccount.GetValueOrDefault(sys.LedgerAccountId) - creditByAccount.GetValueOrDefault(sys.LedgerAccountId);
        }

        var earnedRevenue = GetSystemCreditNormalBalance(DoubleEntryLedgerService.PlatformFeeRevenueCode);
        var equityCapital = GetSystemCreditNormalBalance(DoubleEntryLedgerService.PlatformTreasuryEquityCode);
        var transferFeeExpenses = GetSystemDebitNormalBalance(DoubleEntryLedgerService.TreasuryTransferFeeExpenseCode);

        var totalLiquidity = banksLiquidity + eWalletsLiquidity + remittanceLiquidity;
        var netSurplus = totalLiquidity - customerLiabilities;
        decimal coveragePercent = customerLiabilities <= 0m
            ? (totalLiquidity >= 0m ? 100m : 0m)
            : decimal.Round((totalLiquidity / customerLiabilities) * 100m, 1, MidpointRounding.AwayFromZero);

        var solvencyStatus = negativeCount > 0
            ? "NegativeAccountAlert"
            : totalLiquidity >= customerLiabilities
                ? "FullyCovered"
                : "NeedsFunding";

        return Result<TreasuryCurrencyOverviewDto>.Success(new TreasuryCurrencyOverviewDto(
            CurrencyCode: normalized,
            TotalTreasuryLiquidity: totalLiquidity,
            BanksLiquidity: banksLiquidity,
            EWalletsLiquidity: eWalletsLiquidity,
            RemittanceLiquidity: remittanceLiquidity,
            TotalCustomerAvailableWallets: customerAvailable,
            TotalCustomerHeldBalances: customerHeld,
            TotalCustomerLiabilities: customerLiabilities,
            EarnedPlatformRevenue: earnedRevenue,
            TreasuryEquityCapital: equityCapital,
            TreasuryTransferFeeExpenses: transferFeeExpenses,
            NetSurplusOrDeficit: netSurplus,
            CoveragePercent: coveragePercent,
            SolvencyStatus: solvencyStatus,
            ActiveTreasuryAccountsCount: platformAccounts.Count(a => a.IsActive),
            NegativeAccountsCount: negativeCount,
            ActiveCustomerWalletsCount: walletAggs?.Count ?? 0,
            Accounts: accountMonitors));
    }

    public async Task<Result<TreasuryAccountStatementDto>> GetAccountStatementAsync(
        Guid platformAccountId,
        DateTimeOffset? fromUtc,
        DateTimeOffset? toUtc,
        string? movementKind,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<TreasuryAccountStatementDto>.Failure(guard.Error!);

        var account = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.PlatformAccountId == platformAccountId, ct);

        if (account is null)
        {
            return Result<TreasuryAccountStatementDto>.Failure(
                new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        var provider = await db.FinancialProviders
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProviderId == account.FinancialProviderId, ct);

        var latestSnap = await db.TreasuryReconciliationSnapshots
            .AsNoTracking()
            .Where(s => s.PlatformAccountId == platformAccountId)
            .OrderByDescending(s => s.CheckedAtUtc)
            .FirstOrDefaultAsync(ct);

        var utcTodayStart = new DateTimeOffset(timeProvider.GetUtcNow().UtcDateTime.Date, TimeSpan.Zero);
        var todayTotal = await db.WalletTopUpRequests
            .AsNoTracking()
            .Where(t => t.PlatformFinancialAccountId == platformAccountId
                && t.CreatedAtUtc >= utcTodayStart
                && (t.TopupStatus == "PendingFinanceReview" || t.TopupStatus == "ApprovedCredited"))
            .SumAsync(t => (decimal?)t.Amount, ct) ?? 0m;

        var rawEntries = await (
            from e in db.LedgerEntries.AsNoTracking()
            join c in db.LedgerCommits.AsNoTracking() on e.LedgerCommitId equals c.LedgerCommitId
            where e.LedgerAccountId == account.LinkedLedgerAccountId
            orderby c.PostedSequence ascending, e.LineNumber ascending
            select new { Entry = e, Commit = c })
            .ToListAsync(ct);

        var commitIds = rawEntries.Select(x => x.Commit.LedgerCommitId).Distinct().ToList();
        var topUpIds = rawEntries
            .Where(x => x.Commit.SourceOperationType is "WalletTopUpRequest" or "WalletTopUp")
            .Select(x => x.Commit.SourceOperationId)
            .Distinct()
            .ToList();
        var payoutIds = rawEntries
            .Where(x => x.Commit.SourceOperationType == "PayoutRequest")
            .Select(x => x.Commit.SourceOperationId)
            .Distinct()
            .ToList();

        var topUpsById = topUpIds.Count == 0
            ? []
            : await db.WalletTopUpRequests
                .AsNoTracking()
                .Where(t => topUpIds.Contains(t.TopupRequestId))
                .ToDictionaryAsync(t => t.TopupRequestId, ct);

        var payoutsById = payoutIds.Count == 0
            ? []
            : await db.PayoutRequests
                .AsNoTracking()
                .Where(p => payoutIds.Contains(p.PayoutRequestId))
                .ToDictionaryAsync(p => p.PayoutRequestId, ct);

        // Resolve sibling ledger entries on internal treasury transfers to identify the other bank/wallet account
        var transferCommitIds = rawEntries
            .Where(x => x.Commit.CommitType == "TreasuryTransfer" || x.Commit.SourceOperationType == "TreasuryInternalTransfer")
            .Select(x => x.Commit.LedgerCommitId)
            .Distinct()
            .ToList();

        var siblingEntries = transferCommitIds.Count == 0
            ? []
            : await db.LedgerEntries
                .AsNoTracking()
                .Where(e => transferCommitIds.Contains(e.LedgerCommitId) && e.LedgerAccountId != account.LinkedLedgerAccountId)
                .Select(e => new { e.LedgerCommitId, e.LedgerAccountId })
                .ToListAsync(ct);

        var siblingLedgerIds = siblingEntries.Select(s => s.LedgerAccountId).Distinct().ToList();
        var siblingPlatAccounts = siblingLedgerIds.Count == 0
            ? new Dictionary<Guid, PlatformFinancialAccount>()
            : (await db.PlatformFinancialAccounts
                .AsNoTracking()
                .Where(p => siblingLedgerIds.Contains(p.LinkedLedgerAccountId))
                .ToListAsync(ct))
                .GroupBy(p => p.LinkedLedgerAccountId)
                .ToDictionary(g => g.Key, g => g.First());

        var customerOwnerIds = topUpsById.Values.Select(t => t.OwnerAccountId)
            .Concat(payoutsById.Values.Select(p => p.OwnerAccountId))
            .Concat(rawEntries.Select(x => x.Commit.CreatedByActorUserId))
            .Distinct()
            .ToList();
        var ownerSummaries = customerOwnerIds.Count == 0
            ? new Dictionary<Guid, AccountDisplaySummary>()
            : await accountDisplayReader.GetAccountSummariesAsync(customerOwnerIds, ct);

        decimal runningBalance = 0m;
        decimal totalAllInflow = 0m;
        decimal totalAllOutflow = 0m;
        decimal openingBeforePeriod = 0m;
        decimal periodInflow = 0m;
        decimal periodOutflow = 0m;

        var matchedLines = new List<TreasuryStatementLineDto>(rawEntries.Count);

        foreach (var row in rawEntries)
        {
            var isDebit = row.Entry.EntrySide == "Debit";
            var signed = isDebit ? row.Entry.Amount : -row.Entry.Amount;
            if (isDebit) totalAllInflow += row.Entry.Amount;
            else totalAllOutflow += row.Entry.Amount;

            if (fromUtc.HasValue && row.Commit.PostedAtUtc < fromUtc.Value)
            {
                openingBeforePeriod += signed;
            }

            runningBalance += signed;

            if (fromUtc.HasValue && row.Commit.PostedAtUtc < fromUtc.Value) continue;
            if (toUtc.HasValue && row.Commit.PostedAtUtc > toUtc.Value) continue;

            var kind = ClassifyMovementKind(row.Commit, isDebit);
            if (!string.IsNullOrWhiteSpace(movementKind)
                && !string.Equals(movementKind, "All", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(movementKind, kind, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (isDebit) periodInflow += row.Entry.Amount;
            else periodOutflow += row.Entry.Amount;

            var (cpAr, cpEn, cpRole, extRef, previewUrl) = ResolveLineContext(
                row.Commit,
                isDebit,
                topUpsById,
                payoutsById,
                siblingEntries
                    .Where(s => s.LedgerCommitId == row.Commit.LedgerCommitId)
                    .Select(s => siblingPlatAccounts.GetValueOrDefault(s.LedgerAccountId))
                    .FirstOrDefault(p => p is not null),
                ownerSummaries);

            matchedLines.Add(new TreasuryStatementLineDto(
                LedgerEntryId: row.Entry.LedgerEntryId,
                LedgerCommitId: row.Commit.LedgerCommitId,
                CommitReference: row.Commit.CommitReference,
                CommitType: row.Commit.CommitType,
                SourceOperationType: row.Commit.SourceOperationType,
                FriendlyOperationCode: BuildFriendlyOpCode(row.Commit.SourceOperationType, row.Commit.SourceOperationId),
                MovementKind: kind,
                Direction: isDebit ? "Inflow" : "Outflow",
                Amount: row.Entry.Amount,
                RunningBalance: runningBalance,
                CurrencyCode: account.CurrencyCode,
                CounterpartyNameAr: cpAr,
                CounterpartyNameEn: cpEn,
                CounterpartyRoleLabel: cpRole,
                ExternalReference: extRef,
                ReceiptPreviewUrl: previewUrl,
                Memo: row.Commit.Notes ?? row.Entry.EntryMemo,
                PostedAtUtc: row.Commit.PostedAtUtc));
        }

        matchedLines.Reverse();

        var accountDto = BuildAccountMonitorDto(
            account,
            provider,
            todayTotal,
            totalAllInflow - totalAllOutflow,
            totalAllInflow,
            totalAllOutflow,
            latestSnap);

        return Result<TreasuryAccountStatementDto>.Success(new TreasuryAccountStatementDto(
            Account: accountDto,
            FromUtc: fromUtc,
            ToUtc: toUtc,
            OpeningBalanceBeforePeriod: openingBeforePeriod,
            PeriodInflowTotal: periodInflow,
            PeriodOutflowTotal: periodOutflow,
            ClosingLedgerBalance: totalAllInflow - totalAllOutflow,
            TotalLinesCount: matchedLines.Count,
            Lines: matchedLines));
    }

    public async Task<Result<LedgerCommit>> PostInternalTransferAsync(
        CreateTreasuryTransferRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<LedgerCommit>.Failure(guard.Error!);

        if (request.SourcePlatformAccountId == request.DestinationPlatformAccountId)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Treasury.SameAccountTransfer", ErrorKind.Validation));
        }

        if (request.Amount <= 0m || request.TransferFeeAmount < 0m)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        var extRef = request.ExternalReference?.Trim() ?? string.Empty;
        if (extRef.Length < 3)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Treasury.ReferenceRequired", ErrorKind.Validation));
        }

        var notes = request.Notes?.Trim() ?? string.Empty;
        if (notes.Length < 5)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Treasury.NotesRequired", ErrorKind.Validation));
        }

        var accounts = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .Where(a => a.PlatformAccountId == request.SourcePlatformAccountId
                || a.PlatformAccountId == request.DestinationPlatformAccountId)
            .ToDictionaryAsync(a => a.PlatformAccountId, ct);

        if (!accounts.TryGetValue(request.SourcePlatformAccountId, out var sourceAcc)
            || !accounts.TryGetValue(request.DestinationPlatformAccountId, out var destAcc))
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        if (!sourceAcc.IsActive || !destAcc.IsActive)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Treasury.AccountInactive", ErrorKind.Unprocessable));
        }

        if (!string.Equals(sourceAcc.CurrencyCode, destAcc.CurrencyCode, StringComparison.OrdinalIgnoreCase))
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.CurrencyMismatch", ErrorKind.Validation));
        }

        return await transactionRunner.ExecuteAsync(async innerCt =>
        {
            var sourceBalance = await ComputeLedgerAccountDebitBalanceAsync(sourceAcc.LinkedLedgerAccountId, innerCt);
            var requiredTotalOut = decimal.Round(request.Amount + request.TransferFeeAmount, 4, MidpointRounding.ToEven);
            if (sourceBalance < requiredTotalOut)
            {
                return Result<LedgerCommit>.Failure(
                    new DomainError("Finance.Treasury.InsufficientSourceBalance", ErrorKind.Unprocessable));
            }

            var lines = new List<PostLedgerLineCommand>
            {
                new(sourceAcc.LinkedLedgerAccountId, "NotApplicable", "Credit", requiredTotalOut, $"Transfer out ref {extRef}"),
                new(destAcc.LinkedLedgerAccountId, "NotApplicable", "Debit", request.Amount, $"Transfer in ref {extRef}"),
            };

            if (request.TransferFeeAmount > 0m)
            {
                var feeExpenseRes = await ledgerService.EnsureSystemLedgerAccountAsync(
                    DoubleEntryLedgerService.TreasuryTransferFeeExpenseCode,
                    "Treasury Inter-Account Transfer Fee Expense",
                    sourceAcc.CurrencyCode,
                    "Debit",
                    guard.Value,
                    innerCt);
                if (!feeExpenseRes.IsSuccess)
                {
                    return Result<LedgerCommit>.Failure(feeExpenseRes.Error!);
                }

                lines.Add(new PostLedgerLineCommand(
                    feeExpenseRes.Value!.LedgerAccountId,
                    "NotApplicable",
                    "Debit",
                    request.TransferFeeAmount,
                    $"Transfer wire fee ref {extRef}"));
            }

            var opId = Guid.CreateVersion7();
            var idemKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
                ? $"treasury-trn:{sourceAcc.PlatformAccountId:N}:{destAcc.PlatformAccountId:N}:{extRef.ToUpperInvariant()}"
                : request.IdempotencyKey.Trim();

            return await ledgerService.PostBalancedCommitAsync(
                new PostLedgerCommitCommand(
                    IdempotencyScope: "TreasuryTransfer",
                    IdempotencyKey: idemKey,
                    SourceOperationType: "TreasuryInternalTransfer",
                    SourceOperationId: opId,
                    CommitType: "TreasuryTransfer",
                    CurrencyCode: sourceAcc.CurrencyCode,
                    CreatedByActorUserId: guard.Value,
                    Notes: $"[{extRef}] {notes}",
                    Lines: lines),
                innerCt);
        }, ct);
    }

    public async Task<Result<LedgerCommit>> PostTreasuryFundingAsync(
        CreateTreasuryFundingRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureSuperAdmin();
        if (!guard.IsSuccess) return Result<LedgerCommit>.Failure(guard.Error!);

        if (request.Amount <= 0m)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        var extRef = request.ExternalReference?.Trim() ?? string.Empty;
        if (extRef.Length < 3)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Treasury.ReferenceRequired", ErrorKind.Validation));
        }

        var notes = request.Notes?.Trim() ?? string.Empty;
        if (notes.Length < 10)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Treasury.FundingReasonMinLength", ErrorKind.Validation));
        }

        var targetAcc = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.PlatformAccountId == request.TargetPlatformAccountId, ct);

        if (targetAcc is null)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        if (!targetAcc.IsActive)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Treasury.AccountInactive", ErrorKind.Unprocessable));
        }

        return await transactionRunner.ExecuteAsync(async innerCt =>
        {
            var equityRes = await ledgerService.EnsureSystemLedgerAccountAsync(
                DoubleEntryLedgerService.PlatformTreasuryEquityCode,
                "Platform Treasury Capital & Opening Funding",
                targetAcc.CurrencyCode,
                "Credit",
                guard.Value,
                innerCt);

            if (!equityRes.IsSuccess) return Result<LedgerCommit>.Failure(equityRes.Error!);

            var opId = Guid.CreateVersion7();
            var idemKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
                ? $"treasury-fnd:{targetAcc.PlatformAccountId:N}:{extRef.ToUpperInvariant()}"
                : request.IdempotencyKey.Trim();

            return await ledgerService.PostBalancedCommitAsync(
                new PostLedgerCommitCommand(
                    IdempotencyScope: "TreasuryFunding",
                    IdempotencyKey: idemKey,
                    SourceOperationType: "TreasuryCapitalFunding",
                    SourceOperationId: opId,
                    CommitType: "TreasuryFunding",
                    CurrencyCode: targetAcc.CurrencyCode,
                    CreatedByActorUserId: guard.Value,
                    Notes: $"[{extRef}] {notes}",
                    Lines:
                    [
                        new PostLedgerLineCommand(targetAcc.LinkedLedgerAccountId, "NotApplicable", "Debit", request.Amount, $"Treasury funding ref {extRef}"),
                        new PostLedgerLineCommand(equityRes.Value!.LedgerAccountId, "NotApplicable", "Credit", request.Amount, $"Capital funding ref {extRef}"),
                    ]),
                innerCt);
        }, ct);
    }

    public async Task<Result<TreasuryReconciliationSnapshotDto>> RecordReconciliationSnapshotAsync(
        RecordBankReconciliationRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<TreasuryReconciliationSnapshotDto>.Failure(guard.Error!);

        var account = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.PlatformAccountId == request.PlatformAccountId, ct);

        if (account is null)
        {
            return Result<TreasuryReconciliationSnapshotDto>.Failure(
                new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        var currentLedgerBalance = await ComputeLedgerAccountDebitBalanceAsync(account.LinkedLedgerAccountId, ct);
        var created = TreasuryReconciliationSnapshot.Create(
            account.PlatformAccountId,
            account.CurrencyCode,
            currentLedgerBalance,
            request.ActualReportedBalance,
            request.StatementReference,
            request.Notes,
            guard.Value,
            timeProvider.GetUtcNow());

        if (!created.IsSuccess)
        {
            return Result<TreasuryReconciliationSnapshotDto>.Failure(created.Error!);
        }

        db.TreasuryReconciliationSnapshots.Add(created.Value!);
        await db.SaveChangesAsync(ct);

        var mapped = await MapReconciliationSnapshotsAsync([created.Value!], ct);
        return Result<TreasuryReconciliationSnapshotDto>.Success(mapped[0]);
    }

    public async Task<Result<IReadOnlyList<TreasuryReconciliationSnapshotDto>>> ListReconciliationSnapshotsAsync(
        string? currencyCode,
        Guid? platformAccountId,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<TreasuryReconciliationSnapshotDto>>.Failure(guard.Error!);

        var query = db.TreasuryReconciliationSnapshots.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(currencyCode))
        {
            var normalized = Wallet.NormalizeCurrencyCode(currencyCode);
            if (normalized is null)
            {
                return Result<IReadOnlyList<TreasuryReconciliationSnapshotDto>>.Failure(
                    new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
            }
            query = query.Where(s => s.CurrencyCode == normalized);
        }

        if (platformAccountId.HasValue)
        {
            query = query.Where(s => s.PlatformAccountId == platformAccountId.Value);
        }

        var rows = await query
            .OrderByDescending(s => s.CheckedAtUtc)
            .Take(100)
            .ToListAsync(ct);

        var dtos = await MapReconciliationSnapshotsAsync(rows, ct);
        return Result<IReadOnlyList<TreasuryReconciliationSnapshotDto>>.Success(dtos);
    }

    public async Task<Result<FinancialAnalyticsReportDto>> GetCashflowAndRevenueReportAsync(
        string currencyCode,
        DateTimeOffset? fromUtc,
        DateTimeOffset? toUtc,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<FinancialAnalyticsReportDto>.Failure(guard.Error!);

        var normalized = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalized is null)
        {
            return Result<FinancialAnalyticsReportDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var effectiveTo = toUtc ?? nowUtc;
        var effectiveFrom = fromUtc ?? effectiveTo.AddDays(-30);
        if (effectiveFrom > effectiveTo)
        {
            (effectiveFrom, effectiveTo) = (effectiveTo, effectiveFrom);
        }

        var platformAccounts = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .Where(a => a.CurrencyCode == normalized)
            .OrderBy(a => a.SortOrder)
            .ToListAsync(ct);

        var providerIds = platformAccounts.Select(a => a.FinancialProviderId).Distinct().ToList();
        var providersById = providerIds.Count == 0
            ? new Dictionary<Guid, FinancialProvider>()
            : await db.FinancialProviders
                .AsNoTracking()
                .Where(p => providerIds.Contains(p.ProviderId))
                .ToDictionaryAsync(p => p.ProviderId, ct);

        var platByLedgerId = platformAccounts
            .GroupBy(a => a.LinkedLedgerAccountId)
            .ToDictionary(g => g.Key, g => g.First());

        var treasuryLedgerIds = platByLedgerId.Keys.ToList();

        var systemAccounts = await db.LedgerAccounts
            .AsNoTracking()
            .Where(a => a.CurrencyCode == normalized && a.AccountType == "System")
            .ToDictionaryAsync(a => a.LedgerAccountId, ct);

        var feeAccountId = systemAccounts.Values
            .FirstOrDefault(a => string.Equals(a.AccountCode, DoubleEntryLedgerService.PlatformFeeRevenueCode, StringComparison.OrdinalIgnoreCase))
            ?.LedgerAccountId;
        var transferExpenseAccountId = systemAccounts.Values
            .FirstOrDefault(a => string.Equals(a.AccountCode, DoubleEntryLedgerService.TreasuryTransferFeeExpenseCode, StringComparison.OrdinalIgnoreCase))
            ?.LedgerAccountId;

        // Current live balances across treasury accounts (all-time)
        var allTimeTreasurySums = treasuryLedgerIds.Count == 0
            ? []
            : await db.LedgerEntries
                .AsNoTracking()
                .Where(e => treasuryLedgerIds.Contains(e.LedgerAccountId))
                .GroupBy(e => new { e.LedgerAccountId, e.EntrySide })
                .Select(g => new { g.Key.LedgerAccountId, g.Key.EntrySide, Total = g.Sum(x => x.Amount) })
                .ToListAsync(ct);

        var liveBalanceByLedgerId = new Dictionary<Guid, decimal>();
        foreach (var s in allTimeTreasurySums)
        {
            var signed = s.EntrySide == "Debit" ? s.Total : -s.Total;
            liveBalanceByLedgerId[s.LedgerAccountId] = liveBalanceByLedgerId.GetValueOrDefault(s.LedgerAccountId) + signed;
        }

        // Period entries joined with commits
        var periodRows = await (
            from e in db.LedgerEntries.AsNoTracking()
            join c in db.LedgerCommits.AsNoTracking() on e.LedgerCommitId equals c.LedgerCommitId
            where c.CurrencyCode == normalized && c.PostedAtUtc >= effectiveFrom && c.PostedAtUtc <= effectiveTo
            select new { Entry = e, Commit = c })
            .ToListAsync(ct);

        // Build 4 equal chronological buckets across [effectiveFrom, effectiveTo]
        var totalTicks = Math.Max(TimeSpan.FromHours(4).Ticks, (effectiveTo - effectiveFrom).Ticks);
        var stepTicks = totalTicks / 4;
        var bucketInflows = new decimal[4];
        var bucketOutflows = new decimal[4];
        var bucketFees = new decimal[4];

        decimal totalTopUpInflow = 0m;
        decimal totalPayoutOutflow = 0m;
        decimal totalCapitalFunding = 0m;
        decimal totalInternalTransfers = 0m;
        decimal payoutFeesRevenue = 0m;
        decimal escrowCommissionsRevenue = 0m;
        decimal transferFeeExpenses = 0m;

        // Per-provider accumulators
        var provStats = providersById.Values.ToDictionary(
            p => p.ProviderId,
            p => new ProviderAccumulator(p));

        // Track PayoutSettled commit IDs -> provider ID so payout fee revenue attributes cleanly to the payout provider
        var payoutCommitProviderMap = new Dictionary<Guid, Guid>();
        foreach (var r in periodRows)
        {
            if (r.Commit.CommitType == "PayoutSettled" && platByLedgerId.TryGetValue(r.Entry.LedgerAccountId, out var pAcc))
            {
                payoutCommitProviderMap[r.Commit.LedgerCommitId] = pAcc.FinancialProviderId;
            }
        }

        foreach (var r in periodRows)
        {
            var elapsed = (r.Commit.PostedAtUtc - effectiveFrom).Ticks;
            var bIdx = (int)Math.Clamp(elapsed / Math.Max(1, stepTicks), 0, 3);

            if (platByLedgerId.TryGetValue(r.Entry.LedgerAccountId, out var platAcc))
            {
                provStats.TryGetValue(platAcc.FinancialProviderId, out var acc);
                var isDebit = r.Entry.EntrySide == "Debit";

                if (r.Commit.CommitType == "TreasuryTransfer" || r.Commit.SourceOperationType == "TreasuryInternalTransfer")
                {
                    if (isDebit)
                    {
                        totalInternalTransfers += r.Entry.Amount;
                        if (acc is not null) acc.InternalIn += r.Entry.Amount;
                    }
                    else if (acc is not null)
                    {
                        acc.InternalOut += r.Entry.Amount;
                    }
                }
                else if (r.Commit.CommitType == "TreasuryFunding" || r.Commit.SourceOperationType == "TreasuryCapitalFunding")
                {
                    if (isDebit)
                    {
                        totalCapitalFunding += r.Entry.Amount;
                        if (acc is not null) acc.FundingIn += r.Entry.Amount;
                    }
                }
                else if (isDebit)
                {
                    totalTopUpInflow += r.Entry.Amount;
                    bucketInflows[bIdx] += r.Entry.Amount;
                    if (acc is not null)
                    {
                        acc.TopUpCount++;
                        acc.TopUpTotal += r.Entry.Amount;
                    }
                }
                else
                {
                    totalPayoutOutflow += r.Entry.Amount;
                    bucketOutflows[bIdx] += r.Entry.Amount;
                    if (acc is not null)
                    {
                        acc.PayoutCount++;
                        acc.PayoutTotal += r.Entry.Amount;
                    }
                }
            }
            else if (feeAccountId.HasValue && r.Entry.LedgerAccountId == feeAccountId.Value)
            {
                var signedFee = r.Entry.EntrySide == "Credit" ? r.Entry.Amount : -r.Entry.Amount;
                bucketFees[bIdx] += signedFee;
                if (r.Commit.CommitType == "PayoutSettled" || r.Commit.SourceOperationType == "PayoutRequest")
                {
                    payoutFeesRevenue += signedFee;
                    if (payoutCommitProviderMap.TryGetValue(r.Commit.LedgerCommitId, out var pId)
                        && provStats.TryGetValue(pId, out var pStat))
                    {
                        pStat.EarnedFees += signedFee;
                    }
                }
                else
                {
                    escrowCommissionsRevenue += signedFee;
                }
            }
            else if (transferExpenseAccountId.HasValue && r.Entry.LedgerAccountId == transferExpenseAccountId.Value)
            {
                transferFeeExpenses += r.Entry.EntrySide == "Debit" ? r.Entry.Amount : -r.Entry.Amount;
            }
        }

        foreach (var platAcc in platformAccounts)
        {
            if (provStats.TryGetValue(platAcc.FinancialProviderId, out var pStat))
            {
                pStat.CurrentBalance += liveBalanceByLedgerId.GetValueOrDefault(platAcc.LinkedLedgerAccountId);
            }
        }

        var buckets = new List<CashflowTimeBucketDto>(4);
        var spanDays = (effectiveTo - effectiveFrom).TotalDays;
        for (int i = 0; i < 4; i++)
        {
            var bStart = effectiveFrom.AddTicks(stepTicks * i);
            var bEnd = i == 3 ? effectiveTo : effectiveFrom.AddTicks(stepTicks * (i + 1));
            var labelAr = spanDays >= 20 ? $"الفترة {i + 1} ({bStart:MM/dd})" : $"{bStart:MM/dd} – {bEnd:MM/dd}";
            var labelEn = spanDays >= 20 ? $"Period {i + 1}" : $"{bStart:MM/dd} – {bEnd:MM/dd}";
            buckets.Add(new CashflowTimeBucketDto(
                BucketIndex: i + 1,
                StartUtc: bStart,
                EndUtc: bEnd,
                LabelAr: labelAr,
                LabelEn: labelEn,
                InflowAmount: bucketInflows[i],
                OutflowAmount: bucketOutflows[i],
                NetCashflowAmount: bucketInflows[i] - bucketOutflows[i],
                EarnedFeesAmount: bucketFees[i]));
        }

        var channelReports = provStats.Values
            .OrderByDescending(p => p.CurrentBalance)
            .ThenByDescending(p => p.TopUpTotal + p.PayoutTotal)
            .Select(p => new ProviderChannelReportDto(
                ProviderId: p.Provider.ProviderId,
                ProviderCode: p.Provider.ProviderCode,
                ProviderCategory: p.Provider.ProviderCategory,
                ProviderNameAr: p.Provider.NameAr,
                ProviderNameEn: p.Provider.NameEn,
                ProviderLogoUrl: p.Provider.LogoUrl,
                CurrencyCode: normalized,
                TopUpCount: p.TopUpCount,
                TopUpTotalAmount: p.TopUpTotal,
                PayoutCount: p.PayoutCount,
                PayoutTotalAmount: p.PayoutTotal,
                InternalTransferInAmount: p.InternalIn,
                InternalTransferOutAmount: p.InternalOut,
                TreasuryFundingAmount: p.FundingIn,
                EarnedFeesAmount: p.EarnedFees,
                CurrentLiquidityBalance: p.CurrentBalance))
            .ToList();

        return Result<FinancialAnalyticsReportDto>.Success(new FinancialAnalyticsReportDto(
            CurrencyCode: normalized,
            FromUtc: effectiveFrom,
            ToUtc: effectiveTo,
            TotalCustomerTopUpsInflow: totalTopUpInflow,
            TotalCustomerPayoutsOutflow: totalPayoutOutflow,
            NetOperatingCashflow: totalTopUpInflow - totalPayoutOutflow,
            TotalCapitalFundingInflow: totalCapitalFunding,
            TotalInternalTransfersVolume: totalInternalTransfers,
            TotalEarnedRevenue: escrowCommissionsRevenue + payoutFeesRevenue,
            EscrowCommissionsRevenue: escrowCommissionsRevenue,
            PayoutFeesRevenue: payoutFeesRevenue,
            TransferFeeExpenses: transferFeeExpenses,
            TimeBuckets: buckets,
            ProviderChannels: channelReports));
    }

    private async Task<decimal> ComputeLedgerAccountDebitBalanceAsync(Guid ledgerAccountId, CancellationToken ct)
    {
        var sums = await db.LedgerEntries
            .AsNoTracking()
            .Where(e => e.LedgerAccountId == ledgerAccountId)
            .GroupBy(e => e.EntrySide)
            .Select(g => new { Side = g.Key, Total = g.Sum(x => x.Amount) })
            .ToListAsync(ct);

        return sums.Sum(x => x.Side == "Debit" ? x.Total : -x.Total);
    }

    private async Task<IReadOnlyList<TreasuryReconciliationSnapshotDto>> MapReconciliationSnapshotsAsync(
        IReadOnlyList<TreasuryReconciliationSnapshot> rows,
        CancellationToken ct)
    {
        if (rows.Count == 0) return [];

        var platIds = rows.Select(r => r.PlatformAccountId).Distinct().ToList();
        var actorIds = rows.Select(r => r.CheckedByActorUserId).Distinct().ToList();

        var platAccounts = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .Where(a => platIds.Contains(a.PlatformAccountId))
            .ToDictionaryAsync(a => a.PlatformAccountId, ct);

        var providerIds = platAccounts.Values.Select(a => a.FinancialProviderId).Distinct().ToList();
        var providers = providerIds.Count == 0
            ? new Dictionary<Guid, FinancialProvider>()
            : await db.FinancialProviders
                .AsNoTracking()
                .Where(p => providerIds.Contains(p.ProviderId))
                .ToDictionaryAsync(p => p.ProviderId, ct);

        var actors = await accountDisplayReader.GetAccountSummariesAsync(actorIds, ct);

        return rows.Select(r =>
        {
            platAccounts.TryGetValue(r.PlatformAccountId, out var acc);
            var prov = acc is not null ? providers.GetValueOrDefault(acc.FinancialProviderId) : null;
            actors.TryGetValue(r.CheckedByActorUserId, out var actorSummary);

            return new TreasuryReconciliationSnapshotDto(
                SnapshotId: r.SnapshotId,
                PlatformAccountId: r.PlatformAccountId,
                AccountDisplayNameAr: acc?.AccountDisplayNameAr ?? "—",
                AccountDisplayNameEn: acc?.AccountDisplayNameEn ?? "—",
                AccountNumberOrIdentifier: acc?.AccountNumberOrIdentifier ?? "—",
                ProviderCode: prov?.ProviderCode ?? string.Empty,
                ProviderCategory: prov?.ProviderCategory ?? "Bank",
                ProviderNameAr: prov?.NameAr ?? "—",
                ProviderNameEn: prov?.NameEn ?? "—",
                ProviderLogoUrl: prov?.LogoUrl,
                CurrencyCode: r.CurrencyCode,
                LedgerBalanceAtCheck: r.LedgerBalanceAtCheck,
                ActualReportedBalance: r.ActualReportedBalance,
                VarianceAmount: r.VarianceAmount,
                ReconciliationStatus: r.ReconciliationStatus,
                StatementReference: r.StatementReference,
                Notes: r.Notes,
                CheckedByActorUserId: r.CheckedByActorUserId,
                CheckedByActorName: actorSummary?.DisplayName,
                CheckedAtUtc: r.CheckedAtUtc);
        }).ToList();
    }

    private static TreasuryAccountMonitorDto BuildAccountMonitorDto(
        PlatformFinancialAccount acc,
        FinancialProvider? prov,
        decimal todayTotal,
        decimal balance,
        decimal inflow,
        decimal outflow,
        TreasuryReconciliationSnapshot? snap) => new(
        PlatformAccountId: acc.PlatformAccountId,
        FinancialProviderId: acc.FinancialProviderId,
        LinkedLedgerAccountId: acc.LinkedLedgerAccountId,
        ProviderCode: prov?.ProviderCode ?? string.Empty,
        ProviderCategory: prov?.ProviderCategory ?? "Bank",
        ProviderNameAr: prov?.NameAr ?? "—",
        ProviderNameEn: prov?.NameEn ?? "—",
        ProviderLogoUrl: prov?.LogoUrl,
        CurrencyCode: acc.CurrencyCode,
        IdentifierType: acc.IdentifierType,
        AccountDisplayNameAr: acc.AccountDisplayNameAr,
        AccountDisplayNameEn: acc.AccountDisplayNameEn,
        AccountHolderName: acc.AccountHolderName,
        AccountNumberOrIdentifier: acc.AccountNumberOrIdentifier,
        IsAllowedForTopup: acc.IsAllowedForTopup,
        IsAllowedForPayoutSource: acc.IsAllowedForPayoutSource,
        IsActive: acc.IsActive,
        DailyCollectionLimit: acc.DailyCollectionLimit,
        TodayCollectionTotal: todayTotal,
        CurrentLedgerBalance: balance,
        TotalInflowAmount: inflow,
        TotalOutflowAmount: outflow,
        LastReconciliationStatus: snap?.ReconciliationStatus,
        LastReconciliationVariance: snap?.VarianceAmount,
        LastReconciledAtUtc: snap?.CheckedAtUtc);

    private static string ClassifyMovementKind(LedgerCommit commit, bool isDebit)
    {
        if (commit.CommitType == "TreasuryTransfer" || commit.SourceOperationType == "TreasuryInternalTransfer")
            return "InternalTransfer";
        if (commit.CommitType == "TreasuryFunding" || commit.SourceOperationType == "TreasuryCapitalFunding")
            return "TreasuryFunding";
        if (commit.SourceOperationType is "WalletTopUpRequest" or "WalletTopUp" || commit.CommitType == "WalletTopUp")
            return "TopUpInflow";
        if (commit.SourceOperationType == "PayoutRequest" || commit.CommitType.StartsWith("Payout", StringComparison.Ordinal))
            return "PayoutOutflow";
        return isDebit ? "TopUpInflow" : "PayoutOutflow";
    }

    private static string BuildFriendlyOpCode(string sourceOperationType, Guid sourceOperationId)
    {
        var hex = sourceOperationId.ToString("N")[^6..].ToUpperInvariant();
        return sourceOperationType switch
        {
            "WalletTopUpRequest" or "WalletTopUp" => $"TOP-{hex}",
            "PayoutRequest" => $"PAY-{hex}",
            "TreasuryInternalTransfer" => $"TRN-{hex}",
            "TreasuryCapitalFunding" => $"FND-{hex}",
            "EscrowOperation" => $"ESC-{hex}",
            _ => $"OP-{hex}",
        };
    }

    private (string NameAr, string NameEn, string? RoleLabel, string? ExtRef, string? PreviewUrl) ResolveLineContext(
        LedgerCommit commit,
        bool isDebit,
        IReadOnlyDictionary<Guid, Hamoola.Modules.Finance.Domain.Transfers.WalletTopUpRequest> topUpsById,
        IReadOnlyDictionary<Guid, Hamoola.Modules.Finance.Domain.Transfers.PayoutRequest> payoutsById,
        PlatformFinancialAccount? siblingTreasuryAcc,
        IReadOnlyDictionary<Guid, AccountDisplaySummary> ownerSummaries)
    {
        if (topUpsById.TryGetValue(commit.SourceOperationId, out var topUp))
        {
            ownerSummaries.TryGetValue(topUp.OwnerAccountId, out var owner);
            var display = owner?.DisplayName ?? topUp.OwnerAccountId.ToString("N")[..8];
            var preview = !string.IsNullOrWhiteSpace(topUp.ReceiptAttachmentKey)
                && receiptStorage is not null && receiptStorage.Exists(topUp.ReceiptAttachmentKey)
                ? $"/api/v1/finance/topups/{topUp.TopupRequestId}/receipt"
                : null;
            return (display, display, owner?.RoleLabel, topUp.ExternalReferenceNumber, preview);
        }

        if (payoutsById.TryGetValue(commit.SourceOperationId, out var payout))
        {
            ownerSummaries.TryGetValue(payout.OwnerAccountId, out var owner);
            var display = owner?.DisplayName ?? payout.OwnerAccountId.ToString("N")[..8];
            var preview = !string.IsNullOrWhiteSpace(payout.PayoutReceiptAttachmentKey)
                && receiptStorage is not null && receiptStorage.Exists(payout.PayoutReceiptAttachmentKey)
                ? $"/api/v1/finance/payouts/{payout.PayoutRequestId}/receipt"
                : null;
            return (display, display, owner?.RoleLabel, payout.ExternalPayoutReference, preview);
        }

        if (commit.CommitType == "TreasuryTransfer" || commit.SourceOperationType == "TreasuryInternalTransfer")
        {
            var extRef = ExtractBracketRef(commit.Notes);
            if (siblingTreasuryAcc is not null)
            {
                var ar = isDebit
                    ? $"محوّل من {siblingTreasuryAcc.AccountDisplayNameAr}"
                    : $"محوّل إلى {siblingTreasuryAcc.AccountDisplayNameAr}";
                var en = isDebit
                    ? $"Transferred from {siblingTreasuryAcc.AccountDisplayNameEn}"
                    : $"Transferred to {siblingTreasuryAcc.AccountDisplayNameEn}";
                return (ar, en, null, extRef, null);
            }
            return (
                isDebit ? "تحويل وارد بين حسابات حمولة" : "تحويل صادر بين حسابات حمولة",
                isDebit ? "Inbound Hamoola Treasury Transfer" : "Outbound Hamoola Treasury Transfer",
                null,
                extRef,
                null);
        }

        if (commit.CommitType == "TreasuryFunding" || commit.SourceOperationType == "TreasuryCapitalFunding")
        {
            return (
                "تغذية خزينة معتمدة — الإدارة العليا",
                "Approved Treasury Capital Funding",
                null,
                ExtractBracketRef(commit.Notes),
                null);
        }

        return ("قيد محاسبي للنظام", "System Ledger Entry", null, null, null);
    }

    private static string? ExtractBracketRef(string? notes)
    {
        if (string.IsNullOrWhiteSpace(notes)) return null;
        var trimmed = notes.Trim();
        if (!trimmed.StartsWith('[')) return null;
        var closeIdx = trimmed.IndexOf(']');
        return closeIdx > 1 ? trimmed[1..closeIdx].Trim() : null;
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

    private sealed class ProviderAccumulator(FinancialProvider provider)
    {
        public FinancialProvider Provider { get; } = provider;
        public int TopUpCount { get; set; }
        public decimal TopUpTotal { get; set; }
        public int PayoutCount { get; set; }
        public decimal PayoutTotal { get; set; }
        public decimal InternalIn { get; set; }
        public decimal InternalOut { get; set; }
        public decimal FundingIn { get; set; }
        public decimal EarnedFees { get; set; }
        public decimal CurrentBalance { get; set; }
    }
}
