using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.Identity.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Identity.Infrastructure;

public class ApplicationIdentityDbContext
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>
{
    public ApplicationIdentityDbContext(
        DbContextOptions<ApplicationIdentityDbContext> options)
        : base(options)
    {
    }

    public DbSet<OtpChallenge> OtpChallenges => Set<OtpChallenge>();

    public DbSet<PhoneLockout> PhoneLockouts => Set<PhoneLockout>();

    public DbSet<VerificationProof> VerificationProofs => Set<VerificationProof>();

    public DbSet<ProvisioningRequest> ProvisioningRequests => Set<ProvisioningRequest>();

    public DbSet<UserSession> UserSessions => Set<UserSession>();

    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    public DbSet<OtpSendLog> OtpSendLogs => Set<OtpSendLog>();

    public DbSet<PasswordRecovery> PasswordRecoveries => Set<PasswordRecovery>();

    public DbSet<PasswordRecoverySendLog> PasswordRecoverySendLogs => Set<PasswordRecoverySendLog>();

    public DbSet<TrustedDevice> TrustedDevices => Set<TrustedDevice>();

    public DbSet<DeviceVerificationChallenge> DeviceVerificationChallenges => Set<DeviceVerificationChallenge>();

    public DbSet<DeviceOtpSendLog> DeviceOtpSendLogs => Set<DeviceOtpSendLog>();

    public DbSet<RestrictedAccessRecord> RestrictedAccessRecords => Set<RestrictedAccessRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.HasDefaultSchema("identity");

        modelBuilder.Entity<ApplicationUser>(b =>
        {
            b.Property(u => u.AccountStatus)
                .HasColumnName("account_status")
                .HasConversion<int>()
                .HasDefaultValue(AccountStatus.Active)
                .IsRequired();

            b.HasIndex(u => u.AccountStatus)
                .HasDatabaseName("ix_aspnetusers_account_status");

            b.ToTable("AspNetUsers", t =>
            {
                t.HasCheckConstraint(
                    "chk_aspnetusers_account_status_is_enabled_sync",
                    "(account_status = 3 AND \"IsEnabled\" = false) OR (account_status IN (1, 2) AND \"IsEnabled\" = true)");
            });
        });

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ApplicationIdentityDbContext).Assembly);
    }
}
