using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Application.Features.Awarding;

/// <summary>
/// Implements <see cref="IActiveAwardAccessReader"/> strictly against <c>ActiveEscrowFunded</c> load awards.
/// </summary>
internal sealed class ActiveAwardAccessReader(IMarketplaceDbContext db) : IActiveAwardAccessReader
{
    public Task<bool> HasFundedAwardAccessAsync(
        Guid loadId,
        Guid providerAccountId,
        CancellationToken ct = default) =>
        db.LoadAwards
            .AsNoTracking()
            .AnyAsync(
                a => a.LoadId == loadId
                    && a.WinningProviderAccountId == providerAccountId
                    && a.AwardStatus == "ActiveEscrowFunded",
                ct);
}
