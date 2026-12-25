using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.Providers;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.Providers;

/// <summary>
/// Manages financial providers, versioned integration/fee configurations, and platform
/// receiving/payout accounts matching <c>AdminWeb/src/features/finance-providers</c>.
/// </summary>
internal sealed class FinanceProvidersService(
    IFinanceDbContext db,
    ICurrentActorContext actor,
    DoubleEntryLedgerService ledgerService,
    TimeProvider timeProvider)
{
    public async Task<Result<ProviderVersionDto>> GetVersionAsync(CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<ProviderVersionDto>.Failure(guard.Error!);

        var count = await db.FinancialProviders.AsNoTracking().LongCountAsync(ct);
        return Result<ProviderVersionDto>.Success(new ProviderVersionDto(count));
    }

    public async Task<Result<IReadOnlyList<FinancialProviderDto>>> ListProvidersAsync(CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<FinancialProviderDto>>.Failure(guard.Error!);

        var items = await db.FinancialProviders
            .AsNoTracking()
            .OrderBy(p => p.SortOrder)
            .ThenBy(p => p.NameAr)
            .ToListAsync(ct);

        return Result<IReadOnlyList<FinancialProviderDto>>.Success(items.Select(MapProvider).ToList());
    }

    public async Task<Result<FinancialProviderDto>> CreateProviderAsync(
        CreateFinancialProviderRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<FinancialProviderDto>.Failure(guard.Error!);

        var code = request.ProviderCode?.Trim().ToUpperInvariant() ?? string.Empty;
        var exists = await db.FinancialProviders.AsNoTracking().AnyAsync(p => p.ProviderCode == code, ct);
        if (exists)
        {
            return Result<FinancialProviderDto>.Failure(
                new DomainError("Finance.Providers.DuplicateCode", ErrorKind.Conflict));
        }

        var created = FinancialProvider.Create(
            code,
            request.ProviderCategory,
            request.CountryIso2,
            request.NameAr,
            request.NameEn,
            request.SupportedCurrencies ?? [],
            request.SupportsManualReceiptTopup,
            request.SupportsApiTopup,
            request.SupportsManualPayout,
            request.SupportsApiPayout,
            request.IsApiEnabled,
            request.SortOrder,
            request.IsActive,
            guard.Value,
            timeProvider.GetUtcNow(),
            request.LogoUrl);

        if (!created.IsSuccess) return Result<FinancialProviderDto>.Failure(created.Error!);

        db.FinancialProviders.Add(created.Value!);
        await db.SaveChangesAsync(ct);
        return Result<FinancialProviderDto>.Success(MapProvider(created.Value!));
    }

    public async Task<Result<FinancialProviderDto>> UpdateProviderAsync(
        Guid providerId,
        UpdateFinancialProviderRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<FinancialProviderDto>.Failure(guard.Error!);

        var provider = await db.FinancialProviders.FirstOrDefaultAsync(p => p.ProviderId == providerId, ct);
        if (provider is null)
        {
            return Result<FinancialProviderDto>.Failure(new DomainError("Finance.Providers.NotFound", ErrorKind.NotFound));
        }

        var res = provider.Update(
            request.ProviderCategory,
            request.CountryIso2,
            request.NameAr,
            request.NameEn,
            request.SupportedCurrencies ?? [],
            request.SupportsManualReceiptTopup,
            request.SupportsApiTopup,
            request.SupportsManualPayout,
            request.SupportsApiPayout,
            request.IsApiEnabled,
            request.SortOrder,
            request.IsActive,
            guard.Value,
            timeProvider.GetUtcNow(),
            request.LogoUrl);

        if (!res.IsSuccess) return Result<FinancialProviderDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        return Result<FinancialProviderDto>.Success(MapProvider(provider));
    }

    public async Task<Result<FinancialProviderDto>> ToggleProviderActiveAsync(
        Guid providerId,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<FinancialProviderDto>.Failure(guard.Error!);

        var provider = await db.FinancialProviders.FirstOrDefaultAsync(p => p.ProviderId == providerId, ct);
        if (provider is null)
        {
            return Result<FinancialProviderDto>.Failure(new DomainError("Finance.Providers.NotFound", ErrorKind.NotFound));
        }

        provider.ToggleActive(guard.Value, timeProvider.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return Result<FinancialProviderDto>.Success(MapProvider(provider));
    }

    public async Task<Result> ReorderProvidersAsync(
        ReorderFinanceEntitiesRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result.Failure(guard.Error!);

        var ids = request.OrderedIds ?? [];
        var providers = await db.FinancialProviders.Where(p => ids.Contains(p.ProviderId)).ToDictionaryAsync(p => p.ProviderId, ct);
        var nowUtc = timeProvider.GetUtcNow();

        for (var i = 0; i < ids.Count; i++)
        {
            if (providers.TryGetValue(ids[i], out var p))
            {
                p.SetSortOrder(i + 1, guard.Value, nowUtc);
            }
        }

        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    public async Task<Result<IReadOnlyList<FinancialProviderConfigDto>>> ListConfigsAsync(CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<FinancialProviderConfigDto>>.Failure(guard.Error!);

        var configs = await db.FinancialProviderConfigurations
            .AsNoTracking()
            .OrderByDescending(c => c.IsCurrent)
            .ThenByDescending(c => c.ConfigVersion)
            .ToListAsync(ct);

        return Result<IReadOnlyList<FinancialProviderConfigDto>>.Success(configs.Select(MapConfig).ToList());
    }

    public async Task<Result<FinancialProviderConfigDto>> PublishConfigVersionAsync(
        Guid providerId,
        PublishProviderConfigRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<FinancialProviderConfigDto>.Failure(guard.Error!);

        var providerExists = await db.FinancialProviders.AsNoTracking().AnyAsync(p => p.ProviderId == providerId, ct);
        if (!providerExists)
        {
            return Result<FinancialProviderConfigDto>.Failure(new DomainError("Finance.Providers.NotFound", ErrorKind.NotFound));
        }

        var trimmedReason = request.AuditReason?.Trim() ?? string.Empty;
        if (trimmedReason.Length < 5)
        {
            return Result<FinancialProviderConfigDto>.Failure(
                new DomainError("Finance.Providers.AuditReasonRequired", ErrorKind.Validation));
        }

        var existing = await db.FinancialProviderConfigurations
            .Where(c => c.FinancialProviderId == providerId)
            .ToListAsync(ct);

        var nextVersion = existing.Count == 0 ? 1 : existing.Max(c => c.ConfigVersion) + 1;
        var nowUtc = timeProvider.GetUtcNow();
        var normalizedCurrency = string.IsNullOrWhiteSpace(request.CurrencyCode)
            ? null
            : request.CurrencyCode.Trim().ToUpperInvariant();

        var created = FinancialProviderConfiguration.CreateVersion(
            providerId,
            nextVersion,
            request.IntegrationMode,
            request.FeeType,
            request.FeeValue,
            request.MinOperationAmount,
            request.MaxOperationAmount,
            request.VaultSecretRef,
            request.WebhookEnabled,
            request.IsActive,
            guard.Value,
            nowUtc,
            trimmedReason,
            normalizedCurrency);

        if (!created.IsSuccess) return Result<FinancialProviderConfigDto>.Failure(created.Error!);

        foreach (var prev in existing.Where(c => c.IsCurrent && string.Equals(c.CurrencyCode, normalizedCurrency, StringComparison.OrdinalIgnoreCase)))
        {
            prev.MarkSuperseded(nowUtc);
        }

        db.FinancialProviderConfigurations.Add(created.Value!);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: "23505" })
        {
            return Result<FinancialProviderConfigDto>.Failure(
                new DomainError("Finance.Providers.ConfigVersionConflict", ErrorKind.Conflict));
        }

        return Result<FinancialProviderConfigDto>.Success(MapConfig(created.Value!));
    }

    public async Task<Result<IReadOnlyList<PlatformFinancialAccountDto>>> ListPlatformAccountsAsync(CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<PlatformFinancialAccountDto>>.Failure(guard.Error!);

        var accounts = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .OrderBy(a => a.SortOrder)
            .ThenBy(a => a.AccountDisplayNameAr)
            .ToListAsync(ct);

        var dtos = await MapPlatformAccountsAsync(accounts, ct);
        return Result<IReadOnlyList<PlatformFinancialAccountDto>>.Success(dtos);
    }

    public async Task<Result<PlatformFinancialAccountDto>> CreatePlatformAccountAsync(
        CreatePlatformFinancialAccountRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<PlatformFinancialAccountDto>.Failure(guard.Error!);

        var provider = await db.FinancialProviders
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProviderId == request.FinancialProviderId, ct);
        if (provider is null)
        {
            return Result<PlatformFinancialAccountDto>.Failure(new DomainError("Finance.Providers.NotFound", ErrorKind.NotFound));
        }

        var normalizedCurrency = request.CurrencyCode?.Trim().ToUpperInvariant() ?? string.Empty;
        var shortTag = Guid.CreateVersion7().ToString("N")[..8].ToUpperInvariant();
        var sysCode = $"SYS:PLAT:{provider.ProviderCode}:{shortTag}";
        var ledgerAccRes = await ledgerService.EnsureSystemLedgerAccountAsync(
            sysCode,
            $"Platform Account — {request.AccountDisplayNameEn.Trim()}",
            normalizedCurrency,
            "Debit",
            guard.Value,
            ct);
        if (!ledgerAccRes.IsSuccess)
        {
            return Result<PlatformFinancialAccountDto>.Failure(ledgerAccRes.Error!);
        }

        var created = PlatformFinancialAccount.Create(
            provider.ProviderId,
            ledgerAccRes.Value!.LedgerAccountId,
            normalizedCurrency,
            request.IdentifierType,
            request.AccountDisplayNameAr,
            request.AccountDisplayNameEn,
            request.AccountHolderName,
            request.AccountNumberOrIdentifier,
            request.BranchOrRoutingNotes,
            request.IsAllowedForTopup,
            request.IsAllowedForPayoutSource,
            request.DailyCollectionLimit,
            request.SortOrder,
            request.IsActive,
            guard.Value,
            timeProvider.GetUtcNow());

        if (!created.IsSuccess) return Result<PlatformFinancialAccountDto>.Failure(created.Error!);

        db.PlatformFinancialAccounts.Add(created.Value!);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            return Result<PlatformFinancialAccountDto>.Failure(
                new DomainError("Finance.Accounts.DuplicateIdentifier", ErrorKind.Conflict));
        }

        return Result<PlatformFinancialAccountDto>.Success(
            MapPlatformAccount(created.Value!, ledgerAccRes.Value!.AccountCode, 0m, 0m));
    }

    public async Task<Result<PlatformFinancialAccountDto>> UpdatePlatformAccountAsync(
        Guid platformAccountId,
        UpdatePlatformFinancialAccountRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<PlatformFinancialAccountDto>.Failure(guard.Error!);

        var account = await db.PlatformFinancialAccounts
            .FirstOrDefaultAsync(a => a.PlatformAccountId == platformAccountId, ct);
        if (account is null)
        {
            return Result<PlatformFinancialAccountDto>.Failure(new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        var res = account.Update(
            request.IdentifierType,
            request.AccountDisplayNameAr,
            request.AccountDisplayNameEn,
            request.AccountHolderName,
            request.AccountNumberOrIdentifier,
            request.BranchOrRoutingNotes,
            request.IsAllowedForTopup,
            request.IsAllowedForPayoutSource,
            request.DailyCollectionLimit,
            request.SortOrder,
            request.IsActive,
            guard.Value,
            timeProvider.GetUtcNow());

        if (!res.IsSuccess) return Result<PlatformFinancialAccountDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        var mapped = await MapPlatformAccountsAsync([account], ct);
        return Result<PlatformFinancialAccountDto>.Success(mapped[0]);
    }

    public async Task<Result<PlatformFinancialAccountDto>> ToggleAccountActiveAsync(
        Guid platformAccountId,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<PlatformFinancialAccountDto>.Failure(guard.Error!);

        var account = await db.PlatformFinancialAccounts
            .FirstOrDefaultAsync(a => a.PlatformAccountId == platformAccountId, ct);
        if (account is null)
        {
            return Result<PlatformFinancialAccountDto>.Failure(new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        account.ToggleActive(guard.Value, timeProvider.GetUtcNow());
        await db.SaveChangesAsync(ct);
        var mapped = await MapPlatformAccountsAsync([account], ct);
        return Result<PlatformFinancialAccountDto>.Success(mapped[0]);
    }

    public async Task<Result> ReorderAccountsAsync(
        ReorderFinanceEntitiesRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result.Failure(guard.Error!);

        var ids = request.OrderedIds ?? [];
        var accounts = await db.PlatformFinancialAccounts.Where(a => ids.Contains(a.PlatformAccountId)).ToDictionaryAsync(a => a.PlatformAccountId, ct);
        var nowUtc = timeProvider.GetUtcNow();

        for (var i = 0; i < ids.Count; i++)
        {
            if (accounts.TryGetValue(ids[i], out var acc))
            {
                acc.SetSortOrder(i + 1, guard.Value, nowUtc);
            }
        }

        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    /// <summary>Returns active providers and active top-up platform accounts for authenticated non-FleetDriver users.</summary>
    public async Task<Result<FundingOptionsDto>> ListFundingOptionsAsync(CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<FundingOptionsDto>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
        {
            return Result<FundingOptionsDto>.Failure(new DomainError("Finance.Access.FleetDriverForbidden", ErrorKind.Forbidden));
        }

        var providers = await db.FinancialProviders
            .AsNoTracking()
            .Where(p => p.IsActive)
            .OrderBy(p => p.SortOrder)
            .ThenBy(p => p.NameAr)
            .ToListAsync(ct);

        var accounts = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .Where(a => a.IsActive && a.IsAllowedForTopup)
            .OrderBy(a => a.SortOrder)
            .ThenBy(a => a.AccountDisplayNameAr)
            .ToListAsync(ct);

        var activeProviderIds = providers.Select(p => p.ProviderId).ToList();
        var activeConfigs = activeProviderIds.Count == 0
            ? []
            : await db.FinancialProviderConfigurations
                .AsNoTracking()
                .Where(c => activeProviderIds.Contains(c.FinancialProviderId) && c.IsCurrent && c.IsActive)
                .Select(c => new ActiveProviderConfigSummaryDto(
                    c.ProviderConfigId,
                    c.FinancialProviderId,
                    c.ConfigVersion,
                    c.IntegrationMode,
                    c.FeeType,
                    c.FeeValue,
                    c.MinOperationAmount,
                    c.MaxOperationAmount,
                    c.CurrencyCode))
                .ToListAsync(ct);

        var mappedAccounts = await MapPlatformAccountsAsync(accounts, ct);
        return Result<FundingOptionsDto>.Success(new FundingOptionsDto(
            providers.Select(MapProvider).ToList(),
            mappedAccounts,
            activeConfigs));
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

    private async Task<IReadOnlyList<PlatformFinancialAccountDto>> MapPlatformAccountsAsync(
        IReadOnlyList<PlatformFinancialAccount> accounts,
        CancellationToken ct)
    {
        if (accounts.Count == 0) return [];
        var ledgerIds = accounts.Select(a => a.LinkedLedgerAccountId).Distinct().ToList();
        var platIds = accounts.Select(a => a.PlatformAccountId).Distinct().ToList();

        var codes = await db.LedgerAccounts
            .AsNoTracking()
            .Where(l => ledgerIds.Contains(l.LedgerAccountId))
            .ToDictionaryAsync(l => l.LedgerAccountId, l => l.AccountCode, ct);

        var entrySums = await db.LedgerEntries
            .AsNoTracking()
            .Where(e => ledgerIds.Contains(e.LedgerAccountId))
            .GroupBy(e => new { e.LedgerAccountId, e.EntrySide })
            .Select(g => new { g.Key.LedgerAccountId, g.Key.EntrySide, Total = g.Sum(x => x.Amount) })
            .ToListAsync(ct);

        var ledgerBalances = new Dictionary<Guid, decimal>();
        foreach (var row in entrySums)
        {
            var signed = row.EntrySide == "Debit" ? row.Total : -row.Total;
            ledgerBalances[row.LedgerAccountId] = ledgerBalances.GetValueOrDefault(row.LedgerAccountId) + signed;
        }

        var utcTodayStart = new DateTimeOffset(timeProvider.GetUtcNow().UtcDateTime.Date, TimeSpan.Zero);
        var todayCollections = await db.WalletTopUpRequests
            .AsNoTracking()
            .Where(t => platIds.Contains(t.PlatformFinancialAccountId)
                && t.CreatedAtUtc >= utcTodayStart
                && (t.TopupStatus == "PendingFinanceReview" || t.TopupStatus == "ApprovedCredited"))
            .GroupBy(t => t.PlatformFinancialAccountId)
            .Select(g => new { PlatformAccountId = g.Key, Total = g.Sum(x => x.Amount) })
            .ToDictionaryAsync(x => x.PlatformAccountId, x => x.Total, ct);

        return accounts.Select(a => MapPlatformAccount(
            a,
            codes.GetValueOrDefault(a.LinkedLedgerAccountId),
            ledgerBalances.GetValueOrDefault(a.LinkedLedgerAccountId),
            todayCollections.GetValueOrDefault(a.PlatformAccountId))).ToList();
    }

    private static FinancialProviderDto MapProvider(FinancialProvider p) => new(
        p.ProviderId,
        p.ProviderCode,
        p.ProviderCategory,
        p.CountryIso2,
        p.NameAr,
        p.NameEn,
        p.LogoUrl,
        p.SupportedCurrencies,
        p.SupportsManualReceiptTopup,
        p.SupportsApiTopup,
        p.SupportsManualPayout,
        p.SupportsApiPayout,
        p.IsApiEnabled,
        p.SortOrder,
        p.IsActive,
        p.UpdatedAtUtc);

    private static FinancialProviderConfigDto MapConfig(FinancialProviderConfiguration c) => new(
        c.ProviderConfigId,
        c.FinancialProviderId,
        c.ConfigVersion,
        c.IsCurrent,
        c.EffectiveFromUtc,
        c.IntegrationMode,
        c.FeeType,
        c.FeeValue,
        c.MinOperationAmount,
        c.MaxOperationAmount,
        c.VaultSecretRef,
        c.WebhookEnabled,
        c.IsActive,
        c.AuditReason,
        c.CreatedAtUtc,
        c.CurrencyCode);

    private static PlatformFinancialAccountDto MapPlatformAccount(
        PlatformFinancialAccount a,
        string? linkedLedgerCode,
        decimal ledgerBalance,
        decimal todayCollectionTotal) => new(
        a.PlatformAccountId,
        a.FinancialProviderId,
        a.LinkedLedgerAccountId,
        linkedLedgerCode,
        a.CurrencyCode,
        a.IdentifierType,
        a.AccountDisplayNameAr,
        a.AccountDisplayNameEn,
        a.AccountHolderName,
        a.AccountNumberOrIdentifier,
        a.BranchOrRoutingNotes,
        a.IsAllowedForTopup,
        a.IsAllowedForPayoutSource,
        a.DailyCollectionLimit,
        ledgerBalance,
        todayCollectionTotal,
        a.SortOrder,
        a.IsActive,
        a.UpdatedAtUtc);
}
