using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class RegistrationOperationConfiguration : IEntityTypeConfiguration<RegistrationOperation>
{
    public void Configure(EntityTypeBuilder<RegistrationOperation> builder)
    {
        builder.ToTable("registration_operations", "user_management");

        builder.HasKey(x => x.IdempotencyKey);
        builder.Property(x => x.IdempotencyKey).HasColumnName("idempotency_key");
        builder.Property(x => x.RequestFingerprint).HasColumnName("request_fingerprint").HasMaxLength(128).IsRequired();
        builder.Property(x => x.FingerprintKeyVersion).HasColumnName("fingerprint_key_version").HasMaxLength(64).IsRequired();
        builder.Property(x => x.RegistrationBindingId).HasColumnName("registration_binding_id").IsRequired();
        builder.Property(x => x.RegistrationAccessTokenHash).HasColumnName("registration_access_token_hash").IsRequired();
        builder.Property(x => x.EncryptedRegistrationAccessToken).HasColumnName("encrypted_registration_access_token");
        builder.Property(x => x.TokenEncryptionKeyVersion).HasColumnName("token_encryption_key_version").HasMaxLength(64).IsRequired();
        builder.Property(x => x.EncryptedVerificationProof).HasColumnName("encrypted_verification_proof");
        builder.Property(x => x.ProofEncryptionKeyVersion).HasColumnName("proof_encryption_key_version").HasMaxLength(64);
        builder.Property(x => x.VerificationProofExpiresAtUtc).HasColumnName("verification_proof_expires_at_utc");
        builder.Property(x => x.RegistrationAccessTokenExpiresAtUtc).HasColumnName("registration_access_token_expires_at_utc").IsRequired();
        builder.Property(x => x.IdempotencyExpiresAtUtc).HasColumnName("idempotency_expires_at_utc").IsRequired();
        builder.Property(x => x.MaskedPhoneNumber).HasColumnName("masked_phone_number").HasMaxLength(30).IsRequired();
        builder.Property(x => x.OtpExpiresAtUtc).HasColumnName("otp_expires_at_utc").IsRequired();
        builder.Property(x => x.ResendAvailableAtUtc).HasColumnName("resend_available_at_utc").IsRequired();
        builder.Property(x => x.OtpDispatchSucceeded).HasColumnName("otp_dispatch_succeeded").IsRequired();

        builder.HasIndex(x => x.RegistrationBindingId).HasDatabaseName("ix_registration_operations_registration_binding_id");

        builder.HasOne(x => x.Process)
            .WithMany(x => x.Operations)
            .HasForeignKey(x => x.RegistrationBindingId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

