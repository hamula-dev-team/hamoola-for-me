using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.Finance.APIs;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Escrow;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Application.Features.Providers;
using Hamoola.Modules.Finance.Application.Features.Reporting;
using Hamoola.Modules.Finance.Application.Features.SecurityDeposits;
using Hamoola.Modules.Finance.Application.Features.Transfers;
using Hamoola.Modules.Finance.Application.Features.Treasury;
using Hamoola.Modules.Finance.Application.Features.Wallets;
using Hamoola.Modules.Finance.Infrastructure.Identity;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
using Hamoola.Modules.Finance.Infrastructure.Workers;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Hamoola.Modules.Finance;

/// <summary>Public Composition Root entrypoints for the independent Finance module.</summary>
public static class FinanceModuleExtensions
{
    public static IServiceCollection AddFinanceModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = DatabaseConnectionResolver.Resolve(configuration)
            ?? throw new InvalidOperationException("Database:ConnectionString (or ConnectionStrings:DefaultConnection) must be configured.");

        services.AddDbContext<FinanceDbContext>(options =>
        {
            options.UseNpgsql(connectionString, npgsql =>
            {
                npgsql.MigrationsHistoryTable("__EFMigrationsHistory", FinanceDbContext.SchemaName);
            });
            options.UseSnakeCaseNamingConvention();
        });

        services.AddScoped<IFinanceDbContext>(sp =>
            sp.GetRequiredService<FinanceDbContext>());
        services.AddScoped<ILedgerSequenceGenerator, PostgresLedgerSequenceGenerator>();
        services.AddScoped<IFinanceTransactionRunner, PostgresFinanceTransactionRunner>();
        services.TryAddScoped<IAccountDisplayReader, FallbackFinanceAccountDisplayReader>();
        services.AddScoped<DoubleEntryLedgerService>();
        services.AddScoped<WalletsAndLedgerService>();
        services.AddScoped<SecurityDepositPolicyResolver>();
        services.AddScoped<SecurityDepositService>();
        services.AddScoped<FinanceProvidersService>();
        services.AddScoped<AccountProofStorageService>();
        services.AddScoped<TransferReceiptStorageService>();
        services.AddScoped<TopUpsPayoutsService>();
        services.AddScoped<TreasuryControlAndReportsService>();
        services.AddScoped<FinancialReportingService>();
        services.AddSingleton<HamoolaPdfStatementRenderer>();
        services.AddScoped<IFinanceWalletReader, FinanceWalletReader>();
        services.AddScoped<ISecurityDepositEligibilityReader, SecurityDepositEligibilityReader>();
        services.AddScoped<EscrowLedgerCompensator>();
        services.AddScoped<IFinanceOutboxEventHandler, EscrowLifecycleOutboxHandler>();
        services.AddScoped<IFinanceEscrowGateway, FinanceEscrowGateway>();
        services.AddScoped<EscrowOperationsAdminService>();

        if (configuration.GetValue("Finance:BackgroundWorker:Enabled", true))
        {
            services.AddHostedService<FinanceSagaAndOutboxWorker>();
        }

        return services;
    }

    public static IEndpointRouteBuilder MapFinanceModuleEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapAdminFinanceLedgerEndpoints();
        endpoints.MapAdminFinanceProvidersEndpoints();
        endpoints.MapAdminFinanceTopUpsPayoutsEndpoints();
        endpoints.MapAdminFinanceTreasuryEndpoints();
        endpoints.MapAdminFinanceReportsEndpoints();
        endpoints.MapAdminFinanceEscrowEndpoints();
        endpoints.MapAdminFinanceSecurityDepositEndpoints();
        endpoints.MapFinanceWalletEndpoints();
        return endpoints;
    }
}
