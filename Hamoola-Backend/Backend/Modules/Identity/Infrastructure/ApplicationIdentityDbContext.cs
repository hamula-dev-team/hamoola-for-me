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

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.HasDefaultSchema("identity");

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ApplicationIdentityDbContext).Assembly);
    }
}
