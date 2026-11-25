using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class RegistrationProcessConfiguration : IEntityTypeConfiguration<RegistrationProcess>
{
    public void Configure(EntityTypeBuilder<RegistrationProcess> builder)
    {
        builder.ToTable("registration_processes", "user_management");

        builder.HasKey(x => x.RegistrationBindingId);
        builder.Property(x => x.RegistrationBindingId).HasColumnName("registration_binding_id");
        builder.Property(x => x.ProvisioningRequestId).HasColumnName("provisioning_request_id").IsRequired();
        builder.Property(x => x.IdentityUserId).HasColumnName("identity_user_id");
        builder.Property(x => x.AccountType).HasColumnName("account_type").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.RegistrationChannel).HasColumnName("registration_channel").HasConversion<string>().HasMaxLength(40);
        builder.Property(x => x.FullName).HasColumnName("full_name").HasMaxLength(200).IsRequired();
        builder.Property(x => x.PhoneNumberE164).HasColumnName("phone_number_e164").HasMaxLength(20);
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.TermsAccepted).HasColumnName("terms_accepted").IsRequired();
        builder.Property(x => x.TermsVersion).HasColumnName("terms_version").HasMaxLength(50).IsRequired();
        builder.Property(x => x.TermsAcceptedAtUtc).HasColumnName("terms_accepted_at_utc").IsRequired();
        builder.Property(x => x.RetryCount).HasColumnName("retry_count").IsRequired();
        builder.Property(x => x.LastError).HasColumnName("last_error").HasMaxLength(2000);
        builder.Property(x => x.NextRetryAtUtc).HasColumnName("next_retry_at_utc");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.HasIndex(x => x.IdentityUserId).HasDatabaseName("ix_registration_processes_identity_user_id");
        builder.HasIndex(x => x.ProvisioningRequestId).HasDatabaseName("ix_registration_processes_provisioning_request_id");
        builder.HasIndex(x => x.PhoneNumberE164).HasDatabaseName("ix_registration_processes_phone_number_e164");
        builder.HasIndex(x => x.Status).HasDatabaseName("ix_registration_processes_status");
        builder.HasIndex(x => x.NextRetryAtUtc).HasDatabaseName("ix_registration_processes_next_retry_at_utc");
    }
}

