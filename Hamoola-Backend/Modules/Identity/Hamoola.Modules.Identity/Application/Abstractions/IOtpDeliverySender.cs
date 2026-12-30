using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record OtpDeliveryMessage(
    string CountryCode,
    string PhoneNumber,
    string Code,
    int ExpirySeconds,
    string Language,
    string DeliveryProvider,
    bool DevPreviewEnabled,
    string SmsBrand,
    string SmsTemplate,
    string? GatewayBaseUrl,
    int GatewayTimeoutSeconds,
    string? GatewayUsername = null,
    string? GatewayPassword = null,
    string? GatewayDeviceId = null);

public sealed record OtpDeliveryResult(string? DevPreviewCode);

public interface IOtpDeliverySender
{
    Task<Result<OtpDeliveryResult>> SendAsync(OtpDeliveryMessage message, CancellationToken cancellationToken);
}
