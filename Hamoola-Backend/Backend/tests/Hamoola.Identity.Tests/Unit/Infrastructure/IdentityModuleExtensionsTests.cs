using System.Security.Cryptography;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.Interfaces;
using Hamoola.Identity.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace Hamoola.Identity.Tests.Unit.Infrastructure;

public sealed class IdentityModuleExtensionsTests
{
    [Theory]
    [InlineData("Staging")]
    [InlineData("Production")]
    public async Task AddIdentityModule_InNonDevelopmentEnvironments_ResolvesWithoutThrowing_AndFailsClosedOnlyOnOtpDelivery(
        string environmentName)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddLocalization();

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Port=5434;Database=hamoola_unit_tests;Username=postgres;Password=postgres_dev_password;",
                ["IdentityTokens:Issuer"] = "Hamoola.Identity",
                ["IdentityTokens:Audience"] = "Hamoola.Api",
                ["IdentityTokens:CurrentKeyId"] = "prod-key-1",
                ["IdentityTokens:SigningKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["IdentitySecurity:OtpHmacKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["IdentitySecurity:OtpEncryptionKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["IdentitySecurity:OtpKeyVersion"] = "otp-v1",
                ["IdentitySecurity:ProvisioningHmacKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            })
            .Build();

        var environment = new TestHostEnvironment(environmentName);
        services.AddSingleton<IConfiguration>(configuration);
        services.AddSingleton<IHostEnvironment>(environment);

        services.AddIdentityModule(configuration, environment);

        using var provider = services.BuildServiceProvider();
        using var scope = provider.CreateScope();

        Assert.NotNull(scope.ServiceProvider.GetRequiredService<IAuthService>());
        Assert.NotNull(scope.ServiceProvider.GetRequiredService<IPasswordManagementService>());
        Assert.NotNull(scope.ServiceProvider.GetRequiredService<IVerificationProofService>());

        var otpProvider = scope.ServiceProvider.GetRequiredService<IOtpDeliveryProvider>();
        Assert.IsType<LocalOtpDeliveryProvider>(otpProvider);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            otpProvider.DeliverAsync(
                new DeliveredOtp("+967777123456", "123456", DateTimeOffset.UtcNow.AddMinutes(5), "PasswordRecovery"),
                CancellationToken.None).AsTask());
    }

    private sealed class TestHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "Hamoola.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}

