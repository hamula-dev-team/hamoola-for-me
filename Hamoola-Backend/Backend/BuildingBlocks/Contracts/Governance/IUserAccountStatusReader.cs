namespace Hamoola.BuildingBlocks.Contracts.Governance;

/// <summary>
/// Read-only snapshot of an account's centralized operational governance state.
/// </summary>
public sealed record UserAccountStatusSnapshot(
    Guid UserId,
    AccountStatus AccountStatus,
    bool IsEnabled,
    bool IsFound);

/// <summary>
/// Centralized cross-module contract for reading an account's global <see cref="AccountStatus"/>
/// from its authoritative Identity source without direct DbContext coupling.
/// </summary>
public interface IUserAccountStatusReader
{
    Task<UserAccountStatusSnapshot> GetAccountStatusAsync(
        Guid userId,
        CancellationToken cancellationToken = default);
}

