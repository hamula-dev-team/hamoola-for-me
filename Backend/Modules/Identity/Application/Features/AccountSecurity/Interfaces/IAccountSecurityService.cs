namespace Hamoola.Identity.Application.Interfaces;

public interface IAccountSecurityService
{
    Task<bool> DisableAccountAsync(
        Guid userId,
        string reason,
        CancellationToken cancellationToken = default);

    Task<bool> DisableAccountAsync(
        Guid userId,
        CancellationToken cancellationToken = default) =>
        DisableAccountAsync(userId, "AccountDisabled", cancellationToken);

    Task<bool> ReactivateAccountAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<AccountSecurityDetails?> GetAccountSecurityAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<AccountSecuritySummary?> GetMyAccountSecurityAsync(
        Guid currentUserId,
        CancellationToken cancellationToken = default);
}
