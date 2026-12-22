using System.Globalization;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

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
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    public const string HttpClientName = "AndroidSmsGateway";

    public async Task<Result<OtpDeliveryResult>> SendAsync(
        OtpDeliveryMessage message,
        CancellationToken cancellationToken)
    {
        if (string.Equals(message.DeliveryProvider, OtpDeliveryProviderNames.AndroidSmsGateway, StringComparison.OrdinalIgnoreCase))
        {
            return await SendViaAndroidGatewayAsync(message, cancellationToken);
        }

        var previewCode = hostEnvironment.IsDevelopment() && message.DevPreviewEnabled
            ? message.Code
            : null;

        return Result.Success(new OtpDeliveryResult(previewCode));
    }

    private async Task<Result<OtpDeliveryResult>> SendViaAndroidGatewayAsync(
        OtpDeliveryMessage message,
        CancellationToken cancellationToken)
    {
        var opts = gatewayOptions.Value;
        var resolvedBaseUrl = !string.IsNullOrWhiteSpace(message.GatewayBaseUrl)
            ? message.GatewayBaseUrl
            : opts.BaseUrl;

        if (string.IsNullOrWhiteSpace(resolvedBaseUrl) ||
            string.IsNullOrWhiteSpace(opts.Username) ||
            string.IsNullOrWhiteSpace(opts.Password))
        {
            logger.LogError("Android SMS Gateway is selected in system settings, but gateway URL or credentials are missing.");
            return Result.Failure<OtpDeliveryResult>(
                DomainError.ServiceUnavailable(IdentityErrors.OtpResendDeliveryFailed));
        }

        var minutes = Math.Max(1, (int)Math.Ceiling(message.ExpirySeconds / 60.0));
        var smsText = message.SmsTemplate
            .Replace("{brand}", message.SmsBrand, StringComparison.Ordinal)
            .Replace("{code}", message.Code, StringComparison.Ordinal)
            .Replace("{minutes}", minutes.ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal)
            .Replace("{seconds}", message.ExpirySeconds.ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal);

        var baseUri = new Uri(resolvedBaseUrl.TrimEnd('/') + "/");
        var endpointUri = new Uri(baseUri, "message");

        var credentials = Convert.ToBase64String(Encoding.ASCII.GetBytes($"{opts.Username}:{opts.Password}"));
        var payloadJson = JsonSerializer.Serialize(new
        {
            textMessage = new { text = smsText },
            phoneNumbers = new[] { message.CountryCode + message.PhoneNumber }
        }, PayloadJsonOptions);

        using var request = new HttpRequestMessage(HttpMethod.Post, endpointUri)
        {
            Content = new StringContent(payloadJson, Encoding.UTF8, "application/json")
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic", credentials);

        try
        {
            var timeoutSeconds = message.GatewayTimeoutSeconds is >= 2 and <= 60
                ? message.GatewayTimeoutSeconds
                : Math.Clamp(opts.TimeoutSeconds, 2, 60);

            var client = httpClientFactory.CreateClient(HttpClientName);
            client.Timeout = TimeSpan.FromSeconds(timeoutSeconds);

            using var response = await client.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning(
                    "Android SMS Gateway rejected message dispatch with HTTP status {StatusCode}.",
                    (int)response.StatusCode);

                return Result.Failure<OtpDeliveryResult>(
                    DomainError.ServiceUnavailable(IdentityErrors.OtpResendDeliveryFailed));
            }

            return Result.Success(new OtpDeliveryResult(null));
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("Android SMS Gateway request timed out.");
            return Result.Failure<OtpDeliveryResult>(
                DomainError.ServiceUnavailable(IdentityErrors.OtpResendDeliveryFailed));
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "Failed to reach Android SMS Gateway local server.");
            return Result.Failure<OtpDeliveryResult>(
                DomainError.ServiceUnavailable(IdentityErrors.OtpResendDeliveryFailed));
        }
    }
}
