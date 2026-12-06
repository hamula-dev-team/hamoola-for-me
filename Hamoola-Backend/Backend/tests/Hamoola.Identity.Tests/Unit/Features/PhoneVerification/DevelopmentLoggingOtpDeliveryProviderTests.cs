using Hamoola.Identity.Application;
using Hamoola.Identity.Infrastructure;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Xunit;

namespace Hamoola.Identity.Tests.Unit.Features.PhoneVerification;

public sealed class DevelopmentLoggingOtpDeliveryProviderTests
{
    private sealed class TestHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Development";
        public string ApplicationName { get; set; } = "Hamoola.Tests";
        public string ContentRootPath { get; set; } = string.Empty;
        public IFileProvider ContentRootFileProvider { get; set; } = null!;
    }

    private sealed class TestLogger<T> : ILogger<T>
    {
        public List<(LogLevel Level, string Message)> Logs { get; } = new();

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            Logs.Add((logLevel, formatter(state, exception)));
        }
    }

    [Fact]
    public async Task DeliverAsync_InDevelopment_LogsOtpAndMaskedPhone()
    {
        // Arrange
        var env = new TestHostEnvironment { EnvironmentName = "Development" };
        var logger = new TestLogger<DevelopmentLoggingOtpDeliveryProvider>();
        var provider = new DevelopmentLoggingOtpDeliveryProvider(logger, env);

        var expiresAt = DateTimeOffset.UtcNow.AddMinutes(5);
        var deliveredOtp = new DeliveredOtp("+967777123456", "849201", expiresAt, "Registration");

        // Act
        await provider.DeliverAsync(deliveredOtp, CancellationToken.None);

        // Assert
        Assert.Single(logger.Logs);
        var log = logger.Logs[0];
        Assert.Equal(LogLevel.Warning, log.Level);
        Assert.Contains("[DEV-OTP]", log.Message);
        Assert.Contains("OTP Code: 849201", log.Message);
        Assert.Contains("+967*******56", log.Message);
        Assert.DoesNotContain("7771234", log.Message);
    }

    [Fact]
    public async Task DeliverAsync_OutsideDevelopment_ThrowsInvalidOperationException()
    {
        // Arrange
        var env = new TestHostEnvironment { EnvironmentName = "Production" };
        var logger = new TestLogger<DevelopmentLoggingOtpDeliveryProvider>();
        var provider = new DevelopmentLoggingOtpDeliveryProvider(logger, env);

        var deliveredOtp = new DeliveredOtp("+967777123456", "849201", DateTimeOffset.UtcNow.AddMinutes(5));

        // Act & Assert
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(
            () => provider.DeliverAsync(deliveredOtp, CancellationToken.None).AsTask());

        Assert.Contains("Development environment only", ex.Message);
        Assert.Empty(logger.Logs);
    }

    [Fact]
    public async Task DeliverAsync_WhenCancelled_ThrowsOperationCanceledException()
    {
        // Arrange
        var env = new TestHostEnvironment { EnvironmentName = "Development" };
        var logger = new TestLogger<DevelopmentLoggingOtpDeliveryProvider>();
        var provider = new DevelopmentLoggingOtpDeliveryProvider(logger, env);

        using var cts = new CancellationTokenSource();
        cts.Cancel();

        var deliveredOtp = new DeliveredOtp("+967777123456", "849201", DateTimeOffset.UtcNow.AddMinutes(5));

        // Act & Assert
        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => provider.DeliverAsync(deliveredOtp, cts.Token).AsTask());

        Assert.Empty(logger.Logs);
    }

    [Theory]
    [InlineData("+967777123456", "+967*******56")]
    [InlineData("+967711223344", "+967*******44")]
    [InlineData("1234567890", "1234****90")]
    [InlineData("123456", "******")]
    [InlineData("123", "***")]
    [InlineData("", "")]
    [InlineData(null, "")]
    public void MaskPhoneNumber_CorrectlyMasksNumbers(string? input, string expected)
    {
        var result = DevelopmentLoggingOtpDeliveryProvider.MaskPhoneNumber(input);
        Assert.Equal(expected, result);
    }
}

