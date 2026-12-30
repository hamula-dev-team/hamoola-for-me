namespace Hamoola.Modules.Identity.Application.Abstractions;

public static class OtpDeliveryProviderNames
{
    public const string DevPreview = "DEV_PREVIEW";
    public const string AndroidSmsGateway = "ANDROID_SMS_GATEWAY";
}

public sealed record OtpPolicy(
    int CodeLength,
    int ExpirySeconds,
    int MaxAttempts,
    int ResendCooldownSeconds,
    int MaxRequestsPerHour,
    int SetupTokenMinutes,
    string DeliveryProvider,
    bool DevPreviewEnabled,
    string SmsBrandAr,
    string SmsBrandEn,
    string SmsTemplateAr,
    string SmsTemplateEn,
    string? GatewayBaseUrl,
    int GatewayTimeoutSeconds,
    string? GatewayUsername = null,
    string? GatewayPassword = null,
    string? GatewayDeviceId = null);

/// <summary>
/// Provides live OTP configuration from <c>settings.entries</c>.
/// </summary>
public interface IOtpPolicyProvider
{
    Task<OtpPolicy> GetPolicyAsync(CancellationToken cancellationToken);
}
