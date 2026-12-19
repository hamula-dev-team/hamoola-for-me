using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Application.Abstractions;

internal interface IMarketplaceDbContext
{
    DbSet<LoadPublishingCycle> LoadPublishingCycles { get; }
    DbSet<LoadPublishingSnapshot> LoadPublishingSnapshots { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

internal interface IMarketplaceSearchQuery
{
    Task<(IReadOnlyList<MarketplaceLoadSummaryDto> Items, PaginationMeta Meta)> SearchPublishedLoadsAsync(
        MarketplaceSearchFilters filters,
        IReadOnlyList<Guid>? expandedOriginRegionIds,
        IReadOnlyList<Guid>? expandedDestRegionIds,
        CancellationToken ct);
}
