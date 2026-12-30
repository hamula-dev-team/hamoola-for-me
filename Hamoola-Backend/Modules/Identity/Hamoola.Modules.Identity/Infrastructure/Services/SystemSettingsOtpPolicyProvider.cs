using System.Globalization;
using System.Resources;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Hamoola.Modules.Identity.Resources;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Reads live OTP policy, SMS templates, preview flags, and gateway connection parameters from <see cref="ISystemSettingsReader"/>.
/// </summary>
internal sealed class SystemSettingsOtpPolicyProvider(
    ISystemSettingsReader settingsReader,
    IOptions<SmsGatewayOptions>? gatewayOptions = null) : IOtpPolicyProvider
{
    private static readonly ResourceManager Resources = new(typeof(IdentityResource));
    private static readonly CultureInfo ArabicCulture = CultureInfo.GetCultureInfo("ar");
    private static readonly CultureInfo EnglishCulture = CultureInfo.GetCultureInfo("en");

    public async Task<OtpPolicy> GetPolicyAsync(CancellationToken cancellationToken)
    {
        var otpValues = await settingsReader.GetCategoryValuesAsync("IDENTITY_OTP", cancellationToken);
        var gwValues = await settingsReader.GetCategoryValuesAsync("SMS_GATEWAY", cancellationToken);

        var codeLength = SystemSettingParser.ParseBoundedInt(otpValues, "identity.otp.code_length", 6, 4, 8);
        var expirySeconds = SystemSettingParser.ParseBoundedInt(otpValues, "identity.otp.expiry_seconds", 300, 60, 1800);
        var maxAttempts = SystemSettingParser.ParseBoundedInt(otpValues, "identity.otp.max_attempts", 5, 3, 10);
        var cooldownSeconds = SystemSettingParser.ParseBoundedInt(otpValues, "identity.otp.resend_cooldown_seconds", 60, 30, 300);
        var maxHourly = SystemSettingParser.ParseBoundedInt(otpValues, "identity.otp.max_requests_per_hour", 5, 2, 20);
        var setupMinutes = SystemSettingParser.ParseBoundedInt(otpValues, "identity.otp.setup_token_minutes", 15, 5, 60);

        var provider = otpValues.TryGetValue("identity.otp.delivery_provider", out var rawProvider)
            && string.Equals(rawProvider?.Trim(), OtpDeliveryProviderNames.AndroidSmsGateway, StringComparison.OrdinalIgnoreCase)
            ? OtpDeliveryProviderNames.AndroidSmsGateway
            : OtpDeliveryProviderNames.DevPreview;

        var devPreviewEnabled = !otpValues.TryGetValue("identity.otp.dev_preview_enabled", out var rawDev)
            || !bool.TryParse(rawDev, out var parsedDev)
            || parsedDev;

        var defaultBrandAr = Resources.GetString("Identity.Otp.DefaultSmsBrand", ArabicCulture) ?? string.Empty;
        var defaultBrandEn = Resources.GetString("Identity.Otp.DefaultSmsBrand", EnglishCulture) ?? string.Empty;
        var defaultTemplateAr = Resources.GetString("Identity.Otp.DefaultSmsTemplate", ArabicCulture) ?? string.Empty;
        var defaultTemplateEn = Resources.GetString("Identity.Otp.DefaultSmsTemplate", EnglishCulture) ?? string.Empty;

        var brandAr = SystemSettingParser.ParseNonEmptyString(otpValues, "identity.otp.sms_brand_ar", defaultBrandAr);
        var brandEn = SystemSettingParser.ParseNonEmptyString(otpValues, "identity.otp.sms_brand_en", defaultBrandEn);
        var templateAr = ParseTemplate(otpValues, "identity.otp.sms_template_ar", defaultTemplateAr);
        var templateEn = ParseTemplate(otpValues, "identity.otp.sms_template_en", defaultTemplateEn);

        var opts = gatewayOptions?.Value;
        var gatewayBaseUrl = gwValues.TryGetValue("identity.sms_gateway.base_url", out var rawUrl)
            && !string.IsNullOrWhiteSpace(rawUrl)
            ? rawUrl.Trim().TrimEnd('/')
            : (!string.IsNullOrWhiteSpace(opts?.BaseUrl) ? opts.BaseUrl.Trim().TrimEnd('/') : null);
        var gatewayTimeout = SystemSettingParser.ParseBoundedInt(gwValues, "identity.sms_gateway.timeout_seconds", 10, 2, 60);
        var gatewayUsername = gwValues.TryGetValue("identity.sms_gateway.username", out var rawUsername)
            && !string.IsNullOrWhiteSpace(rawUsername)
            ? rawUsername.Trim()
            : (!string.IsNullOrWhiteSpace(opts?.Username) ? opts.Username.Trim() : null);
        var gatewayPassword = gwValues.TryGetValue("identity.sms_gateway.password", out var rawPassword)
            && !string.IsNullOrWhiteSpace(rawPassword)
            ? rawPassword
            : (!string.IsNullOrWhiteSpace(opts?.Password) ? opts.Password : null);
        var gatewayDeviceId = gwValues.TryGetValue("identity.sms_gateway.device_id", out var rawDeviceId)
            && !string.IsNullOrWhiteSpace(rawDeviceId)
            ? rawDeviceId.Trim()
            : (!string.IsNullOrWhiteSpace(opts?.DeviceId) ? opts.DeviceId.Trim() : null);

        return new OtpPolicy(
            codeLength,
            expirySeconds,
            maxAttempts,
            cooldownSeconds,
            maxHourly,
            setupMinutes,
            provider,
            devPreviewEnabled,
            brandAr,
            brandEn,
            templateAr,
            templateEn,
            gatewayBaseUrl,
            gatewayTimeout,
            gatewayUsername,
            gatewayPassword,
            gatewayDeviceId);
    }

    private static string ParseTemplate(IReadOnlyDictionary<string, string> values, string key, string fallback)
        => values.TryGetValue(key, out var raw) &&
           !string.IsNullOrWhiteSpace(raw) &&
           raw.Contains("{code}", StringComparison.Ordinal)
            ? raw.Trim()
            : fallback;
}
