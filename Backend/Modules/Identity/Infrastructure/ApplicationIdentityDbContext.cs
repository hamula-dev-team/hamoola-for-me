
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

    public DbSet<RegistrationSession> RegistrationSessions =>
        Set<RegistrationSession>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.HasDefaultSchema("identity");

        modelBuilder.Entity<OtpChallenge>(entity =>
        {
            entity.ToTable("OtpChallenges");

            entity.HasKey(otp => otp.Id);

            entity.Property(otp => otp.PhoneNumber)
                .IsRequired()
                .HasMaxLength(20);

            entity.Property(otp => otp.CodeHash)
                .IsRequired()
                .HasMaxLength(256);

            entity.HasIndex(otp => otp.PhoneNumber);
        });

        modelBuilder.Entity<RegistrationSession>(entity =>
        {
            entity.ToTable("RegistrationSessions");

            entity.HasKey(session => session.Id);

            entity.Property(session => session.TokenHash)
                .IsRequired()
                .HasMaxLength(256);

            entity.HasIndex(session => session.TokenHash)
                .IsUnique();

            entity.Property(session => session.PhoneNumber)
                .IsRequired()
                .HasMaxLength(20);

            entity.HasIndex(session => session.PhoneNumber);
        });
    }
}
