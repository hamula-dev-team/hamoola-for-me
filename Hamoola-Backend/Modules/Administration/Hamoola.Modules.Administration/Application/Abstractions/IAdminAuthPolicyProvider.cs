namespace Hamoola.Modules.Administration.Application.Abstractions;

public sealed record AdminAuthPolicy(
    int AccessTokenMinutes,
    int MaxFailedLoginAttempts,
    int LockoutMinutes,
    int PasswordMinLength);

public interface IAdminAuthPolicyProvider
{
    Task<AdminAuthPolicy> GetPolicyAsync(CancellationToken cancellationToken);
}
