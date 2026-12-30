using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Awarding;
using Hamoola.Modules.Marketplace.Domain.Outbox;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Application.Abstractions;

internal interface IMarketplaceDbContext
{
    DbSet<LoadPublishingCycle> LoadPublishingCycles { get; }
    DbSet<LoadPublishingSnapshot> LoadPublishingSnapshots { get; }
    DbSet<LoadPublicSearchIndex> LoadPublicSearchIndices { get; }
    DbSet<LoadHold> LoadHolds { get; }
    DbSet<Bid> Bids { get; }
    DbSet<BidRevisionHistory> BidRevisionHistory { get; }
    DbSet<LoadAward> LoadAwards { get; }
    DbSet<LoadReversalRequest> LoadReversalRequests { get; }
    DbSet<LoadDispute> LoadDisputes { get; }
    DbSet<MarketplaceOutboxMessage> OutboxMessages { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// Executes <paramref name="action"/> inside a database transaction protected by a PostgreSQL
    /// transaction-scoped advisory lock (<c>pg_advisory_xact_lock</c>) keyed deterministically by
    /// <paramref name="lockKey"/>. Rolls back cleanly when <paramref name="shouldCommit"/> returns false.
    /// </summary>
    Task<T> ExecuteWithAdvisoryLockAsync<T>(
        string lockKey,
        Func<CancellationToken, Task<T>> action,
        Func<T, bool> shouldCommit,
        CancellationToken cancellationToken = default);
}

internal sealed record MarketplaceSearchVisibilityContext(
    IReadOnlyList<string>? AllowedAudiences,
    bool IncludeAllDistributionPhases,
    DateTimeOffset NowUtc,
    Guid? OwnBidderAccountId = null,
    IReadOnlyList<Guid>? MemberNetworkOwnerAccountIds = null);

internal interface IMarketplaceSearchQuery
{
    Task<(IReadOnlyList<MarketplaceLoadSummaryDto> Items, MarketplaceSearchPaginationMeta Meta)> SearchPublishedLoadsAsync(
        MarketplaceSearchFilters filters,
        IReadOnlyList<Guid>? expandedOriginRegionIds,
        IReadOnlyList<Guid>? expandedDestRegionIds,
        MarketplaceSearchVisibilityContext visibility,
        CancellationToken ct);

    Task<MarketplaceLoadSummaryDto?> GetPublishedLoadDetailsAsync(
        Guid publishingCycleId,
        MarketplaceSearchVisibilityContext visibility,
        CancellationToken ct);
}
