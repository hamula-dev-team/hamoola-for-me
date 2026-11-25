using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class ProfileDocumentConfiguration : IEntityTypeConfiguration<ProfileDocument>
{
    public void Configure(EntityTypeBuilder<ProfileDocument> builder)
    {
        builder.ToTable("profile_documents", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id").IsRequired();
        builder.HasIndex(x => x.UserProfileId).HasDatabaseName("ix_profile_documents_user_profile_id");
        builder.HasIndex(x => new { x.UserProfileId, x.DocumentType })
            .IsUnique()
            .HasFilter("document_status != 'Superseded'")
            .HasDatabaseName("ix_profile_documents_user_profile_id_document_type_active");

        builder.Property(x => x.DocumentType).HasColumnName("document_type").HasMaxLength(50).IsRequired();
        builder.Property(x => x.FileName).HasColumnName("file_name").HasMaxLength(255).IsRequired();
        builder.Property(x => x.MimeType).HasColumnName("mime_type").HasMaxLength(100).IsRequired();
        builder.Property(x => x.FileSizeBytes).HasColumnName("file_size_bytes").IsRequired();
        builder.Property(x => x.StoragePath).HasColumnName("storage_path").HasMaxLength(500).IsRequired();
        builder.Property(x => x.Sha256Hash).HasColumnName("sha256_hash").HasMaxLength(64).IsRequired();
        builder.Property(x => x.DocumentNumber).HasColumnName("document_number").HasMaxLength(100);
        builder.Property(x => x.IssueDate).HasColumnName("issue_date");
        builder.Property(x => x.ExpiryDate).HasColumnName("expiry_date");
        builder.Property(x => x.DocumentStatus).HasColumnName("document_status").HasMaxLength(50).IsRequired().HasDefaultValue("Uploaded");
        builder.Property(x => x.RejectionReason).HasColumnName("rejection_reason").HasMaxLength(500);
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}

