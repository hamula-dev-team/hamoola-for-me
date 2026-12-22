namespace Hamoola.BuildingBlocks.Identity;

/// <summary>
/// Pluggable read-only account display &amp; CR-compliance lookup bridged in <c>BuildingBlocks</c>.
/// Superseded automatically when teammate Shehab's <c>Identity</c> module registers its live implementation.
/// </summary>
public interface IAccountDisplayReader
{
    Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
        IReadOnlyCollection<Guid> accountIds,
        CancellationToken ct = default);
}

public sealed record AccountDisplaySummary(
    Guid AccountId,
    string DisplayName,
    string? RoleLabel,
    bool? IsCrValid);
