namespace Hamoola.Modules.Staff.Application.Abstractions;

public sealed record AdminAuthPolicy(
    int AccessTokenMinutes,
    int MaxFailedLoginAttempts,
    int LockoutMinutes,
    int PasswordMinLength,
    int RefreshTokenHours = 12);

public interface IAdminAuthPolicyProvider
{
    Task<AdminAuthPolicy> GetPolicyAsync(CancellationToken cancellationToken);
}
