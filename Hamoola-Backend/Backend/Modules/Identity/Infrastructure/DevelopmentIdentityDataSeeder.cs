using Hamoola.Identity.Application;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.Identity.Infrastructure;

/// <summary>
/// Development-only data seeder for provisioning local administrative accounts (Reviewer, SuperAdmin)
/// into PostgreSQL with strong credentials and proper roles.
/// Strictly disabled outside the Development environment.
/// </summary>
public sealed class DevelopmentIdentityDataSeeder
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IConfiguration _configuration;
    private readonly IHostEnvironment _environment;
    private readonly ILogger<DevelopmentIdentityDataSeeder> _logger;

    public DevelopmentIdentityDataSeeder(
        UserManager<ApplicationUser> userManager,
        IConfiguration configuration,
        IHostEnvironment environment,
        ILogger<DevelopmentIdentityDataSeeder> logger)
    {
        _userManager = userManager;
        _configuration = configuration;
        _environment = environment;
        _logger = logger;
    }

    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        if (!_environment.IsDevelopment())
        {
            _logger.LogWarning("DevelopmentIdentityDataSeeder is strictly disabled outside Development environment.");
            return;
        }

        var reviewerSection = _configuration.GetSection("DevelopmentAdministrativeAccounts:Reviewer");
        var superAdminSection = _configuration.GetSection("DevelopmentAdministrativeAccounts:SuperAdmin");

        await EnsureUserAsync(
            reviewerSection.GetValue<Guid>("UserId"),
            reviewerSection.GetValue<string>("PhoneNumber"),
            Environment.GetEnvironmentVariable("HAMOOLA_DEV_REVIEWER_PASS")
                ?? reviewerSection.GetValue<string>("DefaultPassword"),
            "Reviewer");

        await EnsureUserAsync(
            superAdminSection.GetValue<Guid>("UserId"),
            superAdminSection.GetValue<string>("PhoneNumber"),
            Environment.GetEnvironmentVariable("HAMOOLA_DEV_SUPERADMIN_PASS")
                ?? superAdminSection.GetValue<string>("DefaultPassword"),
            "SuperAdmin");
    }

    private async Task EnsureUserAsync(Guid userId, string? phoneNumber, string? password, string roleDescription)
    {
        if (userId == Guid.Empty || string.IsNullOrWhiteSpace(phoneNumber) || string.IsNullOrWhiteSpace(password))
        {
            return;
        }

        var existingUser = await _userManager.FindByIdAsync(userId.ToString());
        if (existingUser is null)
        {
            existingUser = await _userManager.FindByNameAsync(phoneNumber);
        }

        if (existingUser is not null)
        {
            if (!existingUser.CanAuthenticate)
            {
                existingUser.ApplyAccountStatus(AccountStatus.Active);
                await _userManager.UpdateAsync(existingUser);
            }
            return;
        }

        var user = new ApplicationUser
        {
            Id = userId,
            UserName = phoneNumber,
            PhoneNumber = phoneNumber,
            PhoneNumberConfirmed = true,
            CreatedAt = DateTime.UtcNow,
            LockoutEnabled = true
        };

        var result = await _userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            _logger.LogError(
                "Failed to seed development {Role} account: {Errors}",
                roleDescription,
                string.Join(", ", result.Errors.Select(e => e.Description)));
            return;
        }

        _logger.LogInformation(
            "Development administrative account ({Role}) created successfully in PostgreSQL (Environment: Development).",
            roleDescription);
    }
}

