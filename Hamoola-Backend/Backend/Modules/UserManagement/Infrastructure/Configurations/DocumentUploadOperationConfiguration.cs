using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class DocumentUploadOperationConfiguration : IEntityTypeConfiguration<DocumentUploadOperation>
{
    public void Configure(EntityTypeBuilder<DocumentUploadOperation> builder)
    {
        builder.ToTable("document_upload_operations", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");

        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.HasIndex(x => x.UserId).HasDatabaseName("ix_document_upload_operations_user_id");

        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id").IsRequired();
        builder.HasIndex(x => x.UserProfileId).HasDatabaseName("ix_document_upload_operations_user_profile_id");

        builder.Property(x => x.DraftId).HasColumnName("draft_id");
        builder.Property(x => x.OperationKind).HasColumnName("operation_kind").HasMaxLength(50).IsRequired();
        builder.Property(x => x.DocumentType).HasColumnName("document_type").HasMaxLength(50).IsRequired();
        builder.Property(x => x.AccountType).HasColumnName("account_type").HasMaxLength(50).IsRequired();

        builder.Property(x => x.TargetDocumentId).HasColumnName("target_document_id").IsRequired();
        builder.HasIndex(x => x.TargetDocumentId).HasDatabaseName("ix_document_upload_operations_target_document_id");

        builder.Property(x => x.ReplacedDocumentId).HasColumnName("replaced_document_id");
        builder.Property(x => x.ReplacedDocumentPreviousStatus).HasColumnName("replaced_document_previous_status").HasMaxLength(50);
        builder.Property(x => x.ReplacedStoragePath).HasColumnName("replaced_storage_path").HasMaxLength(500);
        builder.Property(x => x.OriginalFileName).HasColumnName("original_file_name").HasMaxLength(255).IsRequired();
        builder.Property(x => x.DeclaredContentType).HasColumnName("declared_content_type").HasMaxLength(100).IsRequired();
        builder.Property(x => x.VerifiedMimeType).HasColumnName("verified_mime_type").HasMaxLength(100);
        builder.Property(x => x.VerifiedExtension).HasColumnName("verified_extension").HasMaxLength(20);
        builder.Property(x => x.FileSizeBytes).HasColumnName("file_size_bytes").IsRequired();
        builder.Property(x => x.Sha256Hash).HasColumnName("sha256_hash").HasMaxLength(64);
        builder.Property(x => x.TempRelativePath).HasColumnName("temp_relative_path").HasMaxLength(500);
        builder.Property(x => x.PermanentRelativePath).HasColumnName("permanent_relative_path").HasMaxLength(500);
        builder.Property(x => x.ExpectedEditVersion).HasColumnName("expected_edit_version");

        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired();
        builder.HasIndex(x => x.Status).HasDatabaseName("ix_document_upload_operations_status");

        builder.Property(x => x.FailureReason).HasColumnName("failure_reason").HasMaxLength(200);
        builder.Property(x => x.ErrorDetails).HasColumnName("error_details").HasMaxLength(2000);
        builder.Property(x => x.IsPermanentFailure).HasColumnName("is_permanent_failure").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.IsExhausted).HasColumnName("is_exhausted").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.RetryCount).HasColumnName("retry_count").IsRequired().HasDefaultValue(0);

        builder.Property(x => x.NextRetryAtUtc).HasColumnName("next_retry_at_utc");
        builder.HasIndex(x => x.NextRetryAtUtc).HasDatabaseName("ix_document_upload_operations_next_retry_at_utc");

        builder.Property(x => x.LeaseOwner).HasColumnName("lease_owner").HasMaxLength(100);
        builder.Property(x => x.LeaseExpiresAtUtc).HasColumnName("lease_expires_at_utc");
        builder.HasIndex(x => x.LeaseExpiresAtUtc).HasDatabaseName("ix_document_upload_operations_lease_expires_at_utc");

        builder.Property(x => x.ConcurrencyVersion)
            .HasColumnName("concurrency_version")
            .IsConcurrencyToken()
            .IsRequired()
            .HasDefaultValue(1);

        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
        builder.Property(x => x.CompletedAtUtc).HasColumnName("completed_at_utc");
        builder.Property(x => x.CompensatedAtUtc).HasColumnName("compensated_at_utc");
    }
}

