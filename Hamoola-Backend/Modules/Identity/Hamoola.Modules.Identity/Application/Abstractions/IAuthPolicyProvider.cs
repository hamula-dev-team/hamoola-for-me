namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record AuthPolicy(
    int AccessTokenMinutes,
    int MaxFailedLoginAttempts,
    int LockoutMinutes,
    int PasswordMinLength);

public interface IAuthPolicyProvider
{
    Task<AuthPolicy> GetPolicyAsync(CancellationToken cancellationToken);
}
