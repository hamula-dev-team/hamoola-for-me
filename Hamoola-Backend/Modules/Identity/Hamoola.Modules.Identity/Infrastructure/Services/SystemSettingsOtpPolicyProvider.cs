using System.Globalization;
using Hamoola.Modules.Administration.Application.Contracts;
using Hamoola.Modules.Identity.Application.Abstractions;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Reads live OTP policy, SMS templates, preview flags, and gateway URL parameters from <see cref="ISystemSettingsReader"/>.
/// </summary>
internal sealed class SystemSettingsOtpPolicyProvider(ISystemSettingsReader settingsReader) : IOtpPolicyProvider
{
    private const string DefaultBrandAr = "حمولة";
    private const string DefaultBrandEn = "Hamoola";
    private const string DefaultTemplateAr = "رمز التحقق في {brand}: {code} صالح لـ {minutes} دقائق";
    private const string DefaultTemplateEn = "{brand} verification code: {code} (valid {minutes}m)";

    public async Task<OtpPolicy> GetPolicyAsync(CancellationToken cancellationToken)
    {
        var otpValues = await settingsReader.GetCategoryValuesAsync("IDENTITY_OTP", cancellationToken);
        var gwValues = await settingsReader.GetCategoryValuesAsync("SMS_GATEWAY", cancellationToken);

        var codeLength = SystemSettingsValueParser.ParseInt(otpValues, "identity.otp.code_length", 6, 4, 8);
        var expirySeconds = SystemSettingsValueParser.ParseInt(otpValues, "identity.otp.expiry_seconds", 300, 60, 1800);
        var maxAttempts = SystemSettingsValueParser.ParseInt(otpValues, "identity.otp.max_attempts", 5, 3, 10);
        var cooldownSeconds = SystemSettingsValueParser.ParseInt(otpValues, "identity.otp.resend_cooldown_seconds", 60, 30, 300);
        var maxHourly = SystemSettingsValueParser.ParseInt(otpValues, "identity.otp.max_requests_per_hour", 5, 2, 20);
        var setupMinutes = SystemSettingsValueParser.ParseInt(otpValues, "identity.otp.setup_token_minutes", 15, 5, 60);

        var provider = otpValues.TryGetValue("identity.otp.delivery_provider", out var rawProvider)
            && string.Equals(rawProvider?.Trim(), OtpDeliveryProviderNames.AndroidSmsGateway, StringComparison.OrdinalIgnoreCase)
            ? OtpDeliveryProviderNames.AndroidSmsGateway
            : OtpDeliveryProviderNames.DevPreview;

        var devPreviewEnabled = !otpValues.TryGetValue("identity.otp.dev_preview_enabled", out var rawDev)
            || !bool.TryParse(rawDev, out var parsedDev)
            || parsedDev;

        var brandAr = SystemSettingsValueParser.ParseString(otpValues, "identity.otp.sms_brand_ar", DefaultBrandAr);
        var brandEn = SystemSettingsValueParser.ParseString(otpValues, "identity.otp.sms_brand_en", DefaultBrandEn);
        var templateAr = ParseTemplate(otpValues, "identity.otp.sms_template_ar", DefaultTemplateAr);
        var templateEn = ParseTemplate(otpValues, "identity.otp.sms_template_en", DefaultTemplateEn);

        var gatewayBaseUrl = gwValues.TryGetValue("identity.sms_gateway.base_url", out var rawUrl)
            && !string.IsNullOrWhiteSpace(rawUrl)
            ? rawUrl.Trim().TrimEnd('/')
            : null;
        var gatewayTimeout = SystemSettingsValueParser.ParseInt(gwValues, "identity.sms_gateway.timeout_seconds", 10, 2, 60);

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
            gatewayTimeout);
    }

    private static string ParseTemplate(IReadOnlyDictionary<string, string> values, string key, string fallback)
        => values.TryGetValue(key, out var raw) &&
           !string.IsNullOrWhiteSpace(raw) &&
           raw.Contains("{code}", StringComparison.Ordinal)
            ? raw.Trim()
            : fallback;
}
