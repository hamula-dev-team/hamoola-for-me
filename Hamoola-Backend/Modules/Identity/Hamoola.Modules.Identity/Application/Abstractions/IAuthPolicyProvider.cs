using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record AuthPolicy(
    int AccessTokenMinutes,
    int MaxFailedLoginAttempts,
    int LockoutMinutes,
    int PasswordMinLength,
    int RefreshTokenDays = 14,
    int MaxActiveSessionsShipper = 3,
    int MaxActiveSessionsDriver = 2,
    int MaxActiveSessionsPartner = 5)
{
    public int ResolveMaxActiveSessions(UserRole role) => role switch
    {
        UserRole.Shipper => MaxActiveSessionsShipper,
        UserRole.Driver => MaxActiveSessionsDriver,
        UserRole.Partner => MaxActiveSessionsPartner,
        _ => MaxActiveSessionsShipper
    };
}

public interface IAuthPolicyProvider
{
    Task<AuthPolicy> GetPolicyAsync(CancellationToken cancellationToken);
}
