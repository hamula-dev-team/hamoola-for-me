using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Finance.Contracts;
using Hamoola.Modules.Administration.Application.Features.Finance.Currencies;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Finance.Sync;

/// <summary>Public read-only delta synchronization service for ShipperApp, DriverApp, and non-finance consumers.</summary>
internal sealed class PublicCurrenciesSyncService(IAdministrationDbContext db)
{
    public async Task<Result<PublicCurrenciesSyncResponse>> SyncAsync(
        long clientVersion,
        CancellationToken ct)
    {
        var serverVersion = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => v.CatalogKey == CurrenciesService.CatalogKey)
            .Select(v => v.CurrentVersion)
            .FirstOrDefaultAsync(ct);

        var version = serverVersion > 0 ? serverVersion : 1;
        var fullSyncRequired = clientVersion <= 0;

        IReadOnlyList<CurrencyDto>? currencies = null;
        if (clientVersion < version)
        {
            currencies = await db.Currencies
                .AsNoTracking()
                .Where(c => c.IsActive)
                .OrderBy(c => c.SortOrder)
                .ThenBy(c => c.CurrencyCode)
                .Select(c => CurrenciesService.ToDto(c))
                .ToListAsync(ct);
        }

        return Result<PublicCurrenciesSyncResponse>.Success(
            new PublicCurrenciesSyncResponse(version, fullSyncRequired, currencies));
    }
}
