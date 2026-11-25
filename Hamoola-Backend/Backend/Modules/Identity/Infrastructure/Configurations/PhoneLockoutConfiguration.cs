using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class PhoneLockoutConfiguration : IEntityTypeConfiguration<PhoneLockout>
{
    public void Configure(EntityTypeBuilder<PhoneLockout> builder)
    {
        builder.ToTable("phone_lockouts", "identity");

        builder.HasKey(x => x.PhoneNumber);

        builder.Property(x => x.PhoneNumber)
            .HasColumnName("phone_number")
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(x => x.LockoutLevel)
            .HasColumnName("lockout_level")
            .HasDefaultValue(1)
            .IsRequired();

        builder.Property(x => x.LockedUntilUtc)
            .HasColumnName("locked_until_utc")
            .IsRequired();

        builder.Property(x => x.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();

        builder.Property(x => x.UpdatedAtUtc)
            .HasColumnName("updated_at_utc")
            .IsRequired();
    }
}

