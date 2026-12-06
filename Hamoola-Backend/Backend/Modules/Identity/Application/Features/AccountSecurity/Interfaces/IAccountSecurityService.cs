namespace Hamoola.Identity.Application.Interfaces;

public interface IAccountSecurityService
{
    Task<bool> DisableAccountAsync(
        Guid userId,
        string reason,
        CancellationToken cancellationToken = default) =>
        DisableAccountAsync(userId, reason, null, "Administrator", "internal", string.Empty, cancellationToken);

    Task<bool> DisableAccountAsync(
        Guid userId,
        string reason,
        Guid? performedByUserId,
        string performedByRole,
        string ipAddress,
        string correlationId = "",
        CancellationToken cancellationToken = default);

    Task<bool> DisableAccountAsync(
        Guid userId,
        CancellationToken cancellationToken = default) =>
        DisableAccountAsync(userId, "AccountDisabled", null, "Administrator", "internal", string.Empty, cancellationToken);

    Task<bool> ReactivateAccountAsync(
        Guid userId,
        CancellationToken cancellationToken = default) =>
        ReactivateAccountAsync(userId, "AccountReactivated", null, "Administrator", "internal", string.Empty, cancellationToken);

    Task<bool> ReactivateAccountAsync(
        Guid userId,
        string reason,
        Guid? performedByUserId,
        string performedByRole,
        string ipAddress,
        string correlationId = "",
        CancellationToken cancellationToken = default);

    Task<AccountSecurityDetails?> GetAccountSecurityAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<AccountSecuritySummary?> GetMyAccountSecurityAsync(
        Guid currentUserId,
        CancellationToken cancellationToken = default);
}
