using System.Security.Cryptography;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Commercial;
using Hamoola.UserManagement.Application.Features.TransportOffices;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Infrastructure.Commercial;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Infrastructure.TransportOffices;
using Hamoola.UserManagement.Infrastructure.Workers;
using Microsoft.EntityFrameworkCore;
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
            Hamoola.BuildingBlocks.Security.ConfiguredKeyLoader.ResolveRequiredKey(
                configuration["RegistrationSecurity:HmacKey"], "RegistrationSecurity:HmacKey"),
            Hamoola.BuildingBlocks.Security.ConfiguredKeyLoader.ResolveRequiredKey(
                configuration["RegistrationSecurity:EncryptionKey"], "RegistrationSecurity:EncryptionKey"),
            configuration["RegistrationSecurity:KeyVersion"] ?? "v1"));
        var documentPresignedHmacKey = environment.IsDevelopment() || environment.IsEnvironment("Testing")
            ? Hamoola.BuildingBlocks.Security.ConfiguredKeyLoader.ResolveConfiguredOrRandomKey(
                configuration["DocumentSecurity:PresignedUrlHmacKey"])
            : Hamoola.BuildingBlocks.Security.ConfiguredKeyLoader.ResolveRequiredKey(
                configuration["DocumentSecurity:PresignedUrlHmacKey"], "DocumentSecurity:PresignedUrlHmacKey");
        services.AddSingleton(
            new Application.Features.TransportCompanies.TransportCompanyDocumentSecurityKeys(documentPresignedHmacKey));
        services.AddSingleton<TimeProvider>(TimeProvider.System);

        services.AddSingleton<InMemoryRegistrationStore>();
        services.AddSingleton<PostgreSqlRegistrationStore>();
        services.AddSingleton<IRegistrationStore>(provider => provider.GetRequiredService<PostgreSqlRegistrationStore>());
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
        services.AddSingleton<PostgreSqlUserProfileStore>();
        services.AddSingleton<IUserProfileStore>(sp => sp.GetRequiredService<PostgreSqlUserProfileStore>());

        services.AddSingleton<PostgreSqlIndividualProfileStore>();
        services.AddSingleton<IIndividualProfileStore>(sp => sp.GetRequiredService<PostgreSqlIndividualProfileStore>());

        services.AddSingleton<PostgreSqlCommercialProfileStore>();
        services.AddSingleton<ICommercialProfileStore>(sp => sp.GetRequiredService<PostgreSqlCommercialProfileStore>());

        services.AddSingleton<PostgreSqlDriverProfileStore>();
        services.AddSingleton<IDriverProfileStore>(sp => sp.GetRequiredService<PostgreSqlDriverProfileStore>());

        services.AddSingleton<PostgreSqlTransportOfficeProfileStore>();
        services.AddSingleton<ITransportOfficeProfileStore>(sp => sp.GetRequiredService<PostgreSqlTransportOfficeProfileStore>());

        services.AddSingleton<PostgreSqlTransportCompanyProfileStore>();
        services.AddSingleton<ITransportCompanyProfileStore>(sp => sp.GetRequiredService<PostgreSqlTransportCompanyProfileStore>());

        services.AddSingleton<IProfileDocumentStore, InMemoryProfileDocumentStore>();
        services.AddSingleton<IProfileVerificationStore, InMemoryProfileVerificationStore>();
        services.AddSingleton<IProfileTypeResolver, ProfileTypeResolver>();

        services.AddSingleton<PostgreSqlUserProfileCreationService>();
        services.AddSingleton<IUserProfileCreationService>(sp => sp.GetRequiredService<PostgreSqlUserProfileCreationService>());
        services.AddSingleton<UserProfileApplicationService>();
        services.AddSingleton<ProfileVerificationApplicationService>();

        // Physical Document Storage & File Integrity (AD-003, AD-017, AD-018, AD-019, AD-020)
        services.Configure<PhysicalStorageOptions>(configuration.GetSection(PhysicalStorageOptions.SectionName));
        services.AddSingleton<IFileIntegrityValidator, FileIntegrityValidator>();
        services.AddSingleton<IPhysicalStorageEngine, PhysicalStorageEngine>();

        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            if (!environment.IsDevelopment() && !environment.IsEnvironment("Testing"))
            {
                throw new InvalidOperationException("ConnectionStrings:DefaultConnection must be configured outside Development/Testing.");
            }

            connectionString = "Host=localhost;Port=5434;Database=hamoola_dev;Username=postgres;Password=postgres_dev_password;";
        }

        services.AddDbContext<UserManagementDbContext>(options =>
        {
            options.UseNpgsql(connectionString, b => b.MigrationsHistoryTable("__EFMigrationsHistory", "user_management"));
        });

        services.AddScoped<DocumentUploadCoordinator>();
        services.AddScoped<IDocumentUploadRecoveryService>(sp => sp.GetRequiredService<DocumentUploadCoordinator>());
        services.AddScoped<IPhysicalDocumentStorageService, PhysicalDocumentStorageService>();
        services.AddScoped<IDocumentReferenceGuard, DocumentReferenceGuard>();
        services.AddScoped<IVerificationSnapshotReader, VerificationSnapshotReader>();
        services.AddScoped<IDriverLicenseVerificationStatusReader, Coordinators.DriverLicenseVerificationStatusReader>();
        services.AddScoped<IFinalDriverVerificationCoordinator, Coordinators.FinalDriverVerificationCoordinator>();
        services.AddScoped<IDriverOperationalEligibilityService, Coordinators.DriverOperationalEligibilityService>();
        services.AddScoped<IVerificationPromotionCoordinator, Coordinators.VerificationPromotionCoordinator>();
        services.AddScoped<IDraftActionRequiredCoordinator, Coordinators.DraftActionRequiredCoordinator>();
        services.AddScoped<IDriverLicensePromotionCoordinator, Coordinators.DriverLicensePromotionCoordinator>();
        services.AddScoped<IDriverLicenseActionRequiredCoordinator, Coordinators.DriverLicenseActionRequiredCoordinator>();
        services.AddScoped<ICommercialVerificationCoordinator, Coordinators.CommercialVerificationCoordinator>();
        services.AddScoped<ICompanyRepresentativeGovernanceCoordinator, Coordinators.CompanyRepresentativeGovernanceCoordinator>();
        services.AddScoped<ITransportOfficeVerificationCoordinator, Coordinators.TransportOfficeVerificationCoordinator>();
        services.AddScoped<ITransportOfficeActionRequiredCoordinator, Coordinators.TransportOfficeActionRequiredCoordinator>();
        services.AddScoped<ITransportOfficeGovernanceCoordinator, Coordinators.TransportOfficeGovernanceCoordinator>();
        services.AddScoped<ITransportLicenseAuthorityService, TransportLicenseAuthorityService>();
        services.AddScoped<ITransportOfficeFoundationDraftService, TransportOfficeFoundationDraftService>();
        services.AddScoped<ITransportOfficeLicenseDraftService, TransportOfficeLicenseDraftService>();
        services.AddScoped<ITransportOfficeOperationalEligibilityService, TransportOfficeOperationalEligibilityService>();
        services.AddScoped<ICommercialActivityCatalogService, CommercialActivityCatalogService>();
        services.AddScoped<ICompanyLegalFormCatalogService, CompanyLegalFormCatalogService>();
        services.AddScoped<CommercialActivityCatalogSeeder>();
        services.AddScoped<ICommercialMerchantDraftService, CommercialMerchantDraftService>();
        services.AddScoped<IUserProfileDraftService, UserProfileDraftService>();
        services.AddScoped<IDriverLicenseDraftService, DriverLicenseDraftService>();
        services.AddScoped<ITransportCompanyVerificationCoordinator, Coordinators.TransportCompanyVerificationCoordinator>();
        services.AddScoped<ITransportCompanyActionRequiredCoordinator, Coordinators.TransportCompanyActionRequiredCoordinator>();
        services.AddScoped<ITransportCompanyGovernanceCoordinator, Coordinators.TransportCompanyGovernanceCoordinator>();
        services.AddScoped<Application.Features.TransportCompanies.ITransportCompanyDocumentService, TransportCompanies.TransportCompanyDocumentService>();
        services.AddScoped<Application.Features.TransportCompanies.ITransportCompanyFoundationDraftService, TransportCompanies.TransportCompanyFoundationDraftService>();
        services.AddScoped<Application.Features.TransportCompanies.ITransportCompanyLicenseDraftService, TransportCompanies.TransportCompanyLicenseDraftService>();
        services.AddScoped<TransportCompanies.TransportCompanyOperationalEligibilityService>();
        services.AddScoped<Application.Features.TransportCompanies.ITransportCompanyOperationalEligibilityService>(
            sp => sp.GetRequiredService<TransportCompanies.TransportCompanyOperationalEligibilityService>());
        services.AddScoped<ITransportCompanyOperationalGate>(
            sp => sp.GetRequiredService<TransportCompanies.TransportCompanyOperationalEligibilityService>());
        services.AddScoped<Application.Features.TransportCompanies.ITransportCompanyRegistrationService, TransportCompanies.TransportCompanyRegistrationService>();
        services.AddHostedService<DocumentCleanupWorker>();
        services.AddHostedService<DocumentUploadRecoveryWorker>();
        services.AddHostedService<DraftInactivityWorker>();
        services.AddSingleton<DailyTransitionSweeper>();
        services.AddHostedService(sp => sp.GetRequiredService<DailyTransitionSweeper>());
        services.AddSingleton<VerificationCaseIngestionRetryWorker>();
        services.AddSingleton<IVerificationCaseIngestionRetryService>(sp => sp.GetRequiredService<VerificationCaseIngestionRetryWorker>());
        services.AddHostedService(sp => sp.GetRequiredService<VerificationCaseIngestionRetryWorker>());

        return services;
    }
}
