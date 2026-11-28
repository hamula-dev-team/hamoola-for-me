using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Hamoola.UserManagement.Tests.Unit.Drafts;

public sealed class TestStorageFixture : IDisposable
{
    public string RootPath { get; }
    public PhysicalStorageOptions Options { get; }
    public PhysicalStorageEngine StorageEngine { get; }
    public FileIntegrityValidator Validator { get; }

    public TestStorageFixture()
    {
        RootPath = Path.Combine(Path.GetTempPath(), "HamoolaDraftStorageTest_" + Guid.NewGuid().ToString("N"));
        Options = new PhysicalStorageOptions
        {
            RootPath = RootPath,
            TempDirectoryName = "temp",
            MaxFileSizeBytes = 10 * 1024 * 1024,
            MinFileSizeBytes = 1,
            AllowedExtensions = [".jpg", ".jpeg", ".png", ".pdf"],
            TempFileRetentionHours = 24,
            CleanupIntervalMinutes = 60
        };
        var optionsWrapper = Microsoft.Extensions.Options.Options.Create(Options);
        Validator = new FileIntegrityValidator(optionsWrapper);
        StorageEngine = new PhysicalStorageEngine(optionsWrapper, Validator, NullLogger<PhysicalStorageEngine>.Instance);
    }

    public static byte[] ValidPngBytes(int size = 1024)
    {
        var bytes = new byte[Math.Max(size, 8)];
        byte[] header = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        Array.Copy(header, bytes, header.Length);
        return bytes;
    }

    public static byte[] ValidPdfBytes(int size = 1024)
    {
        var bytes = new byte[Math.Max(size, 8)];
        byte[] header = [0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x37];
        Array.Copy(header, bytes, header.Length);
        return bytes;
    }

    public void Dispose()
    {
        try
        {
            if (Directory.Exists(RootPath))
            {
                Directory.Delete(RootPath, recursive: true);
            }
        }
        catch
        {
            // Ignore cleanup errors
        }
    }
}

public static class TestDbContextHelper
{
    public const string ConnectionString = "Host=localhost;Port=5434;Database=hamoola_unit_tests;Username=postgres;Password=postgres_dev_password;";

    public static void EnsureIsolatedUnitDatabase(string connectionString)
    {
        if (connectionString.Contains("hamoola_dev", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "SAFETY GUARD: Unit tests are strictly forbidden from connecting to 'hamoola_dev'. Use 'hamoola_unit_tests' or an in-memory provider.");
        }
    }

    public static UserManagementDbContext CreateDbContext()
    {
        EnsureIsolatedUnitDatabase(ConnectionString);
        var options = new DbContextOptionsBuilder<UserManagementDbContext>()
            .UseNpgsql(ConnectionString)
            .Options;

        return new UserManagementDbContext(options);
    }

    public static async Task<UserProfile> CreateTestProfileAsync(
        UserManagementDbContext dbContext,
        UserProfileType profileType = UserProfileType.Customer,
        string fullName = "Test User")
    {
        var profile = new UserProfile
        {
            Id = Guid.NewGuid(),
            UserId = Guid.NewGuid(),
            FullName = fullName,
            AccountType = profileType switch
            {
                UserProfileType.Customer => UserAccountType.Customer,
                UserProfileType.IndividualMerchant => UserAccountType.IndividualMerchant,
                UserProfileType.CompanyMerchant => UserAccountType.CompanyMerchant,
                UserProfileType.Driver => UserAccountType.Driver,
                UserProfileType.TransportOffice => UserAccountType.TransportOffice,
                UserProfileType.TransportCompany => UserAccountType.TransportCompany,
                _ => throw new ArgumentOutOfRangeException(nameof(profileType), profileType, null)
            },
            ProfileType = profileType,
            VerificationStatus = "Unverified",
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        dbContext.UserProfiles.Add(profile);
        await dbContext.SaveChangesAsync();
        return profile;
    }
}

