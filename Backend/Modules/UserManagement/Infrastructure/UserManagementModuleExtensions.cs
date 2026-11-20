using System.Security.Cryptography;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.UserManagement.Infrastructure;

public static class UserManagementModuleExtensions
{
    public static IServiceCollection AddUserManagementModule(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        var accessTokenLifetime = configuration.GetValue<TimeSpan?>("Registration:AccessTokenLifetime");
        if (!environment.IsDevelopment() && !environment.IsEnvironment("Testing") && accessTokenLifetime is null)
        {
            throw new InvalidOperationException(
                "Registration:AccessTokenLifetime must be explicitly configured outside Development/Testing.");
        }

        if (!environment.IsDevelopment() && !environment.IsEnvironment("Testing"))
        {
            throw new InvalidOperationException(
                "The in-memory User Management module is development/test only.");
        }

        var options = configuration.GetSection("Registration").Get<RegistrationOptions>() ?? new RegistrationOptions();
        if (accessTokenLifetime is not null)
        {
            options.AccessTokenLifetime = accessTokenLifetime.Value;
        }
        if (options.AccessTokenLifetime <= TimeSpan.Zero || options.IdempotencyRetention <= TimeSpan.Zero)
        {
            throw new InvalidOperationException("Registration token and idempotency lifetimes must be positive.");
        }

        if (options.ApprovedTermsVersions.Length == 0)
        {
            throw new InvalidOperationException("At least one approved development TermsVersion must be configured.");
        }

        services.AddSingleton(options);
        services.AddSingleton<RegistrationSecurityKeys>(new RegistrationSecurityKeys(
            RandomNumberGenerator.GetBytes(32),
            RandomNumberGenerator.GetBytes(32),
            $"ephemeral-{Guid.NewGuid():N}"));
        services.AddSingleton<TimeProvider>(TimeProvider.System);

        services.AddSingleton<InMemoryRegistrationStore>();
        services.AddSingleton<IRegistrationStore>(provider => provider.GetRequiredService<InMemoryRegistrationStore>());
        services.AddSingleton<IRegistrationTokenProtector, RegistrationTokenProtector>();
        services.AddSingleton<IRegistrationEligibilityService, RegistrationEligibilityService>();
        services.AddSingleton<StartRegistrationService>();
        services.AddSingleton<RegistrationSessionService>();
        services.AddSingleton<IRegistrationSessionService>(provider =>
            provider.GetRequiredService<RegistrationSessionService>());
        services.AddSingleton<RegistrationPhoneVerificationService>();
        services.AddSingleton<IRegistrationPhoneVerificationService>(provider =>
            provider.GetRequiredService<RegistrationPhoneVerificationService>());
        services.AddSingleton<RegistrationRecoveryService>();
        services.AddScoped<CompleteRegistrationService>();
        services.AddHostedService<RegistrationCleanupService>();
        services.AddHostedService<RegistrationProfileRetryService>();

        services.AddSingleton<InMemoryProfileData>();
        services.AddSingleton<IUserProfileStore, InMemoryUserProfileStore>();
        services.AddSingleton<IIndividualProfileStore, InMemoryIndividualProfileStore>();
        services.AddSingleton<ICommercialProfileStore, InMemoryCommercialProfileStore>();
        services.AddSingleton<IDriverProfileStore, InMemoryDriverProfileStore>();
        services.AddSingleton<ITransportOfficeProfileStore, InMemoryTransportOfficeProfileStore>();
        services.AddSingleton<IProfileDocumentStore, InMemoryProfileDocumentStore>();
        services.AddSingleton<IProfileVerificationStore, InMemoryProfileVerificationStore>();
        services.AddSingleton<IProfileTypeResolver, ProfileTypeResolver>();
        services.AddSingleton<IUserProfileCreationService, UserProfileCreationService>();
        services.AddSingleton<UserProfileApplicationService>();
        services.AddSingleton<ProfileVerificationApplicationService>();

        return services;
    }
}
