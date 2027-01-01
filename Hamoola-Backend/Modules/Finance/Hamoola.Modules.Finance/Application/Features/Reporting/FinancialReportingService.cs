using System.Security.Cryptography;
using System.Text;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.Providers;
using Hamoola.Modules.Finance.Domain.Transfers;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.Reporting;

/// <summary>
/// Read-only enterprise financial reporting engine producing per-user statements,
/// per-sub-account statements (e.g. a single e-wallet or bank), multi-currency trial balances,
/// unified top-up/payout settlement reports, and escrow aging snapshots.
/// </summary>
internal sealed class FinancialReportingService(
    IFinanceDbContext db,
    ICurrentActorContext actor,
    IAccountDisplayReader accountDisplayReader,
    TimeProvider timeProvider)
{
    private static readonly string[] SupportedReportCurrencies = ["YER", "SAR", "USD"];

    private static readonly HashSet<string> ActiveEscrowStages = new(StringComparer.Ordinal)
    {
        "PublishPreHold",
        "ActiveEscrowHeld",
        "CompensationPending",
        "DispositionPending",
        "DispositionProcessing",
    };

    public async Task<Result<UserAccountStatementDto>> GetUserStatementAsync(
        UserStatementQuery query,
        bool allowSelfAccess,
        CancellationToken ct = default)
    {
        var guard = allowSelfAccess
            ? EnsureSelfOrFinanceAdmin(query.OwnerAccountId)
            : EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<UserAccountStatementDto>.Failure(guard.Error!);

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(query.CurrencyCode);
        if (normalizedCurrency is null)
        {
            return Result<UserAccountStatementDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (query.FromUtc.HasValue && query.ToUtc.HasValue && query.FromUtc.Value > query.ToUtc.Value)
        {
            return Result<UserAccountStatementDto>.Failure(
                new DomainError("Finance.Reports.InvalidDateRange", ErrorKind.Validation));
        }

        var ownerSummaries = await accountDisplayReader.GetAccountSummariesAsync([query.OwnerAccountId], ct);
        ownerSummaries.TryGetValue(query.OwnerAccountId, out var ownerSummary);

        var userAccounts = await db.UserFinancialAccounts
            .AsNoTracking()
            .Where(a => a.OwnerAccountId == query.OwnerAccountId)
            .OrderByDescending(a => a.IsDefaultForPayout)
            .ThenByDescending(a => a.IsDefaultForTopup)
            .ThenByDescending(a => a.CreatedAtUtc)
            .ToListAsync(ct);

        var userProviderIds = userAccounts.Select(a => a.FinancialProviderId).ToList();
        var wallet = await db.Wallets
            .AsNoTracking()
            .FirstOrDefaultAsync(w => w.OwnerAccountId == query.OwnerAccountId && w.CurrencyCode == normalizedCurrency, ct);

        var topUps = await db.WalletTopUpRequests
            .AsNoTracking()
            .Where(t => t.OwnerAccountId == query.OwnerAccountId && t.CurrencyCode == normalizedCurrency)
            .OrderByDescending(t => t.CreatedAtUtc)
            .ToListAsync(ct);

        var payouts = await db.PayoutRequests
            .AsNoTracking()
            .Where(p => p.OwnerAccountId == query.OwnerAccountId && p.CurrencyCode == normalizedCurrency)
            .OrderByDescending(p => p.CreatedAtUtc)
            .ToListAsync(ct);

        var allProviderIds = userProviderIds
            .Concat(topUps.Select(t => t.FinancialProviderId))
            .Concat(payouts.Select(p => p.FinancialProviderId))
            .Concat(query.FinancialProviderId.HasValue ? [query.FinancialProviderId.Value] : [])
            .Distinct()
            .ToList();

        var providersById = allProviderIds.Count == 0
            ? new Dictionary<Guid, FinancialProvider>()
            : await db.FinancialProviders
                .AsNoTracking()
                .Where(p => allProviderIds.Contains(p.ProviderId))
                .ToDictionaryAsync(p => p.ProviderId, ct);

        var platIds = topUps.Select(t => t.PlatformFinancialAccountId)
            .Concat(payouts.Where(p => p.PlatformFinancialAccountId.HasValue).Select(p => p.PlatformFinancialAccountId!.Value))
            .Distinct()
            .ToList();

        var platById = platIds.Count == 0
            ? new Dictionary<Guid, PlatformFinancialAccount>()
            : await db.PlatformFinancialAccounts
                .AsNoTracking()
                .Where(p => platIds.Contains(p.PlatformAccountId))
                .ToDictionaryAsync(p => p.PlatformAccountId, ct);

        // Validate optional sub-account filter belongs to this owner
        UserFinancialAccount? selectedAccountEntity = null;
        if (query.UserFinancialAccountId.HasValue)
        {
            selectedAccountEntity = userAccounts.FirstOrDefault(a => a.UserFinancialAccountId == query.UserFinancialAccountId.Value);
            if (selectedAccountEntity is null)
            {
                return Result<UserAccountStatementDto>.Failure(
                    new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
            }
        }

        FinancialProvider? selectedProviderEntity = null;
        if (query.FinancialProviderId.HasValue)
        {
            providersById.TryGetValue(query.FinancialProviderId.Value, out selectedProviderEntity);
        }

        var availableAccountDtos = userAccounts.Select(a =>
        {
            providersById.TryGetValue(a.FinancialProviderId, out var prov);
            return MapUserAccountOption(a, prov, query.IncludeFullAccountNumbers);
        }).ToList();

        var selectedAccountDto = selectedAccountEntity is not null
            ? MapUserAccountOption(
                selectedAccountEntity,
                providersById.GetValueOrDefault(selectedAccountEntity.FinancialProviderId),
                query.IncludeFullAccountNumbers)
            : null;

        var topUpsById = topUps.ToDictionary(t => t.TopupRequestId);
        var payoutsById = payouts.ToDictionary(p => p.PayoutRequestId);
        var userAccountsById = userAccounts.ToDictionary(a => a.UserFinancialAccountId);

        // Gather wallet ledger entries (chronological for accurate running balance)
        var rawEntries = wallet is null
            ? []
            : await (
                from e in db.LedgerEntries.AsNoTracking()
                join c in db.LedgerCommits.AsNoTracking() on e.LedgerCommitId equals c.LedgerCommitId
                where e.WalletId == wallet.WalletId
                orderby c.PostedSequence ascending, e.LineNumber ascending
                select new { Entry = e, Commit = c })
                .ToListAsync(ct);

        // Use ONLY Available-bucket entries for the customer's Available running balance so
        // PayoutSettled (which debits Held, not Available) never double-subtracts a payout!
        // When a PayoutHold corresponds to a Disbursed payout, enrich its label & status.
        var effectiveEntries = rawEntries
            .Where(x => x.Entry.BalanceBucket == "Available")
            .ToList();

        var filterScope = selectedAccountEntity is not null
            ? "SpecificAccount"
            : query.FinancialProviderId.HasValue
                ? "SpecificProvider"
                : "AllAccounts";

        decimal openingBeforePeriod = 0m;
        decimal runningBalance = 0m;
        decimal periodInflow = 0m;
        decimal periodOutflow = 0m;
        decimal channelTopUpTotal = 0m;
        decimal channelPayoutTotal = 0m;

        var statementLines = new List<UserStatementLineDto>(effectiveEntries.Count);

        foreach (var row in effectiveEntries)
        {
            var isCredit = row.Entry.EntrySide == "Credit";
            var signed = isCredit ? row.Entry.Amount : -row.Entry.Amount;

            // Resolve linked transfer/channel context
            WalletTopUpRequest? topUp = null;
            PayoutRequest? payout = null;
            if (row.Commit.SourceOperationType is "WalletTopUpRequest" or "WalletTopUp")
                topUpsById.TryGetValue(row.Commit.SourceOperationId, out topUp);
            else if (row.Commit.SourceOperationType == "PayoutRequest")
                payoutsById.TryGetValue(row.Commit.SourceOperationId, out payout);

            // Apply sub-account or provider filter BEFORE accumulating running balance for channel statements
            if (selectedAccountEntity is not null)
            {
                var matchesSub = (topUp is not null && topUp.UserFinancialAccountId == selectedAccountEntity.UserFinancialAccountId)
                    || (payout is not null && payout.UserFinancialAccountId == selectedAccountEntity.UserFinancialAccountId);
                if (!matchesSub) continue;
            }
            else if (query.FinancialProviderId.HasValue)
            {
                var matchesProv = (topUp is not null && topUp.FinancialProviderId == query.FinancialProviderId.Value)
                    || (payout is not null && payout.FinancialProviderId == query.FinancialProviderId.Value);
                if (!matchesProv) continue;
            }

            if (query.FromUtc.HasValue && row.Commit.PostedAtUtc < query.FromUtc.Value)
            {
                openingBeforePeriod += signed;
                runningBalance += signed;
                continue;
            }

            runningBalance += signed;

            if (query.ToUtc.HasValue && row.Commit.PostedAtUtc > query.ToUtc.Value) continue;

            var movementKind = ClassifyUserMovementKind(row.Commit.CommitType, row.Commit.SourceOperationType);
            if (!string.IsNullOrWhiteSpace(query.MovementKind)
                && !string.Equals(query.MovementKind, "All", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(query.MovementKind, movementKind, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (isCredit) periodInflow += row.Entry.Amount;
            else periodOutflow += row.Entry.Amount;

            if (topUp is not null && isCredit) channelTopUpTotal += row.Entry.Amount;
            if (payout is not null && !isCredit) channelPayoutTotal += row.Entry.Amount;

            var (titleAr, titleEn, statusAr, statusEn) = ResolveUserLineLabels(row.Commit.CommitType, row.Commit.SourceOperationType, isCredit);
            if (payout is not null && row.Commit.CommitType == "PayoutHold")
            {
                if (payout.PayoutStatus == "Disbursed")
                {
                    titleAr = "صرف طلب سحب مكتمل";
                    titleEn = "Disbursed Payout Request";
                    statusAr = "مصروف";
                    statusEn = "Disbursed";
                }
                else if (payout.PayoutStatus is "Rejected" or "Failed")
                {
                    titleAr = "حجز طلب سحب (تم إرجاعه)";
                    titleEn = "Payout Request Hold (Returned)";
                    statusAr = payout.PayoutStatus == "Rejected" ? "مرفوض" : "فشل";
                    statusEn = payout.PayoutStatus;
                }
            }

            FinancialProvider? lineProv = null;
            UserFinancialAccount? lineUserAcc = null;
            PlatformFinancialAccount? linePlatAcc = null;
            string? extRef = null;

            if (topUp is not null)
            {
                lineProv = providersById.GetValueOrDefault(topUp.FinancialProviderId);
                if (topUp.UserFinancialAccountId.HasValue)
                    lineUserAcc = userAccountsById.GetValueOrDefault(topUp.UserFinancialAccountId.Value);
                linePlatAcc = platById.GetValueOrDefault(topUp.PlatformFinancialAccountId);
                extRef = topUp.ExternalReferenceNumber;
            }
            else if (payout is not null)
            {
                lineProv = providersById.GetValueOrDefault(payout.FinancialProviderId);
                lineUserAcc = userAccountsById.GetValueOrDefault(payout.UserFinancialAccountId);
                if (payout.PlatformFinancialAccountId.HasValue)
                    linePlatAcc = platById.GetValueOrDefault(payout.PlatformFinancialAccountId.Value);
                extRef = payout.ExternalPayoutReference;
            }

            var userAccIdentifier = lineUserAcc is not null
                ? FormatIdentifier(lineUserAcc.AccountNumberOrIdentifier, query.IncludeFullAccountNumbers)
                : null;
            var userAccDisplay = lineUserAcc?.AccountAliasName?.Trim() ?? lineProv?.NameAr;

            statementLines.Add(new UserStatementLineDto(
                LedgerEntryId: row.Entry.LedgerEntryId,
                LedgerCommitId: row.Commit.LedgerCommitId,
                CommitReference: row.Commit.CommitReference,
                FriendlyOperationCode: BuildFriendlyOpCode(row.Commit.SourceOperationType, row.Commit.SourceOperationId),
                MovementKind: movementKind,
                Direction: isCredit ? "Inflow" : "Outflow",
                TitleAr: titleAr,
                TitleEn: titleEn,
                UserAccountDisplayName: userAccDisplay,
                UserAccountIdentifier: userAccIdentifier,
                ProviderCode: lineProv?.ProviderCode,
                ProviderNameAr: lineProv?.NameAr,
                ProviderNameEn: lineProv?.NameEn,
                TreasuryAccountShortNameAr: linePlatAcc is not null ? ShortenTreasuryName(linePlatAcc.AccountDisplayNameAr, lineProv?.NameAr) : null,
                TreasuryAccountShortNameEn: linePlatAcc is not null ? ShortenTreasuryName(linePlatAcc.AccountDisplayNameEn, lineProv?.NameEn) : null,
                ExternalReference: extRef,
                Amount: row.Entry.Amount,
                RunningBalance: runningBalance,
                CurrencyCode: normalizedCurrency,
                StatusLabelAr: statusAr,
                StatusLabelEn: statusEn,
                Memo: row.Commit.Notes,
                PostedAtUtc: row.Commit.PostedAtUtc));
        }

        statementLines.Reverse();

        // Non-posted requests (Pending / ApprovedProcessing / Rejected / Failed) kept in a dedicated section
        var pendingDtos = new List<PendingTransferRequestSummaryDto>();
        foreach (var t in topUps)
        {
            if (t.TopupStatus == "ApprovedCredited") continue;
            if (query.FromUtc.HasValue && t.CreatedAtUtc < query.FromUtc.Value) continue;
            if (query.ToUtc.HasValue && t.CreatedAtUtc > query.ToUtc.Value) continue;
            if (selectedAccountEntity is not null && t.UserFinancialAccountId != selectedAccountEntity.UserFinancialAccountId) continue;
            if (query.FinancialProviderId.HasValue && t.FinancialProviderId != query.FinancialProviderId.Value) continue;

            var prov = providersById.GetValueOrDefault(t.FinancialProviderId);
            var uAcc = t.UserFinancialAccountId.HasValue ? userAccountsById.GetValueOrDefault(t.UserFinancialAccountId.Value) : null;
            pendingDtos.Add(new PendingTransferRequestSummaryDto(
                RequestId: t.TopupRequestId,
                FriendlyCode: $"TOP-{SuffixHex(t.TopupRequestId)}",
                RequestKind: "TopUp",
                Status: t.TopupStatus,
                Amount: t.Amount,
                FeeAmount: 0m,
                CurrencyCode: t.CurrencyCode,
                ProviderNameAr: prov?.NameAr ?? "—",
                ProviderNameEn: prov?.NameEn ?? "—",
                UserAccountIdentifier: uAcc is not null ? FormatIdentifier(uAcc.AccountNumberOrIdentifier, query.IncludeFullAccountNumbers) : null,
                ExternalReference: t.ExternalReferenceNumber,
                Notes: t.ReviewNotes ?? t.UserNotes,
                CreatedAtUtc: t.CreatedAtUtc));
        }

        foreach (var p in payouts)
        {
            if (p.PayoutStatus == "Disbursed") continue;
            if (query.FromUtc.HasValue && p.CreatedAtUtc < query.FromUtc.Value) continue;
            if (query.ToUtc.HasValue && p.CreatedAtUtc > query.ToUtc.Value) continue;
            if (selectedAccountEntity is not null && p.UserFinancialAccountId != selectedAccountEntity.UserFinancialAccountId) continue;
            if (query.FinancialProviderId.HasValue && p.FinancialProviderId != query.FinancialProviderId.Value) continue;

            var prov = providersById.GetValueOrDefault(p.FinancialProviderId);
            var uAcc = userAccountsById.GetValueOrDefault(p.UserFinancialAccountId);
            pendingDtos.Add(new PendingTransferRequestSummaryDto(
                RequestId: p.PayoutRequestId,
                FriendlyCode: $"PAY-{SuffixHex(p.PayoutRequestId)}",
                RequestKind: "Payout",
                Status: p.PayoutStatus,
                Amount: p.RequestedAmount,
                FeeAmount: p.ProviderFeeAmount,
                CurrencyCode: p.CurrencyCode,
                ProviderNameAr: prov?.NameAr ?? "—",
                ProviderNameEn: prov?.NameEn ?? "—",
                UserAccountIdentifier: uAcc is not null ? FormatIdentifier(uAcc.AccountNumberOrIdentifier, query.IncludeFullAccountNumbers) : null,
                ExternalReference: p.ExternalPayoutReference,
                Notes: p.ReviewNotes,
                CreatedAtUtc: p.CreatedAtUtc));
        }

        pendingDtos = pendingDtos.OrderByDescending(x => x.CreatedAtUtc).ToList();

        var nowUtc = timeProvider.GetUtcNow();
        var closingAvail = filterScope == "AllAccounts"
            ? (wallet?.AvailableBalance ?? 0m)
            : runningBalance;
        var closingHeld = filterScope == "AllAccounts"
            ? (wallet?.HeldBalance ?? 0m)
            : 0m;
        var stmtRef = $"STMT-{nowUtc:yyyyMMdd}-{SuffixHex(Guid.CreateVersion7())}";
        var hash = ComputeIntegrityHash($"{stmtRef}|{query.OwnerAccountId:N}|{normalizedCurrency}|{openingBeforePeriod}|{periodInflow}|{periodOutflow}|{closingAvail}|{statementLines.Count}");

        return Result<UserAccountStatementDto>.Success(new UserAccountStatementDto(
            StatementReference: stmtRef,
            IntegrityHash: hash,
            GeneratedAtUtc: nowUtc,
            OwnerAccountId: query.OwnerAccountId,
            OwnerDisplayName: ownerSummary?.DisplayName ?? query.OwnerAccountId.ToString("N")[^6..],
            OwnerRoleLabel: ownerSummary?.RoleLabel,
            CurrencyCode: normalizedCurrency,
            FromUtc: query.FromUtc,
            ToUtc: query.ToUtc,
            FilterScope: filterScope,
            SelectedAccount: selectedAccountDto,
            SelectedProviderCode: selectedProviderEntity?.ProviderCode,
            SelectedProviderNameAr: selectedProviderEntity?.NameAr,
            SelectedProviderNameEn: selectedProviderEntity?.NameEn,
            OpeningBalanceBeforePeriod: openingBeforePeriod,
            PeriodInflowTotal: periodInflow,
            PeriodOutflowTotal: periodOutflow,
            ClosingAvailableBalance: closingAvail,
            ClosingHeldBalance: closingHeld,
            ChannelTopUpTotal: channelTopUpTotal,
            ChannelPayoutTotal: channelPayoutTotal,
            ChannelNetFlow: channelTopUpTotal - channelPayoutTotal,
            TotalLinesCount: statementLines.Count,
            Lines: statementLines,
            PendingOrRejectedRequests: pendingDtos,
            AvailableAccounts: availableAccountDtos));
    }

    public async Task<Result<MultiCurrencyTrialBalanceDto>> GetMultiCurrencyTrialBalanceAsync(CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<MultiCurrencyTrialBalanceDto>.Failure(guard.Error!);

        var nowUtc = timeProvider.GetUtcNow();
        var currencies = new List<CurrencyTrialBalanceDto>(SupportedReportCurrencies.Length);

        var allPlatformAccounts = await db.PlatformFinancialAccounts.AsNoTracking().ToListAsync(ct);
        var providerIds = allPlatformAccounts.Select(a => a.FinancialProviderId).Distinct().ToList();
        var providersById = providerIds.Count == 0
            ? new Dictionary<Guid, FinancialProvider>()
            : await db.FinancialProviders.AsNoTracking()
                .Where(p => providerIds.Contains(p.ProviderId))
                .ToDictionaryAsync(p => p.ProviderId, ct);

        foreach (var curr in SupportedReportCurrencies)
        {
            var entrySums = await db.LedgerEntries
                .AsNoTracking()
                .Where(e => e.CurrencyCode == curr)
                .GroupBy(e => new { e.LedgerAccountId, e.EntrySide })
                .Select(g => new { g.Key.LedgerAccountId, g.Key.EntrySide, Total = g.Sum(x => x.Amount) })
                .ToListAsync(ct);

            var ledgerAccounts = await db.LedgerAccounts
                .AsNoTracking()
                .Where(a => a.CurrencyCode == curr)
                .ToDictionaryAsync(a => a.LedgerAccountId, ct);

            var platByLedgerId = allPlatformAccounts
                .Where(a => a.CurrencyCode == curr)
                .GroupBy(a => a.LinkedLedgerAccountId)
                .ToDictionary(g => g.Key, g => g.First());

            var netDebitByAcc = new Dictionary<Guid, decimal>();
            foreach (var s in entrySums)
            {
                var signed = s.EntrySide == "Debit" ? s.Total : -s.Total;
                netDebitByAcc[s.LedgerAccountId] = netDebitByAcc.GetValueOrDefault(s.LedgerAccountId) + signed;
            }

            decimal totalDebits = 0m;
            decimal totalCredits = 0m;
            decimal treasuryLiquidity = 0m;
            decimal customerLiab = 0m;
            decimal revenue = 0m;
            decimal equity = 0m;
            decimal expenses = 0m;

            var lines = new List<TrialBalanceLineDto>();

            foreach (var (accId, netDebit) in netDebitByAcc)
            {
                if (netDebit == 0m) continue;
                ledgerAccounts.TryGetValue(accId, out var la);
                var accCode = la?.AccountCode ?? accId.ToString("N")[^6..];
                var debitCol = netDebit > 0m ? netDebit : 0m;
                var creditCol = netDebit < 0m ? Math.Abs(netDebit) : 0m;

                totalDebits += debitCol;
                totalCredits += creditCol;

                string group;
                string labelAr;
                string labelEn;
                string? provCode = null;
                string? provCat = null;
                string? provLogo = null;

                if (platByLedgerId.TryGetValue(accId, out var plat))
                {
                    var prov = providersById.GetValueOrDefault(plat.FinancialProviderId);
                    group = "Asset";
                    labelAr = ShortenTreasuryName(plat.AccountDisplayNameAr, prov?.NameAr);
                    labelEn = ShortenTreasuryName(plat.AccountDisplayNameEn, prov?.NameEn);
                    provCode = prov?.ProviderCode;
                    provCat = prov?.ProviderCategory;
                    provLogo = prov?.LogoUrl;
                    treasuryLiquidity += netDebit;
                }
                else if (la?.AccountType == "Wallet")
                {
                    group = "Liability";
                    labelAr = "التزامات محافظ المستخدمين";
                    labelEn = "Customer Wallet Liabilities";
                    customerLiab += -netDebit;
                }
                else if (string.Equals(accCode, DoubleEntryLedgerService.PlatformFeeRevenueCode, StringComparison.OrdinalIgnoreCase))
                {
                    group = "Revenue";
                    labelAr = "إيرادات العمولات والرسوم";
                    labelEn = "Platform Commissions & Fees Revenue";
                    revenue += -netDebit;
                }
                else if (string.Equals(accCode, DoubleEntryLedgerService.PlatformTreasuryEquityCode, StringComparison.OrdinalIgnoreCase))
                {
                    group = "Equity";
                    labelAr = "رأس المال وتغذية الخزينة";
                    labelEn = "Treasury Capital & Equity";
                    equity += -netDebit;
                }
                else if (string.Equals(accCode, DoubleEntryLedgerService.TreasuryTransferFeeExpenseCode, StringComparison.OrdinalIgnoreCase))
                {
                    group = "Expense";
                    labelAr = "مصروفات التحويل بين الحسابات";
                    labelEn = "Inter-Account Transfer Fee Expenses";
                    expenses += netDebit;
                }
                else if (la?.AccountName?.Contains("Adjustment Offset", StringComparison.OrdinalIgnoreCase) == true
                    || accCode.Contains("ADJ", StringComparison.OrdinalIgnoreCase)
                    || accCode.Contains("OFFSET", StringComparison.OrdinalIgnoreCase))
                {
                    group = "Equity";
                    labelAr = "أرصدة افتتاحية وتسويات النظام";
                    labelEn = "Opening Balances & System Adjustments";
                    equity += -netDebit;
                }
                else
                {
                    group = la?.NormalBalance == "Debit" ? "Asset" : "Equity";
                    labelAr = la?.AccountName ?? accCode;
                    labelEn = la?.AccountName ?? accCode;
                }

                lines.Add(new TrialBalanceLineDto(
                    AccountGroup: group,
                    AccountCode: accCode,
                    LabelAr: labelAr,
                    LabelEn: labelEn,
                    ProviderCode: provCode,
                    ProviderCategory: provCat,
                    ProviderLogoUrl: provLogo,
                    DebitBalance: debitCol,
                    CreditBalance: creditCol));
            }

            // Consolidate individual customer wallet rows into one clean Liability line for executive readability
            var nonWalletLines = lines.Where(l => l.AccountGroup != "Liability").ToList();
            var walletDebitSum = lines.Where(l => l.AccountGroup == "Liability").Sum(l => l.DebitBalance);
            var walletCreditSum = lines.Where(l => l.AccountGroup == "Liability").Sum(l => l.CreditBalance);
            if (walletDebitSum > 0m || walletCreditSum > 0m)
            {
                var netWalletLiability = walletCreditSum - walletDebitSum;
                nonWalletLines.Add(new TrialBalanceLineDto(
                    AccountGroup: "Liability",
                    AccountCode: "SYS:WALLETS:ALL",
                    LabelAr: "محافظ العملاء وودائع الالتزام",
                    LabelEn: "Customer Wallets & Escrow Liabilities",
                    ProviderCode: null,
                    ProviderCategory: null,
                    ProviderLogoUrl: null,
                    DebitBalance: netWalletLiability < 0m ? Math.Abs(netWalletLiability) : 0m,
                    CreditBalance: netWalletLiability > 0m ? netWalletLiability : 0m));
            }

            var walletTotals = await db.Wallets
                .AsNoTracking()
                .Where(w => w.CurrencyCode == curr && w.WalletStatus != "Closed")
                .GroupBy(_ => 1)
                .Select(g => new { Avail = g.Sum(x => x.AvailableBalance), Held = g.Sum(x => x.HeldBalance) })
                .FirstOrDefaultAsync(ct);

            var avail = walletTotals?.Avail ?? 0m;
            var held = walletTotals?.Held ?? 0m;
            var totalLiab = avail + held;
            var netSurplus = treasuryLiquidity - totalLiab;
            var coverage = totalLiab <= 0m
                ? (treasuryLiquidity >= 0m ? 100m : 0m)
                : decimal.Round((treasuryLiquidity / totalLiab) * 100m, 1, MidpointRounding.AwayFromZero);

            var variance = totalDebits - totalCredits;
            var solvency = treasuryLiquidity < 0m
                ? "NegativeAccountAlert"
                : treasuryLiquidity >= totalLiab
                    ? "FullyCovered"
                    : "NeedsFunding";

            currencies.Add(new CurrencyTrialBalanceDto(
                CurrencyCode: curr,
                TotalDebits: totalDebits,
                TotalCredits: totalCredits,
                Variance: variance,
                IsBalanced: variance == 0m,
                TotalTreasuryLiquidity: treasuryLiquidity,
                TotalCustomerAvailable: avail,
                TotalCustomerHeld: held,
                TotalCustomerLiabilities: totalLiab,
                TotalEarnedRevenue: revenue,
                TotalEquityCapital: equity,
                TotalExpenses: expenses,
                NetSurplusOrDeficit: netSurplus,
                CoveragePercent: coverage,
                SolvencyStatus: solvency,
                Lines: nonWalletLines
                    .OrderBy(l => GroupOrder(l.AccountGroup))
                    .ThenByDescending(l => l.DebitBalance + l.CreditBalance)
                    .ToList()));
        }

        var reportRef = $"TB-{nowUtc:yyyyMMdd}-{SuffixHex(Guid.CreateVersion7())}";
        var hash = ComputeIntegrityHash($"{reportRef}|{string.Join(",", currencies.Select(c => $"{c.CurrencyCode}:{c.TotalDebits}:{c.TotalCredits}"))}");

        return Result<MultiCurrencyTrialBalanceDto>.Success(new MultiCurrencyTrialBalanceDto(
            ReportReference: reportRef,
            IntegrityHash: hash,
            AsOfUtc: nowUtc,
            Currencies: currencies));
    }

    public async Task<Result<SettlementsReportDto>> GetSettlementsReportAsync(
        string currencyCode,
        DateTimeOffset? fromUtc,
        DateTimeOffset? toUtc,
        string? kindFilter,
        string? roleGroupFilter,
        Guid? providerId,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<SettlementsReportDto>.Failure(guard.Error!);

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<SettlementsReportDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var effectiveTo = toUtc ?? nowUtc;
        var effectiveFrom = fromUtc ?? effectiveTo.AddDays(-30);
        if (effectiveFrom > effectiveTo) (effectiveFrom, effectiveTo) = (effectiveTo, effectiveFrom);

        var includeTopUps = string.IsNullOrWhiteSpace(kindFilter)
            || string.Equals(kindFilter, "All", StringComparison.OrdinalIgnoreCase)
            || string.Equals(kindFilter, "TopUp", StringComparison.OrdinalIgnoreCase);
        var includePayouts = string.IsNullOrWhiteSpace(kindFilter)
            || string.Equals(kindFilter, "All", StringComparison.OrdinalIgnoreCase)
            || string.Equals(kindFilter, "Payout", StringComparison.OrdinalIgnoreCase);

        var topUps = !includeTopUps
            ? []
            : await db.WalletTopUpRequests.AsNoTracking()
                .Where(t => t.CurrencyCode == normalizedCurrency
                    && t.CreatedAtUtc >= effectiveFrom && t.CreatedAtUtc <= effectiveTo
                    && (!providerId.HasValue || t.FinancialProviderId == providerId.Value))
                .OrderByDescending(t => t.CreatedAtUtc)
                .Take(500)
                .ToListAsync(ct);

        var payouts = !includePayouts
            ? []
            : await db.PayoutRequests.AsNoTracking()
                .Where(p => p.CurrencyCode == normalizedCurrency
                    && p.CreatedAtUtc >= effectiveFrom && p.CreatedAtUtc <= effectiveTo
                    && (!providerId.HasValue || p.FinancialProviderId == providerId.Value))
                .OrderByDescending(p => p.CreatedAtUtc)
                .Take(500)
                .ToListAsync(ct);

        var ownerAndReviewerIds = topUps.Select(t => t.OwnerAccountId)
            .Concat(topUps.Where(t => t.ReviewedByFinanceAdminUserId.HasValue).Select(t => t.ReviewedByFinanceAdminUserId!.Value))
            .Concat(payouts.Select(p => p.OwnerAccountId))
            .Concat(payouts.Where(p => p.ReviewedByFinanceAdminUserId.HasValue).Select(p => p.ReviewedByFinanceAdminUserId!.Value))
            .Distinct()
            .ToList();

        var summaries = ownerAndReviewerIds.Count == 0
            ? new Dictionary<Guid, AccountDisplaySummary>()
            : await accountDisplayReader.GetAccountSummariesAsync(ownerAndReviewerIds, ct);

        var provIds = topUps.Select(t => t.FinancialProviderId).Concat(payouts.Select(p => p.FinancialProviderId)).Distinct().ToList();
        var providers = provIds.Count == 0
            ? new Dictionary<Guid, FinancialProvider>()
            : await db.FinancialProviders.AsNoTracking().Where(p => provIds.Contains(p.ProviderId)).ToDictionaryAsync(p => p.ProviderId, ct);

        var platIds = topUps.Select(t => t.PlatformFinancialAccountId)
            .Concat(payouts.Where(p => p.PlatformFinancialAccountId.HasValue).Select(p => p.PlatformFinancialAccountId!.Value))
            .Distinct()
            .ToList();
        var plats = platIds.Count == 0
            ? new Dictionary<Guid, PlatformFinancialAccount>()
            : await db.PlatformFinancialAccounts.AsNoTracking().Where(p => platIds.Contains(p.PlatformAccountId)).ToDictionaryAsync(p => p.PlatformAccountId, ct);

        var userAccIds = topUps.Where(t => t.UserFinancialAccountId.HasValue).Select(t => t.UserFinancialAccountId!.Value)
            .Concat(payouts.Select(p => p.UserFinancialAccountId))
            .Distinct()
            .ToList();
        var userAccs = userAccIds.Count == 0
            ? new Dictionary<Guid, UserFinancialAccount>()
            : await db.UserFinancialAccounts.AsNoTracking().Where(a => userAccIds.Contains(a.UserFinancialAccountId)).ToDictionaryAsync(a => a.UserFinancialAccountId, ct);

        var rows = new List<SettlementReportRowDto>(topUps.Count + payouts.Count);

        foreach (var t in topUps)
        {
            summaries.TryGetValue(t.OwnerAccountId, out var owner);
            if (!MatchesRoleGroup(owner?.RoleLabel, roleGroupFilter)) continue;

            var prov = providers.GetValueOrDefault(t.FinancialProviderId);
            var plat = plats.GetValueOrDefault(t.PlatformFinancialAccountId);
            var uAcc = t.UserFinancialAccountId.HasValue ? userAccs.GetValueOrDefault(t.UserFinancialAccountId.Value) : null;
            var reviewer = t.ReviewedByFinanceAdminUserId.HasValue ? summaries.GetValueOrDefault(t.ReviewedByFinanceAdminUserId.Value) : null;
            double? mins = t.ReviewedAtUtc.HasValue ? Math.Round((t.ReviewedAtUtc.Value - t.CreatedAtUtc).TotalMinutes, 1) : null;

            rows.Add(new SettlementReportRowDto(
                RequestId: t.TopupRequestId,
                FriendlyCode: $"TOP-{SuffixHex(t.TopupRequestId)}",
                Kind: "TopUp",
                Status: t.TopupStatus,
                OwnerAccountId: t.OwnerAccountId,
                OwnerDisplayName: owner?.DisplayName ?? t.OwnerAccountId.ToString("N")[^6..],
                OwnerRoleLabel: owner?.RoleLabel,
                ProviderCode: prov?.ProviderCode ?? string.Empty,
                ProviderCategory: prov?.ProviderCategory ?? "Bank",
                ProviderNameAr: prov?.NameAr ?? "—",
                ProviderNameEn: prov?.NameEn ?? "—",
                ProviderLogoUrl: prov?.LogoUrl,
                UserAccountIdentifier: uAcc?.AccountNumberOrIdentifier,
                TreasuryAccountShortNameAr: plat is not null ? ShortenTreasuryName(plat.AccountDisplayNameAr, prov?.NameAr) : null,
                TreasuryAccountShortNameEn: plat is not null ? ShortenTreasuryName(plat.AccountDisplayNameEn, prov?.NameEn) : null,
                CurrencyCode: t.CurrencyCode,
                GrossAmount: t.Amount,
                FeeAmount: 0m,
                NetAmount: t.Amount,
                ExternalReference: t.ExternalReferenceNumber,
                ReviewedByName: reviewer?.DisplayName,
                ProcessingMinutes: mins,
                CreatedAtUtc: t.CreatedAtUtc,
                ReviewedAtUtc: t.ReviewedAtUtc));
        }

        foreach (var p in payouts)
        {
            summaries.TryGetValue(p.OwnerAccountId, out var owner);
            if (!MatchesRoleGroup(owner?.RoleLabel, roleGroupFilter)) continue;

            var prov = providers.GetValueOrDefault(p.FinancialProviderId);
            var plat = p.PlatformFinancialAccountId.HasValue ? plats.GetValueOrDefault(p.PlatformFinancialAccountId.Value) : null;
            var uAcc = userAccs.GetValueOrDefault(p.UserFinancialAccountId);
            var reviewer = p.ReviewedByFinanceAdminUserId.HasValue ? summaries.GetValueOrDefault(p.ReviewedByFinanceAdminUserId.Value) : null;
            double? mins = p.ReviewedAtUtc.HasValue ? Math.Round((p.ReviewedAtUtc.Value - p.CreatedAtUtc).TotalMinutes, 1) : null;

            rows.Add(new SettlementReportRowDto(
                RequestId: p.PayoutRequestId,
                FriendlyCode: $"PAY-{SuffixHex(p.PayoutRequestId)}",
                Kind: "Payout",
                Status: p.PayoutStatus,
                OwnerAccountId: p.OwnerAccountId,
                OwnerDisplayName: owner?.DisplayName ?? p.OwnerAccountId.ToString("N")[^6..],
                OwnerRoleLabel: owner?.RoleLabel,
                ProviderCode: prov?.ProviderCode ?? string.Empty,
                ProviderCategory: prov?.ProviderCategory ?? "Bank",
                ProviderNameAr: prov?.NameAr ?? "—",
                ProviderNameEn: prov?.NameEn ?? "—",
                ProviderLogoUrl: prov?.LogoUrl,
                UserAccountIdentifier: uAcc?.AccountNumberOrIdentifier,
                TreasuryAccountShortNameAr: plat is not null ? ShortenTreasuryName(plat.AccountDisplayNameAr, prov?.NameAr) : null,
                TreasuryAccountShortNameEn: plat is not null ? ShortenTreasuryName(plat.AccountDisplayNameEn, prov?.NameEn) : null,
                CurrencyCode: p.CurrencyCode,
                GrossAmount: p.RequestedAmount,
                FeeAmount: p.ProviderFeeAmount,
                NetAmount: p.NetDisbursementAmount,
                ExternalReference: p.ExternalPayoutReference,
                ReviewedByName: reviewer?.DisplayName,
                ProcessingMinutes: mins,
                CreatedAtUtc: p.CreatedAtUtc,
                ReviewedAtUtc: p.ReviewedAtUtc));
        }

        rows = rows.OrderByDescending(r => r.CreatedAtUtc).ToList();

        var topUpApprovedTotal = rows.Where(r => r.Kind == "TopUp" && r.Status == "ApprovedCredited").Sum(r => r.GrossAmount);
        var payoutDisbursedTotal = rows.Where(r => r.Kind == "Payout" && r.Status == "Disbursed").Sum(r => r.NetAmount);
        var totalFees = rows.Where(r => r.Kind == "Payout" && r.Status == "Disbursed").Sum(r => r.FeeAmount);
        var pendingCount = rows.Count(r => r.Status is "PendingFinanceReview" or "PendingPayment" or "ApprovedProcessing");
        var rejectedOrFailedCount = rows.Count(r => r.Status is "Rejected" or "Failed");

        var reportRef = $"SET-{nowUtc:yyyyMMdd}-{SuffixHex(Guid.CreateVersion7())}";
        var hash = ComputeIntegrityHash($"{reportRef}|{normalizedCurrency}|{topUpApprovedTotal}|{payoutDisbursedTotal}|{rows.Count}");

        return Result<SettlementsReportDto>.Success(new SettlementsReportDto(
            ReportReference: reportRef,
            IntegrityHash: hash,
            GeneratedAtUtc: nowUtc,
            CurrencyCode: normalizedCurrency,
            FromUtc: effectiveFrom,
            ToUtc: effectiveTo,
            KindFilter: kindFilter,
            RoleGroupFilter: roleGroupFilter,
            TopUpCount: rows.Count(r => r.Kind == "TopUp"),
            TopUpApprovedTotal: topUpApprovedTotal,
            PayoutCount: rows.Count(r => r.Kind == "Payout"),
            PayoutDisbursedTotal: payoutDisbursedTotal,
            TotalPayoutFees: totalFees,
            PendingCount: pendingCount,
            RejectedOrFailedCount: rejectedOrFailedCount,
            Rows: rows));
    }

    public async Task<Result<EscrowAgingReportDto>> GetEscrowAgingReportAsync(
        string currencyCode,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<EscrowAgingReportDto>.Failure(guard.Error!);

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<EscrowAgingReportDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var activeEscrows = await db.EscrowOperations
            .AsNoTracking()
            .Where(e => e.CurrencyCode == normalizedCurrency && ActiveEscrowStages.Contains(e.OperationStage))
            .OrderBy(e => e.HeldAtUtc ?? e.CreatedAtUtc)
            .Take(500)
            .ToListAsync(ct);

        var ownerIds = activeEscrows.Select(e => e.OwnerAccountId).Distinct().ToList();
        var owners = ownerIds.Count == 0
            ? new Dictionary<Guid, AccountDisplaySummary>()
            : await accountDisplayReader.GetAccountSummariesAsync(ownerIds, ct);

        var bucketTotals = new Dictionary<string, (int Count, decimal Amount)>(StringComparer.Ordinal)
        {
            ["0_7"] = (0, 0m),
            ["8_15"] = (0, 0m),
            ["16_30"] = (0, 0m),
            ["30_plus"] = (0, 0m),
        };

        var items = new List<EscrowAgingItemDto>(activeEscrows.Count);
        foreach (var e in activeEscrows)
        {
            var heldSince = e.HeldAtUtc ?? e.CreatedAtUtc;
            var daysOld = Math.Max(0, (int)Math.Floor((nowUtc - heldSince).TotalDays));
            var bucketKey = daysOld <= 7 ? "0_7" : daysOld <= 15 ? "8_15" : daysOld <= 30 ? "16_30" : "30_plus";

            var prev = bucketTotals[bucketKey];
            bucketTotals[bucketKey] = (prev.Count + 1, prev.Amount + e.TotalHoldAmount);

            owners.TryGetValue(e.OwnerAccountId, out var owner);
            items.Add(new EscrowAgingItemDto(
                EscrowOperationId: e.EscrowOperationId,
                FriendlyLoadCode: $"LD-{SuffixHex(e.LoadId)}",
                OwnerAccountId: e.OwnerAccountId,
                OwnerDisplayName: owner?.DisplayName ?? e.OwnerAccountId.ToString("N")[^6..],
                OwnerRoleLabel: owner?.RoleLabel,
                OperationStage: e.OperationStage,
                CurrencyCode: e.CurrencyCode,
                FreightAmount: e.FreightAmount,
                OwnerFeeAmount: e.OwnerFeeAmount,
                TotalHoldAmount: e.TotalHoldAmount,
                DaysOld: daysOld,
                BucketKey: bucketKey,
                LastFailureCode: e.LastFailureCode,
                HeldAtUtc: heldSince));
        }

        var buckets = new List<EscrowAgingBucketDto>
        {
            new("0_7", "0 – 7 أيام", "0–7 days", bucketTotals["0_7"].Count, bucketTotals["0_7"].Amount),
            new("8_15", "8 – 15 يوماً", "8–15 days", bucketTotals["8_15"].Count, bucketTotals["8_15"].Amount),
            new("16_30", "16 – 30 يوماً", "16–30 days", bucketTotals["16_30"].Count, bucketTotals["16_30"].Amount),
            new("30_plus", "أكثر من 30 يوماً", "30+ days", bucketTotals["30_plus"].Count, bucketTotals["30_plus"].Amount),
        };

        var totalHeld = items.Sum(i => i.TotalHoldAmount);
        var attentionCount = items.Count(i => i.DaysOld > 15 || i.OperationStage == "CompensationPending");
        var reportRef = $"ESC-{nowUtc:yyyyMMdd}-{SuffixHex(Guid.CreateVersion7())}";
        var hash = ComputeIntegrityHash($"{reportRef}|{normalizedCurrency}|{items.Count}|{totalHeld}");

        return Result<EscrowAgingReportDto>.Success(new EscrowAgingReportDto(
            ReportReference: reportRef,
            IntegrityHash: hash,
            AsOfUtc: nowUtc,
            CurrencyCode: normalizedCurrency,
            TotalActiveCount: items.Count,
            TotalHeldAmount: totalHeld,
            AttentionRequiredCount: attentionCount,
            Buckets: buckets,
            Items: items));
    }

    internal static string ShortenTreasuryName(string? rawName, string? fallbackProviderName)
    {
        var baseStr = (rawName ?? string.Empty).Trim();
        var cleaned = baseStr;
        string[] prefixes =
        [
            "حساب خزينة حمولة — ", "محفظة خزينة حمولة — ", "شبكة خزينة حمولة — ",
            "خزينة حمولة — ", "حساب خزينة حمولة - ", "محفظة خزينة حمولة - ",
            "Hamoola Treasury Account — ", "Hamoola Treasury Wallet — ", "Hamoola Treasury — ",
        ];
        foreach (var p in prefixes)
        {
            if (cleaned.StartsWith(p, StringComparison.OrdinalIgnoreCase))
            {
                cleaned = cleaned[p.Length..].Trim();
                break;
            }
        }
        string[] suffixes = ["(ريال يمني)", "(ريال سعودي)", "(دولار أمريكي)", "(درهم إماراتي)", "(YER)", "(SAR)", "(USD)", "(AED)"];
        foreach (var s in suffixes)
        {
            if (cleaned.EndsWith(s, StringComparison.OrdinalIgnoreCase))
            {
                cleaned = cleaned[..^s.Length].Trim();
                break;
            }
        }
        return !string.IsNullOrWhiteSpace(cleaned) ? cleaned : (fallbackProviderName ?? baseStr);
    }

    internal static string FormatIdentifier(string raw, bool full)
    {
        var trimmed = raw.Trim();
        if (full || trimmed.Length <= 6) return trimmed;
        return $"{trimmed[..3]}****{trimmed[^3..]}";
    }

    internal static string ComputeIntegrityHash(string canonicalPayload)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(canonicalPayload));
        return Convert.ToHexString(bytes)[..16];
    }

    private static string SuffixHex(Guid id) => id.ToString("N")[^6..].ToUpperInvariant();

    private static int GroupOrder(string group) => group switch
    {
        "Asset" => 1,
        "Liability" => 2,
        "Equity" => 3,
        "Revenue" => 4,
        "Expense" => 5,
        _ => 9,
    };

    private static bool MatchesRoleGroup(string? rawRole, string? filter)
    {
        if (string.IsNullOrWhiteSpace(filter) || string.Equals(filter, "All", StringComparison.OrdinalIgnoreCase))
            return true;

        var normalized = (rawRole ?? string.Empty).Trim().ToUpperInvariant();
        var f = filter.Trim().ToUpperInvariant();
        return f switch
        {
            "SHIPPER_INDIVIDUAL" or "SHIPPERINDIVIDUAL" => normalized is "SHIPPER_INDIVIDUAL" or "SHIPPERINDIVIDUAL",
            "SHIPPER_BUSINESS" or "SHIPPERBUSINESS" => normalized is "SHIPPER_BUSINESS" or "SHIPPERBUSINESS" or "SHIPPEROWNER",
            "TRANSPORT_PARTNER" or "TRANSPORTPARTNER" => normalized is "TRANSPORT_PARTNER" or "TRANSPORTPARTNER" or "PARTNER_DISPATCHER" or "PARTNERDISPATCHER",
            "INDEPENDENT_DRIVER" or "INDEPENDENTDRIVER" => normalized is "INDEPENDENT_DRIVER" or "INDEPENDENTDRIVER",
            _ => true,
        };
    }

    private static UserStatementAccountOptionDto MapUserAccountOption(
        UserFinancialAccount a,
        FinancialProvider? prov,
        bool includeFull) => new(
        UserFinancialAccountId: a.UserFinancialAccountId,
        FinancialProviderId: a.FinancialProviderId,
        ProviderCode: prov?.ProviderCode ?? string.Empty,
        ProviderCategory: prov?.ProviderCategory ?? "Bank",
        ProviderNameAr: prov?.NameAr ?? "—",
        ProviderNameEn: prov?.NameEn ?? "—",
        ProviderLogoUrl: prov?.LogoUrl,
        CurrencyCode: a.CurrencyCode,
        IdentifierType: a.IdentifierType,
        AccountAliasName: a.AccountAliasName,
        AccountHolderName: a.AccountHolderName,
        AccountNumberOrIdentifier: FormatIdentifier(a.AccountNumberOrIdentifier, includeFull),
        VerificationStatus: a.VerificationStatus,
        IsActive: a.IsActive);

    private static string ClassifyUserMovementKind(string commitType, string sourceOpType)
    {
        if (commitType == "WalletTopUp" || sourceOpType is "WalletTopUpRequest" or "WalletTopUp") return "TopUp";
        if (commitType.StartsWith("Payout", StringComparison.Ordinal) || sourceOpType == "PayoutRequest") return "Payout";
        if (commitType.Contains("Escrow", StringComparison.Ordinal) || commitType.Contains("PreHold", StringComparison.Ordinal) || sourceOpType == "EscrowOperation") return "Escrow";
        if (commitType == "Adjustment" || sourceOpType is "WalletAdjustment" or "DevOpeningBalance") return "Adjustment";
        return "Other";
    }

    private static (string Ar, string En, string StatusAr, string StatusEn) ResolveUserLineLabels(
        string commitType,
        string sourceOpType,
        bool isCredit) => (commitType, sourceOpType) switch
    {
        ("WalletTopUp", _) => ("شحن محفظة معتمد", "Approved Wallet Top-Up", "مرحّل", "Posted"),
        ("PayoutHold", _) => ("حجز مبلغ طلب سحب", "Payout Request Hold", "محجوز", "Held"),
        ("PayoutSettled", _) => ("إتمام صرف طلب سحب", "Payout Disbursed", "مصروف", "Disbursed"),
        ("PayoutReleasedBack", _) => ("إرجاع مبلغ سحب مرفوض/ملغى", "Payout Released Back", "مُرجع", "Returned"),
        ("EscrowHold", _) or ("PublishPreHold", _) => ("حجز أجرة شحنة", "Shipment Freight Hold", "محجوز", "Held"),
        ("EscrowRelease", _) or ("EscrowDisposition", _) => ("تسوية أجرة شحنة", "Shipment Freight Settlement", "مسوّى", "Settled"),
        ("EscrowCompensation", _) or ("PublishPreHoldRelease", _) => ("استرداد حجز أجرة شحنة", "Shipment Freight Hold Refund", "مسترد", "Refunded"),
        (_, "DevOpeningBalance") => ("رصيد افتتاحي", "Opening Balance", "مرحّل", "Posted"),
        ("Adjustment", _) => (isCredit ? "إضافة تسوية معتمدة" : "خصم تسوية معتمدة", isCredit ? "Credit Adjustment" : "Debit Adjustment", "مرحّل", "Posted"),
        _ => (isCredit ? "إضافة رصيد" : "خصم رصيد", isCredit ? "Wallet Credit" : "Wallet Debit", "مرحّل", "Posted"),
    };

    private static string BuildFriendlyOpCode(string sourceOpType, Guid sourceOpId)
    {
        var hex = SuffixHex(sourceOpId);
        return sourceOpType switch
        {
            "WalletTopUpRequest" or "WalletTopUp" => $"TOP-{hex}",
            "PayoutRequest" => $"PAY-{hex}",
            "EscrowOperation" => $"ESC-{hex}",
            "WalletAdjustment" => $"ADJ-{hex}",
            "TreasuryInternalTransfer" => $"TRN-{hex}",
            "TreasuryCapitalFunding" => $"FND-{hex}",
            "DevOpeningBalance" => $"OPN-{hex}",
            _ => $"OP-{hex}",
        };
    }

    private Result<Guid> EnsureFinanceAdmin()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
            return Result<Guid>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        if (!actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
            return Result<Guid>.Failure(new DomainError("Finance.Access.FinanceAdminRequired", ErrorKind.Forbidden));
        return Result<Guid>.Success(actor.ActorUserId.Value);
    }

    private Result<Guid> EnsureSelfOrFinanceAdmin(Guid targetOwnerAccountId)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
            return Result<Guid>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
            return Result<Guid>.Failure(new DomainError("Finance.Access.FleetDriverForbidden", ErrorKind.Forbidden));
        if (actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
            return Result<Guid>.Success(actor.ActorUserId.Value);
        var callerAccount = actor.AccountId ?? actor.ActorUserId.Value;
        if (callerAccount != targetOwnerAccountId)
            return Result<Guid>.Failure(new DomainError("Finance.Access.FinanceAdminRequired", ErrorKind.Forbidden));
        return Result<Guid>.Success(actor.ActorUserId.Value);
    }
}
