using Hamoola.Modules.Administration.Application.Contracts;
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

        var accessTokenMinutes = SystemSettingsValueParser.ParseInt(values, "identity.auth.access_token_minutes", 60, 1, 1440);
        var maxFailedAttempts = SystemSettingsValueParser.ParseInt(values, "identity.auth.max_failed_login_attempts", 5, 1, 20);
        var lockoutMinutes = SystemSettingsValueParser.ParseInt(values, "identity.auth.lockout_minutes", 15, 1, 1440);
        var passwordMinLength = SystemSettingsValueParser.ParseInt(values, "identity.auth.password_min_length", 8, 6, 64);

        return new AuthPolicy(accessTokenMinutes, maxFailedAttempts, lockoutMinutes, passwordMinLength);
    }
}
