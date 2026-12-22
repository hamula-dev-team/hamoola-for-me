using Hamoola.BuildingBlocks.Identity;

namespace Hamoola.Modules.Finance.Infrastructure.Identity;

/// <summary>
/// Standalone development fallback for <see cref="IAccountDisplayReader"/> until Shehab's Identity module registers the live reader.
/// </summary>
internal sealed class FallbackFinanceAccountDisplayReader : IAccountDisplayReader
{
    public Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
        IReadOnlyCollection<Guid> accountIds,
        CancellationToken ct = default)
    {
        var result = accountIds
            .Distinct()
            .ToDictionary(
                id => id,
                id => new AccountDisplaySummary(id, $"Account {id.ToString("N")[..6]}", null, null));
        return Task.FromResult<IReadOnlyDictionary<Guid, AccountDisplaySummary>>(result);
    }
}
