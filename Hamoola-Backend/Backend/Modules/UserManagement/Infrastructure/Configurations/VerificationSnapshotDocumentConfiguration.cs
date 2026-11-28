using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class VerificationSnapshotDocumentConfiguration : IEntityTypeConfiguration<VerificationSnapshotDocument>
{
    public void Configure(EntityTypeBuilder<VerificationSnapshotDocument> builder)
    {
        builder.ToTable("verification_snapshot_documents", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.SnapshotId).HasColumnName("snapshot_id").IsRequired();
        builder.HasIndex(x => x.SnapshotId).HasDatabaseName("ix_verification_snapshot_documents_snapshot_id");

        builder.Property(x => x.DocumentId).HasColumnName("document_id").IsRequired();
        builder.Property(x => x.DocumentType).HasColumnName("document_type").HasMaxLength(50).IsRequired();
        builder.Property(x => x.FileName).HasColumnName("file_name").HasMaxLength(255).IsRequired().HasDefaultValue(string.Empty);
        builder.Property(x => x.MimeType).HasColumnName("mime_type").HasMaxLength(100).IsRequired().HasDefaultValue("application/octet-stream");
        builder.Property(x => x.FileSizeBytes).HasColumnName("file_size_bytes").IsRequired().HasDefaultValue(0L);
        builder.Property(x => x.StoragePath).HasColumnName("storage_path").HasMaxLength(500).IsRequired();
        builder.Property(x => x.Sha256Hash).HasColumnName("sha256_hash").HasMaxLength(64).IsRequired();
        builder.Property(x => x.ExpiryDate).HasColumnName("expiry_date");
        builder.Property(x => x.CapturedAtUtc).HasColumnName("captured_at_utc").IsRequired();

        builder.HasOne(x => x.Snapshot)
            .WithMany(x => x.Documents)
            .HasForeignKey(x => x.SnapshotId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

