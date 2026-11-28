using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class ProvisioningRequestConfiguration : IEntityTypeConfiguration<ProvisioningRequest>
{
    public void Configure(EntityTypeBuilder<ProvisioningRequest> builder)
    {
        builder.ToTable("provisioning_requests", "identity");

        builder.HasKey(x => x.ProvisioningRequestId);

        builder.Property(x => x.ProvisioningRequestId)
            .HasColumnName("provisioning_request_id");

        builder.Property(x => x.RegistrationBindingId)
            .HasColumnName("registration_binding_id")
            .IsRequired();

        builder.HasIndex(x => x.RegistrationBindingId)
            .IsUnique()
            .HasDatabaseName("ix_provisioning_requests_registration_binding_id");

        builder.Property(x => x.IdentityUserId)
            .HasColumnName("identity_user_id")
            .IsRequired();

        builder.HasIndex(x => x.IdentityUserId)
            .HasDatabaseName("ix_provisioning_requests_identity_user_id");

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(x => x.IdentityUserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Property(x => x.RequestFingerprint)
            .HasColumnName("request_fingerprint")
            .IsRequired();

        builder.Property(x => x.PhoneNumberE164)
            .HasColumnName("phone_number_e164")
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(x => x.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();
    }
}

