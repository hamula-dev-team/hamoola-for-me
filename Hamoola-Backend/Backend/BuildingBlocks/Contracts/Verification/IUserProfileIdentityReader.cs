namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Cross-module read-only contract for resolving an authenticated Identity user ID
/// into its authoritative UserProfile ID and AccountType without cross-module DbContext coupling.
/// </summary>
public interface IUserProfileIdentityReader
{
    Task<UserProfileIdentityResult> GetByUserIdAsync(
        Guid userId,
        CancellationToken cancellationToken = default);
}

public sealed record UserProfileIdentityResult(
    bool IsFound,
    Guid UserId,
    Guid UserProfileId,
    string? AccountType,
    string? FullName);

