using Hamoola.BuildingBlocks.Identity;

namespace Hamoola.Modules.Marketplace.Infrastructure.Identity;

/// <summary>
/// Default pluggable account summary reader registered via <c>TryAddScoped</c>;
/// superseded automatically once teammate Shehab's Identity module registers its live implementation.
/// </summary>
internal sealed class FallbackAccountDisplayReader : IAccountDisplayReader
{
    public Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
        IReadOnlyCollection<Guid> accountIds,
        CancellationToken ct = default)
    {
        var result = new Dictionary<Guid, AccountDisplaySummary>();
        foreach (var id in accountIds.Distinct())
        {
            var shortCode = id.ToString("N")[^6..].ToUpperInvariant();
            result[id] = new AccountDisplaySummary(
                AccountId: id,
                DisplayName: $"حساب #{shortCode}",
                RoleLabel: null,
                IsCrValid: null);
        }

        return Task.FromResult<IReadOnlyDictionary<Guid, AccountDisplaySummary>>(result);
    }
}
