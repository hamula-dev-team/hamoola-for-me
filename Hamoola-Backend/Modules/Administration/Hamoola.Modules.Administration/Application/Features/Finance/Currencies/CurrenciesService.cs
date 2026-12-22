using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Finance.Contracts;
using Hamoola.Modules.Administration.Application.Features.Finance.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Finance;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Finance.Currencies;

/// <summary>Manages platform currencies, formatting precision, minimum freight/top-up limits, and audited deactivation.</summary>
internal sealed class CurrenciesService(
    IAdministrationDbContext db,
    FinanceAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public const string CatalogKey = "CURRENCIES";
    private const int MinAuditReasonLength = 5;

    public async Task<Result<CurrencyVersionDto>> GetVersionAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CurrencyVersionDto>.Failure(accessErr);
        }

        var version = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => v.CatalogKey == CatalogKey)
            .Select(v => v.CurrentVersion)
            .FirstOrDefaultAsync(ct);

        return Result<CurrencyVersionDto>.Success(new CurrencyVersionDto(version > 0 ? version : 1));
    }

    public async Task<Result<IReadOnlyList<CurrencyDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<CurrencyDto>>.Failure(accessErr);
        }

        var items = await db.Currencies
            .AsNoTracking()
            .OrderBy(c => c.SortOrder)
            .ThenBy(c => c.CurrencyCode)
            .Select(c => ToDto(c))
            .ToListAsync(ct);

        return Result<IReadOnlyList<CurrencyDto>>.Success(items);
    }

    public async Task<Result<CurrencyDto>> CreateAsync(
        CurrencyUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CurrencyDto>.Failure(accessErr);
        }

        var (code, codeErr) = ValidateCode(request.CurrencyCode);
        if (codeErr is not null)
        {
            return Result<CurrencyDto>.Failure(codeErr);
        }

        if (request.DecimalPlaces is < 0 or > 4)
        {
            return Result<CurrencyDto>.Failure(
                new DomainError("Administration.Currencies.DecimalsRange", ErrorKind.Validation));
        }

        if (ValidateMutableFields(request) is { } fieldsErr)
        {
            return Result<CurrencyDto>.Failure(fieldsErr);
        }

        if (await db.Currencies.AsNoTracking().AnyAsync(c => c.CurrencyCode == code, ct))
        {
            return Result<CurrencyDto>.Failure(
                new DomainError("Administration.Currencies.DuplicateCode", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = Currency.Create(
            code,
            request.NameAr,
            request.NameEn,
            request.SymbolAr,
            request.SymbolEn,
            request.DecimalPlaces,
            request.MinFreightAmount,
            request.MinTopupAmount,
            request.IsAllowedForFreight,
            request.IsAllowedForCargoValue,
            request.SortOrder,
            request.IsActive,
            nowUtc);

        db.Currencies.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            nameof(Currency),
            Currency.ToAuditTargetGuid(entity.CurrencyCode),
            "CURRENCY_CREATED",
            $"Created currency {entity.CurrencyCode}",
            null,
            ToAuditSnapshot(entity),
            nowUtc,
            ct,
            request.AuditReason);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<CurrencyDto>.Failure(
                new DomainError("Administration.Currencies.DuplicateCode", ErrorKind.Conflict));
        }

        return Result<CurrencyDto>.Success(ToDto(entity));
    }

    public async Task<Result<CurrencyDto>> UpdateAsync(
        string currencyCode,
        CurrencyUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CurrencyDto>.Failure(accessErr);
        }

        var normalizedCode = (currencyCode ?? string.Empty).Trim().ToUpperInvariant();
        var entity = await db.Currencies.FirstOrDefaultAsync(c => c.CurrencyCode == normalizedCode, ct);
        if (entity is null)
        {
            return Result<CurrencyDto>.Failure(
                new DomainError("Administration.Currencies.NotFound", ErrorKind.NotFound));
        }

        if (!string.IsNullOrWhiteSpace(request.CurrencyCode)
            && !string.Equals(request.CurrencyCode.Trim().ToUpperInvariant(), entity.CurrencyCode, StringComparison.Ordinal))
        {
            return Result<CurrencyDto>.Failure(
                new DomainError("Administration.Currencies.ImmutableCode", ErrorKind.Unprocessable));
        }

        if (request.DecimalPlaces != entity.DecimalPlaces)
        {
            return Result<CurrencyDto>.Failure(
                new DomainError("Administration.Currencies.ImmutableDecimals", ErrorKind.Unprocessable));
        }

        if (ValidateMutableFields(request) is { } fieldsErr)
        {
            return Result<CurrencyDto>.Failure(fieldsErr);
        }

        var wasActiveFreight = entity.IsActive && entity.IsAllowedForFreight;
        var willBeActiveFreight = request.IsActive && request.IsAllowedForFreight;
        if (wasActiveFreight && !willBeActiveFreight)
        {
            var activeFreightCount = await db.Currencies
                .AsNoTracking()
                .CountAsync(c => c.IsActive && c.IsAllowedForFreight, ct);

            if (activeFreightCount <= 1)
            {
                return Result<CurrencyDto>.Failure(
                    new DomainError("Administration.Currencies.LastFreightProtected", ErrorKind.Unprocessable));
            }
        }

        if (IsFinancialSensitiveChange(entity, request)
            && ValidateAuditReason(request.AuditReason) is { } reasonErr)
        {
            return Result<CurrencyDto>.Failure(reasonErr);
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<CurrencyDto>.Failure(versionErr);
        }

        var previous = ToAuditSnapshot(entity);
        var nowUtc = timeProvider.GetUtcNow();

        entity.Update(
            request.NameAr,
            request.NameEn,
            request.SymbolAr,
            request.SymbolEn,
            request.MinFreightAmount,
            request.MinTopupAmount,
            request.IsAllowedForFreight,
            request.IsAllowedForCargoValue,
            request.SortOrder,
            request.IsActive,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            nameof(Currency),
            Currency.ToAuditTargetGuid(entity.CurrencyCode),
            "CURRENCY_UPDATED",
            $"Updated currency {entity.CurrencyCode}",
            previous,
            ToAuditSnapshot(entity),
            nowUtc,
            ct,
            request.AuditReason);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<CurrencyDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<CurrencyDto>.Success(ToDto(entity));
    }

    public async Task<Result<bool>> ToggleActiveAsync(
        string currencyCode,
        CurrencyToggleActiveRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var normalizedCode = (currencyCode ?? string.Empty).Trim().ToUpperInvariant();
        var entity = await db.Currencies.FirstOrDefaultAsync(c => c.CurrencyCode == normalizedCode, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.Currencies.NotFound", ErrorKind.NotFound));
        }

        if (!request.IsActive)
        {
            if (entity.IsActive && entity.IsAllowedForFreight)
            {
                var activeFreightCount = await db.Currencies
                    .AsNoTracking()
                    .CountAsync(c => c.IsActive && c.IsAllowedForFreight, ct);

                if (activeFreightCount <= 1)
                {
                    return Result<bool>.Failure(
                        new DomainError("Administration.Currencies.LastFreightProtected", ErrorKind.Unprocessable));
                }
            }

            if (ValidateAuditReason(request.AuditReason) is { } reasonErr)
            {
                return Result<bool>.Failure(reasonErr);
            }
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<bool>.Failure(versionErr);
        }

        if (entity.IsActive == request.IsActive)
        {
            return Result<bool>.Success(true);
        }

        var previous = new { entity.CurrencyCode, entity.IsActive };
        var nowUtc = timeProvider.GetUtcNow();
        entity.SetActive(request.IsActive, nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            nameof(Currency),
            Currency.ToAuditTargetGuid(entity.CurrencyCode),
            request.IsActive ? "CURRENCY_ACTIVATED" : "CURRENCY_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} currency {entity.CurrencyCode}",
            previous,
            new { entity.CurrencyCode, entity.IsActive },
            nowUtc,
            ct,
            request.AuditReason);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<bool>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<bool>.Success(true);
    }

    public async Task<Result<bool>> ReorderAsync(
        CurrencyReorderRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        if (request.OrderedCodes is null || request.OrderedCodes.Count == 0)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.Geography.Reorder.EmptyList", ErrorKind.Validation));
        }

        var rows = await db.Currencies
            .OrderBy(c => c.SortOrder)
            .ThenBy(c => c.CurrencyCode)
            .ToListAsync(ct);

        var rankByCode = new Dictionary<string, int>(StringComparer.Ordinal);
        var nextRank = 1;
        foreach (var rawCode in request.OrderedCodes)
        {
            var normalized = (rawCode ?? string.Empty).Trim().ToUpperInvariant();
            if (!string.IsNullOrEmpty(normalized) && !rankByCode.ContainsKey(normalized))
            {
                rankByCode[normalized] = nextRank++;
            }
        }

        var nowUtc = timeProvider.GetUtcNow();
        foreach (var row in rows)
        {
            var rank = rankByCode.TryGetValue(row.CurrencyCode, out var mapped)
                ? mapped
                : nextRank++;
            row.SetSortOrder(rank, nowUtc);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(CatalogKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    internal static bool IsFinancialSensitiveChange(Currency current, CurrencyUpsertRequest request)
    {
        var minFreight = decimal.Round(request.MinFreightAmount, 2, MidpointRounding.AwayFromZero);
        var minTopup = decimal.Round(request.MinTopupAmount, 2, MidpointRounding.AwayFromZero);

        return current.MinFreightAmount != minFreight
            || current.MinTopupAmount != minTopup
            || current.IsAllowedForFreight != request.IsAllowedForFreight
            || current.IsAllowedForCargoValue != request.IsAllowedForCargoValue
            || current.IsActive != request.IsActive;
    }

    internal static CurrencyDto ToDto(Currency c) => new(
        c.CurrencyCode,
        c.NameAr,
        c.NameEn,
        c.SymbolAr,
        c.SymbolEn,
        c.DecimalPlaces,
        c.MinFreightAmount,
        c.MinTopupAmount,
        c.IsAllowedForFreight,
        c.IsAllowedForCargoValue,
        c.SortOrder,
        c.IsActive,
        c.RowVersion.ToString());

    private static (string Code, DomainError? Error) ValidateCode(string? rawCode)
    {
        var normalized = (rawCode ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(normalized))
        {
            return (string.Empty, new DomainError("Administration.Currencies.CodeRequired", ErrorKind.Validation));
        }

        if (!Currency.CodePattern().IsMatch(normalized))
        {
            return (string.Empty, new DomainError("Administration.Currencies.CodeFormat", ErrorKind.Validation));
        }

        return (normalized, null);
    }

    private static DomainError? ValidateMutableFields(CurrencyUpsertRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.NameAr) || string.IsNullOrWhiteSpace(request.NameEn))
        {
            return new DomainError("Administration.Currencies.RequiredNames", ErrorKind.Validation);
        }

        if (string.IsNullOrWhiteSpace(request.SymbolAr) || string.IsNullOrWhiteSpace(request.SymbolEn))
        {
            return new DomainError("Administration.Currencies.RequiredSymbols", ErrorKind.Validation);
        }

        if (request.MinFreightAmount <= 0)
        {
            return new DomainError("Administration.Currencies.MinFreightPositive", ErrorKind.Validation);
        }

        if (request.MinTopupAmount <= 0)
        {
            return new DomainError("Administration.Currencies.MinTopupPositive", ErrorKind.Validation);
        }

        if (request.SortOrder < 0)
        {
            return new DomainError("Administration.Currencies.InvalidSortOrder", ErrorKind.Validation);
        }

        return null;
    }

    private static DomainError? ValidateAuditReason(string? reason)
    {
        var trimmed = (reason ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
        {
            return new DomainError("Administration.Currencies.AuditReasonRequired", ErrorKind.Validation);
        }

        if (trimmed.Length < MinAuditReasonLength)
        {
            return new DomainError("Administration.Currencies.AuditReasonMinLength", ErrorKind.Validation);
        }

        return null;
    }

    private static object ToAuditSnapshot(Currency c) => new
    {
        c.CurrencyCode,
        c.NameAr,
        c.NameEn,
        c.SymbolAr,
        c.SymbolEn,
        c.DecimalPlaces,
        c.MinFreightAmount,
        c.MinTopupAmount,
        c.IsAllowedForFreight,
        c.IsAllowedForCargoValue,
        c.SortOrder,
        c.IsActive,
    };
}
