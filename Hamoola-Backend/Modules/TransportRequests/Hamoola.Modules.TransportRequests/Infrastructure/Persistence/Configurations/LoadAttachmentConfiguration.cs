using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Persistence.Configurations;

internal sealed class LoadAttachmentConfiguration : IEntityTypeConfiguration<LoadAttachment>
{
    public void Configure(EntityTypeBuilder<LoadAttachment> builder)
    {
        builder.ToTable("load_attachments");
        builder.HasKey(x => x.AttachmentId);

        builder.Property(x => x.AttachmentId).HasColumnName("attachment_id").ValueGeneratedNever();
        builder.Property(x => x.LoadId).HasColumnName("load_id").IsRequired();
        builder.Property(x => x.UploadedByAccountId).HasColumnName("uploaded_by_account_id").IsRequired();
        builder.Property(x => x.AttachmentCategory).HasColumnName("attachment_category").IsRequired();
        builder.Property(x => x.DocumentTypeId).HasColumnName("document_type_id");
        builder.Property(x => x.CustomDocumentTypeName).HasColumnName("custom_document_type_name");
        builder.Property(x => x.DisplayOrder).HasColumnName("display_order").IsRequired();

        builder.Property(x => x.OriginalFileName).HasColumnName("original_file_name").IsRequired();
        builder.Property(x => x.MimeType).HasColumnName("mime_type").IsRequired();
        builder.Property(x => x.FileExtension).HasColumnName("file_extension").IsRequired();
        builder.Property(x => x.FileSizeBytes).HasColumnName("file_size_bytes").IsRequired();
        builder.Property(x => x.FileHashSha256).HasColumnName("file_hash_sha256");

        builder.Property(x => x.StorageBucket).HasColumnName("storage_bucket").IsRequired();
        builder.Property(x => x.StorageObjectKey).HasColumnName("storage_object_key").IsRequired();
        builder.Property(x => x.UploadStatus).HasColumnName("upload_status").IsRequired();
        builder.Property(x => x.ScanStatus).HasColumnName("scan_status").IsRequired();
        builder.Property(x => x.QuarantinedReason).HasColumnName("quarantined_reason");
        builder.Property(x => x.ModeratedByAdminUserId).HasColumnName("moderated_by_admin_user_id");
        builder.Property(x => x.ModeratedAtUtc).HasColumnName("moderated_at_utc");

        builder.Property(x => x.LegalHoldActive).HasColumnName("legal_hold_active").IsRequired();
        builder.Property(x => x.LegalHoldReason).HasColumnName("legal_hold_reason");
        builder.Property(x => x.LegalHoldDisputeId).HasColumnName("legal_hold_dispute_id");
        builder.Property(x => x.LegalHoldSetAtUtc).HasColumnName("legal_hold_set_at_utc");
        builder.Property(x => x.LegalHoldSetByActorId).HasColumnName("legal_hold_set_by_actor_id");

        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
        builder.Property(x => x.IsDeleted).HasColumnName("is_deleted").IsRequired();
        builder.Property(x => x.DeletedAtUtc).HasColumnName("deleted_at_utc");
        builder.Property(x => x.ReplacedByAttachmentId).HasColumnName("replaced_by_attachment_id");

        builder.HasOne<Load>()
            .WithMany()
            .HasForeignKey(x => x.LoadId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
