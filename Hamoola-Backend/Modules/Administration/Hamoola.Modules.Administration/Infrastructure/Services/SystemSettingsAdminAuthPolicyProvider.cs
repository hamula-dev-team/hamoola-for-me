using System.Globalization;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Contracts;

namespace Hamoola.Modules.Administration.Infrastructure.Services;

internal sealed class SystemSettingsAdminAuthPolicyProvider(ISystemSettingsReader settingsReader) : IAdminAuthPolicyProvider
{
    public async Task<AdminAuthPolicy> GetPolicyAsync(CancellationToken cancellationToken)
    {
        var values = await settingsReader.GetCategoryValuesAsync("ADMIN_AUTH", cancellationToken);

        return new AdminAuthPolicy(
            AccessTokenMinutes: ParseInt(values, "admin.auth.access_token_minutes", 30, 5, 480),
            MaxFailedLoginAttempts: ParseInt(values, "admin.auth.max_failed_login_attempts", 5, 3, 10),
            LockoutMinutes: ParseInt(values, "admin.auth.lockout_minutes", 15, 5, 1440),
            PasswordMinLength: ParseInt(values, "admin.auth.password_min_length", 10, 8, 64));
    }

    private static int ParseInt(
        IReadOnlyDictionary<string, string> values,
        string key,
        int fallback,
        int min,
        int max)
    {
        if (values.TryGetValue(key, out var raw) &&
            int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsed) &&
            parsed >= min &&
            parsed <= max)
        {
            return parsed;
        }

        return fallback;
    }
}
