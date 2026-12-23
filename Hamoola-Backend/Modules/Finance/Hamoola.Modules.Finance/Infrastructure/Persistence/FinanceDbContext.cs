using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Providers;
using Hamoola.Modules.Finance.Domain.Transfers;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence;

/// <summary>Bounded Context DbContext for the <c>finance</c> PostgreSQL schema.</summary>
internal sealed class FinanceDbContext(
    DbContextOptions<FinanceDbContext> options)
    : DbContext(options), IFinanceDbContext
{
    public const string SchemaName = "finance";

    public DbSet<Wallet> Wallets => Set<Wallet>();
    public DbSet<LedgerAccount> LedgerAccounts => Set<LedgerAccount>();
    public DbSet<LedgerCommit> LedgerCommits => Set<LedgerCommit>();
    public DbSet<LedgerEntry> LedgerEntries => Set<LedgerEntry>();
    public DbSet<FinancialProvider> FinancialProviders => Set<FinancialProvider>();
    public DbSet<FinancialProviderConfiguration> FinancialProviderConfigurations => Set<FinancialProviderConfiguration>();
    public DbSet<PlatformFinancialAccount> PlatformFinancialAccounts => Set<PlatformFinancialAccount>();
    public DbSet<UserFinancialAccount> UserFinancialAccounts => Set<UserFinancialAccount>();
    public DbSet<WalletTopUpRequest> WalletTopUpRequests => Set<WalletTopUpRequest>();
    public DbSet<PayoutRequest> PayoutRequests => Set<PayoutRequest>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(SchemaName);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(FinanceDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
