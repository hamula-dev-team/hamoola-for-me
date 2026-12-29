using Hamoola.Modules.Finance.Domain.Escrow;
using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Providers;
using Hamoola.Modules.Finance.Domain.SecurityDeposits;
using Hamoola.Modules.Finance.Domain.Transfers;
using Hamoola.Modules.Finance.Domain.Treasury;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Abstractions;

internal interface IFinanceDbContext
{
    DbSet<Wallet> Wallets { get; }
    DbSet<LedgerAccount> LedgerAccounts { get; }
    DbSet<LedgerCommit> LedgerCommits { get; }
    DbSet<LedgerEntry> LedgerEntries { get; }
    DbSet<EscrowOperation> EscrowOperations { get; }
    DbSet<EscrowDispositionOperation> EscrowDispositionOperations { get; }
    DbSet<EscrowDispositionAllocation> EscrowDispositionAllocations { get; }
    DbSet<CompensationSaga> CompensationSagas { get; }
    DbSet<SagaExecutionAttempt> SagaExecutionAttempts { get; }
    DbSet<FinanceOutboxMessage> OutboxMessages { get; }
    DbSet<FinancialProvider> FinancialProviders { get; }
    DbSet<FinancialProviderConfiguration> FinancialProviderConfigurations { get; }
    DbSet<PlatformFinancialAccount> PlatformFinancialAccounts { get; }
    DbSet<UserFinancialAccount> UserFinancialAccounts { get; }
    DbSet<WalletTopUpRequest> WalletTopUpRequests { get; }
    DbSet<PayoutRequest> PayoutRequests { get; }
    DbSet<TreasuryReconciliationSnapshot> TreasuryReconciliationSnapshots { get; }
    DbSet<SecurityDepositPolicy> SecurityDepositPolicies { get; }
    DbSet<SecurityDepositUserOverride> SecurityDepositUserOverrides { get; }
    DbSet<SecurityDepositCase> SecurityDepositCases { get; }

    Task ReloadAsync<TEntity>(TEntity entity, CancellationToken cancellationToken = default) where TEntity : class;
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

internal interface ILedgerSequenceGenerator
{
    Task<long> NextSequenceAsync(CancellationToken ct = default);
}

internal interface IFinanceTransactionRunner
{
    Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> action, CancellationToken ct = default);
    Task LockWalletsAsync(IReadOnlyCollection<Guid> walletIds, CancellationToken ct = default);
    Task InsertWalletIfAbsentAsync(Wallet wallet, CancellationToken ct = default);
    Task InsertWalletLedgerAccountIfAbsentAsync(LedgerAccount account, CancellationToken ct = default);
}
