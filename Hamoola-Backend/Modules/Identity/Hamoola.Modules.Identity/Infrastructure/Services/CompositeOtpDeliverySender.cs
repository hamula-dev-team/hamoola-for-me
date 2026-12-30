using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

internal sealed record GatewayDispatchOutcome(
    bool Delivered,
    bool IsMissingConfig,
    string Endpoint,
    string Detail);

/// <summary>
/// Dispatches OTP SMS messages via either local <c>DEV_PREVIEW</c> mode or the configured Android SMS Gateway.
/// </summary>
internal sealed class CompositeOtpDeliverySender(
    IHttpClientFactory httpClientFactory,
    IOptions<SmsGatewayOptions> gatewayOptions,
    IHostEnvironment hostEnvironment,
    ILogger<CompositeOtpDeliverySender> logger) : IOtpDeliverySender
{
    private static readonly JsonSerializerOptions PayloadJsonOptions = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    public const string HttpClientName = "AndroidSmsGateway";

    public async Task<Result<OtpDeliveryResult>> SendAsync(
        OtpDeliveryMessage message,
        CancellationToken cancellationToken)
    {
        if (string.Equals(message.DeliveryProvider, OtpDeliveryProviderNames.AndroidSmsGateway, StringComparison.OrdinalIgnoreCase))
        {
            var minutes = Math.Max(1, (int)Math.Ceiling(message.ExpirySeconds / 60.0));
            var smsText = message.SmsTemplate
                .Replace("{brand}", message.SmsBrand, StringComparison.Ordinal)
                .Replace("{code}", message.Code, StringComparison.Ordinal)
                .Replace("{minutes}", minutes.ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal)
                .Replace("{seconds}", message.ExpirySeconds.ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal);

            var outcome = await DispatchViaAndroidGatewayAsync(
                message.CountryCode + message.PhoneNumber,
                smsText,
                message.GatewayBaseUrl,
                message.GatewayUsername,
                message.GatewayPassword,
                message.GatewayDeviceId,
                message.GatewayTimeoutSeconds,
                cancellationToken);

            return outcome.Delivered
                ? Result.Success(new OtpDeliveryResult(null))
                : Result.Failure<OtpDeliveryResult>(DomainError.ServiceUnavailable(IdentityErrors.OtpResendDeliveryFailed));
        }

        var previewCode = hostEnvironment.IsDevelopment() && message.DevPreviewEnabled
            ? message.Code
            : null;

        return Result.Success(new OtpDeliveryResult(previewCode));
    }

    internal async Task<GatewayDispatchOutcome> DispatchViaAndroidGatewayAsync(
        string recipientPhoneNumber,
        string smsText,
        string? gatewayBaseUrl,
        string? gatewayUsername,
        string? gatewayPassword,
        string? gatewayDeviceId,
        int gatewayTimeoutSeconds,
        CancellationToken cancellationToken)
    {
        var opts = gatewayOptions.Value;
        var resolvedBaseUrl = !string.IsNullOrWhiteSpace(gatewayBaseUrl)
            ? gatewayBaseUrl.Trim()
            : opts.BaseUrl?.Trim();
        var resolvedUsername = !string.IsNullOrWhiteSpace(gatewayUsername)
            ? gatewayUsername.Trim()
            : opts.Username?.Trim();
        var resolvedPassword = !string.IsNullOrWhiteSpace(gatewayPassword)
            ? gatewayPassword
            : opts.Password;
        var resolvedDeviceId = !string.IsNullOrWhiteSpace(gatewayDeviceId)
            ? gatewayDeviceId.Trim()
            : opts.DeviceId?.Trim();

        if (string.IsNullOrWhiteSpace(resolvedBaseUrl) ||
            string.IsNullOrWhiteSpace(resolvedUsername) ||
            string.IsNullOrWhiteSpace(resolvedPassword))
        {
            logger.LogError("Android SMS Gateway is selected in system settings, but gateway URL or credentials are missing.");
            return new GatewayDispatchOutcome(
                false,
                true,
                resolvedBaseUrl ?? string.Empty,
                "Gateway base URL, username, or password is missing.");
        }

        var isCloudGateway = resolvedBaseUrl.Contains("/3rdparty/v1", StringComparison.OrdinalIgnoreCase)
            || resolvedBaseUrl.Contains("sms-gate.app", StringComparison.OrdinalIgnoreCase);
        var relativeEndpoint = isCloudGateway ? "messages" : "message";

        if (!Uri.TryCreate(resolvedBaseUrl.TrimEnd('/') + "/", UriKind.Absolute, out var baseUri))
        {
            logger.LogError("Android SMS Gateway base URL is invalid.");
            return new GatewayDispatchOutcome(false, true, resolvedBaseUrl, "Gateway base URL is not a valid absolute URI.");
        }

        var endpointUri = new Uri(baseUri, relativeEndpoint);
        var credentials = Convert.ToBase64String(Encoding.ASCII.GetBytes($"{resolvedUsername}:{resolvedPassword}"));
        var payloadJson = JsonSerializer.Serialize(new
        {
            textMessage = new { text = smsText },
            phoneNumbers = new[] { recipientPhoneNumber },
            deviceId = string.IsNullOrWhiteSpace(resolvedDeviceId) ? null : resolvedDeviceId
        }, PayloadJsonOptions);

        using var request = new HttpRequestMessage(HttpMethod.Post, endpointUri)
        {
            Content = new StringContent(payloadJson, Encoding.UTF8, "application/json")
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic", credentials);

        try
        {
            var timeoutSeconds = gatewayTimeoutSeconds is >= 2 and <= 60
                ? gatewayTimeoutSeconds
                : Math.Clamp(opts.TimeoutSeconds, 2, 60);

            var client = httpClientFactory.CreateClient(HttpClientName);
            client.Timeout = TimeSpan.FromSeconds(timeoutSeconds);

            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                var statusCode = (int)response.StatusCode;
                logger.LogWarning(
                    "Android SMS Gateway rejected message dispatch with HTTP status {StatusCode}.",
                    statusCode);

                return new GatewayDispatchOutcome(
                    false,
                    false,
                    endpointUri.ToString(),
                    $"Gateway returned HTTP {statusCode} ({response.ReasonPhrase}).");
            }

            return new GatewayDispatchOutcome(
                true,
                false,
                endpointUri.ToString(),
                $"Gateway accepted message with HTTP {(int)response.StatusCode}.");
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("Android SMS Gateway request timed out.");
            return new GatewayDispatchOutcome(false, false, endpointUri.ToString(), "Gateway request timed out.");
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "Failed to reach Android SMS Gateway.");
            return new GatewayDispatchOutcome(false, false, endpointUri.ToString(), $"Failed to reach gateway: {ex.Message}");
        }
    }
}
