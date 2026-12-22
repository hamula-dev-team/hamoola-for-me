using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Identity.Application.Abstractions;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Reads live authentication policies (`IDENTITY_AUTH`) from <see cref="ISystemSettingsReader"/>.
/// </summary>
internal sealed class SystemSettingsAuthPolicyProvider(ISystemSettingsReader settingsReader) : IAuthPolicyProvider
{
    public async Task<AuthPolicy> GetPolicyAsync(CancellationToken cancellationToken)
    {
        var values = await settingsReader.GetCategoryValuesAsync("IDENTITY_AUTH", cancellationToken);

        var accessTokenMinutes = SystemSettingParser.ParseBoundedInt(values, "identity.auth.access_token_minutes", 60, 1, 1440);
        var maxFailedAttempts = SystemSettingParser.ParseBoundedInt(values, "identity.auth.max_failed_login_attempts", 5, 1, 20);
        var lockoutMinutes = SystemSettingParser.ParseBoundedInt(values, "identity.auth.lockout_minutes", 15, 1, 1440);
        var passwordMinLength = SystemSettingParser.ParseBoundedInt(values, "identity.auth.password_min_length", 8, 6, 64);
        var refreshTokenDays = SystemSettingParser.ParseBoundedInt(values, "identity.auth.refresh_token_days", 14, 1, 90);
        var maxSessionsShipper = SystemSettingParser.ParseBoundedInt(values, "identity.auth.max_active_sessions_shipper", 3, 1, 20);
        var maxSessionsDriver = SystemSettingParser.ParseBoundedInt(values, "identity.auth.max_active_sessions_driver", 2, 1, 10);
        var maxSessionsPartner = SystemSettingParser.ParseBoundedInt(values, "identity.auth.max_active_sessions_partner", 5, 1, 25);

        return new AuthPolicy(
            accessTokenMinutes,
            maxFailedAttempts,
            lockoutMinutes,
            passwordMinLength,
            refreshTokenDays,
            maxSessionsShipper,
            maxSessionsDriver,
            maxSessionsPartner);
    }
}
