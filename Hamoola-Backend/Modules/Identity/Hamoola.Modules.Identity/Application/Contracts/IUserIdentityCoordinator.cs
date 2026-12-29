namespace Hamoola.Modules.Identity.Application.Contracts;

/// <summary>
/// Cross-module coordination contract for verified user identity and portal verification lifecycle synchronization.
/// </summary>
public interface IUserIdentityCoordinator
{
    Task SyncVerifiedFullNameAsync(
        Guid userId,
        string firstName,
        string secondName,
        string thirdName,
        string lastName,
        CancellationToken cancellationToken);

    Task MarkPortalAccountUnderReviewAsync(
        Guid portalAccountId,
        CancellationToken cancellationToken,
        string? accountType = null);
}
