using Hamoola.Modules.Verification.Domain.Entities;
using Hamoola.Modules.Verification.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence.Configurations;

internal sealed class ApprovedAttachmentConfiguration : IEntityTypeConfiguration<ApprovedAttachment>
{
    public void Configure(EntityTypeBuilder<ApprovedAttachment> builder)
    {
        builder.ToTable("approved_attachments", VerificationDbContext.DocumentsSchema);
        builder.HasKey(x => x.Id).HasName("approved_attachments_pkey");

        builder.Property(x => x.Id).IsRequired();
        builder.Property(x => x.EntityType)
            .HasMaxLength(20)
            .HasConversion(
                v => VerificationEnumCodec.ToDatabaseValue(v),
                v => ParseEnum<VerificationRequestType>(v, "entity_type"))
            .IsRequired();
        builder.Property(x => x.OwnerId).IsRequired();
        builder.Property(x => x.UserId).IsRequired();
        builder.Property(x => x.PortalAccountId).IsRequired();
        builder.Property(x => x.SourceRequestId).IsRequired();
        builder.Property(x => x.DocumentType)
            .HasMaxLength(30)
            .HasConversion(
                v => VerificationEnumCodec.ToDatabaseValue(v),
                v => ParseEnum<VerificationDocumentType>(v, "document_type"))
            .IsRequired();
        builder.Property(x => x.FileStorageKey).IsRequired();
        builder.Property(x => x.MimeType).HasMaxLength(100).IsRequired();
        builder.Property(x => x.FileSizeBytes).IsRequired();
        builder.Property(x => x.ChecksumSha256).HasMaxLength(64);
        builder.Property(x => x.ApprovedByStaffId).IsRequired();
        builder.Property(x => x.ApprovedAt).IsRequired();
        builder.Property(x => x.ExpiryDate).HasColumnType("date");
        builder.Property(x => x.IsCurrent).HasDefaultValue(true).IsRequired();
        builder.Property(x => x.SupersededAt);
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }

    private static TEnum ParseEnum<TEnum>(string raw, string fieldName) where TEnum : struct, Enum
        => VerificationEnumCodec.TryParse<TEnum>(raw, out var val)
            ? val
            : throw new InvalidOperationException($"Unsupported {fieldName} '{raw}'.");
}
