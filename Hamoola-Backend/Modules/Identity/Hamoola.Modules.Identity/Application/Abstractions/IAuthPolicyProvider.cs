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
    int MaxActiveSessionsPartner = 5,
    bool DeviceTrustEnabled = true,
    int MaxTrustedDevicesShipper = 5,
    int MaxTrustedDevicesDriver = 3,
    int MaxTrustedDevicesPartner = 8,
    int DeviceTrustTtlDays = 90,
    bool RevokeDeviceTrustOnPasswordReset = true)
{
    public int ResolveMaxActiveSessions(UserRole role) => role switch
    {
        UserRole.Shipper => MaxActiveSessionsShipper,
        UserRole.Driver => MaxActiveSessionsDriver,
        UserRole.Partner => MaxActiveSessionsPartner,
        _ => MaxActiveSessionsShipper
    };

    public int ResolveMaxTrustedDevices(UserRole role) => role switch
    {
        UserRole.Shipper => MaxTrustedDevicesShipper,
        UserRole.Driver => MaxTrustedDevicesDriver,
        UserRole.Partner => MaxTrustedDevicesPartner,
        _ => MaxTrustedDevicesShipper
    };
}

public interface IAuthPolicyProvider
{
    Task<AuthPolicy> GetPolicyAsync(CancellationToken cancellationToken);
}
