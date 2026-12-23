using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.BuildingBlocks.Contracts;

namespace Hamoola.Modules.Staff.Infrastructure.Services;

internal sealed class SystemSettingsAdminAuthPolicyProvider(ISystemSettingsReader settingsReader) : IAdminAuthPolicyProvider
{
    public async Task<AdminAuthPolicy> GetPolicyAsync(CancellationToken cancellationToken)
    {
        var values = await settingsReader.GetCategoryValuesAsync("STAFF_AUTH", cancellationToken);

        return new AdminAuthPolicy(
            AccessTokenMinutes: SystemSettingParser.ParseBoundedInt(values, "staff.auth.access_token_minutes", 30, 5, 480),
            MaxFailedLoginAttempts: SystemSettingParser.ParseBoundedInt(values, "staff.auth.max_failed_login_attempts", 5, 3, 10),
            LockoutMinutes: SystemSettingParser.ParseBoundedInt(values, "staff.auth.lockout_minutes", 15, 5, 1440),
            PasswordMinLength: SystemSettingParser.ParseBoundedInt(values, "staff.auth.password_min_length", 10, 8, 64),
            RefreshTokenHours: SystemSettingParser.ParseBoundedInt(values, "staff.auth.refresh_token_hours", 12, 1, 720));
    }
}
