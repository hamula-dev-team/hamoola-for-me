using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Identity.Infrastructure.Configurations;

public class VerificationProofConfiguration : IEntityTypeConfiguration<VerificationProof>
{
    public void Configure(EntityTypeBuilder<VerificationProof> builder)
    {
        builder.ToTable("verification_proofs", "identity");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id)
            .HasColumnName("id");

        builder.Property(x => x.RegistrationBindingId)
            .HasColumnName("registration_binding_id")
            .IsRequired();

        builder.HasIndex(x => x.RegistrationBindingId)
            .IsUnique()
            .HasDatabaseName("ix_verification_proofs_registration_binding_id");

        builder.Property(x => x.PhoneNumberE164)
            .HasColumnName("phone_number_e164")
            .HasMaxLength(20)
            .IsRequired();

        builder.HasIndex(x => x.PhoneNumberE164)
            .HasDatabaseName("ix_verification_proofs_phone_number_e164");

        builder.Property(x => x.EncryptedProof)
            .HasColumnName("encrypted_proof")
            .IsRequired(false);

        builder.Property(x => x.ProofDigest)
            .HasColumnName("proof_digest")
            .HasMaxLength(128)
            .IsRequired();

        builder.Property(x => x.KeyVersion)
            .HasColumnName("key_version")
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.EncryptionKeyVersion)
            .HasColumnName("encryption_key_version")
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.IsConsumed)
            .HasColumnName("is_consumed")
            .HasDefaultValue(false)
            .IsRequired();

        builder.Property(x => x.ExpiresAtUtc)
            .HasColumnName("expires_at_utc")
            .IsRequired();

        builder.Property(x => x.ConsumedAtUtc)
            .HasColumnName("consumed_at_utc")
            .IsRequired(false);

        builder.Property(x => x.CreatedAtUtc)
            .HasColumnName("created_at_utc")
            .IsRequired();
    }
}

