using System.Collections.Concurrent;
using System.Text.RegularExpressions;
using Hamoola.Identity.Application;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Hamoola.Api.IntegrationTests.Infrastructure;

public sealed class TestLogSink
{
    public ConcurrentQueue<string> Messages { get; } = new();

    public void Add(string message) => Messages.Enqueue(message);

    public string? ExtractLatestDevOtp(string? phoneNumber = null)
    {
        var devOtpLines = Messages
            .Where(m => m.Contains("[DEV-OTP]"))
            .Reverse()
            .ToList();

        foreach (var line in devOtpLines)
        {
            var match = Regex.Match(line, @"OTP Code:\s*(\d+)");
            if (match.Success)
            {
                return match.Groups[1].Value;
            }
        }

        return null;
    }
}

public sealed class TestCaptureLoggerProvider(TestLogSink sink) : ILoggerProvider
{
    public ILogger CreateLogger(string categoryName) => new TestCaptureLogger(categoryName, sink);

    public void Dispose() { }

    private sealed class TestCaptureLogger(string categoryName, TestLogSink sink) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            var msg = formatter(state, exception);
            sink.Add(msg);
        }
    }
}

public class PostgreSqlHamoolaWebApplicationFactory : WebApplicationFactory<Program>
{
    public const string TestConnectionString =
        "Host=localhost;Port=5434;Database=hamoola_test;Username=postgres;Password=postgres_dev_password;";

    public static void EnsureIsolatedTestDatabase(string connectionString)
    {
        if (connectionString.Contains("hamoola_dev", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "SAFETY GUARD: Integration tests are strictly forbidden from connecting to 'hamoola_dev'. Use 'hamoola_test'.");
        }
    }

    private static readonly string DefaultTestOtpHmacKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
    private static readonly string DefaultTestOtpEncKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
    private static readonly string DefaultTestProvHmacKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
    private static readonly string DefaultTestRegHmacKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
    private static readonly string DefaultTestRegEncKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
    private static readonly string DefaultTestDocPresignedHmacKey = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));

    private readonly string _isolatedStoragePath = Path.Combine(
        Path.GetTempPath(),
        "HamoolaPgIntegrationStorage_" + Guid.NewGuid().ToString("N"));
    private readonly IReadOnlyDictionary<string, string?>? _configOverrides;
    private readonly Action<IServiceCollection>? _configureServices;

    public PostgreSqlHamoolaWebApplicationFactory()
    {
    }

    internal PostgreSqlHamoolaWebApplicationFactory(
        IReadOnlyDictionary<string, string?> configOverrides,
        Action<IServiceCollection>? configureServices = null)
    {
        _configOverrides = configOverrides;
        _configureServices = configureServices;
    }

    public TestLogSink LogSink { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");

        var effectiveConn = _configOverrides is not null &&
            _configOverrides.TryGetValue("ConnectionStrings:DefaultConnection", out var customConn) &&
            !string.IsNullOrWhiteSpace(customConn)
                ? customConn!
                : TestConnectionString;

        EnsureIsolatedTestDatabase(effectiveConn);

        var baseSettings = new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = effectiveConn,
            ["Storage:RootPath"] = _isolatedStoragePath,
            ["RateLimits:RegistrationStartPerIpPerHour"] = "1000",
            ["RateLimits:RegistrationVerificationPerIpPerHour"] = "1000",
            ["RateLimits:IdentityLoginPerIpPerWindow"] = "1000",
            ["IdentitySecurity:OtpHmacKey"] = DefaultTestOtpHmacKey,
            ["IdentitySecurity:OtpEncryptionKey"] = DefaultTestOtpEncKey,
            ["IdentitySecurity:OtpKeyVersion"] = "test-otp-v1",
            ["IdentitySecurity:ProvisioningHmacKey"] = DefaultTestProvHmacKey,
            ["RegistrationSecurity:HmacKey"] = DefaultTestRegHmacKey,
            ["RegistrationSecurity:EncryptionKey"] = DefaultTestRegEncKey,
            ["RegistrationSecurity:KeyVersion"] = "test-reg-v1",
            ["DocumentSecurity:PresignedUrlHmacKey"] = DefaultTestDocPresignedHmacKey
        };

        // UseSetting runs BEFORE WebApplication.CreateBuilder(args) reads builder.Configuration in Program.cs
        foreach (var kvp in baseSettings)
        {
            if (kvp.Value is not null)
            {
                builder.UseSetting(kvp.Key, kvp.Value);
            }
        }

        if (_configOverrides is not null)
        {
            foreach (var kvp in _configOverrides)
            {
                if (kvp.Value is not null)
                {
                    builder.UseSetting(kvp.Key, kvp.Value);
                }
            }
        }

        builder.ConfigureAppConfiguration((context, config) =>
        {
            config.AddInMemoryCollection(baseSettings);

            if (_configOverrides is not null)
            {
                config.AddInMemoryCollection(_configOverrides);
            }
        });

        builder.ConfigureLogging(logging =>
        {
            logging.AddProvider(new TestCaptureLoggerProvider(LogSink));
        });

        if (_configureServices is not null)
        {
            builder.ConfigureServices(_configureServices);
        }
    }
}

