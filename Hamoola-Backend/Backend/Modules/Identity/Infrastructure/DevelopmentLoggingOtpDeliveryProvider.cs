using Hamoola.Identity.Application;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.Identity.Infrastructure;

/// <summary>
/// Development-only OTP delivery provider that logs the generated OTP to the terminal/logger
/// instead of sending via external SMS or WhatsApp services.
/// </summary>
public sealed class DevelopmentLoggingOtpDeliveryProvider : IOtpDeliveryProvider
{
    private readonly ILogger<DevelopmentLoggingOtpDeliveryProvider> _logger;
    private readonly IHostEnvironment _environment;

    public DevelopmentLoggingOtpDeliveryProvider(
        ILogger<DevelopmentLoggingOtpDeliveryProvider> logger,
        IHostEnvironment environment)
    {
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _environment = environment ?? throw new ArgumentNullException(nameof(environment));
    }

    public ValueTask DeliverAsync(DeliveredOtp message, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (!_environment.IsDevelopment())
        {
            throw new InvalidOperationException(
                $"DevelopmentLoggingOtpDeliveryProvider is strictly intended for Development environment only. Current environment: {_environment.EnvironmentName}");
        }

        ArgumentNullException.ThrowIfNull(message);

        var maskedPhone = MaskPhoneNumber(message.PhoneNumberE164);

        _logger.LogWarning(
            "================================================================================\n" +
            "[DEV-OTP] Phone: {MaskedPhone} | Purpose: {Purpose} | OTP Code: {OtpCode} | ExpiresAtUtc: {ExpiresAtUtc:O} | Environment: {Environment}\n" +
            "================================================================================",
            maskedPhone,
            message.Purpose,
            message.Code,
            message.ExpiresAtUtc,
            _environment.EnvironmentName);

        return ValueTask.CompletedTask;
    }

    /// <summary>
    /// Masks the middle digits of the phone number for secure logging while showing prefix and suffix.
    /// </summary>
    public static string MaskPhoneNumber(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone))
        {
            return string.Empty;
        }

        if (phone.Length <= 6)
        {
            return new string('*', phone.Length);
        }

        return string.Concat(phone.AsSpan(0, 4), new string('*', phone.Length - 6), phone.AsSpan(phone.Length - 2));
    }
}

