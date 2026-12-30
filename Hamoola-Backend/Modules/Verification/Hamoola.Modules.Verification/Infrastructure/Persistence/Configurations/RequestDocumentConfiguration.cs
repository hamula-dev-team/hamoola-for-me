using Hamoola.Modules.Verification.Domain.Entities;
using Hamoola.Modules.Verification.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence.Configurations;

internal sealed class RequestDocumentConfiguration : IEntityTypeConfiguration<RequestDocument>
{
    public void Configure(EntityTypeBuilder<RequestDocument> builder)
    {
        builder.ToTable("attachments", VerificationDbContext.DocumentsSchema);
        builder.HasKey(x => x.Id).HasName("pk_attachments");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.RequestId).IsRequired();
        builder.Property(x => x.DocumentType)
            .HasMaxLength(40)
            .HasConversion(
                v => VerificationEnumCodec.ToDatabaseValue(v),
                v => ParseDocType(v))
            .IsRequired();
        builder.Property(x => x.SectionType).HasMaxLength(30);
        builder.Property(x => x.FileStorageKey).IsRequired();
        builder.Property(x => x.MimeType).HasMaxLength(80).IsRequired();
        builder.Property(x => x.FileSizeBytes).IsRequired();
        builder.Property(x => x.ChecksumSha256).HasMaxLength(64);
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }

    private static VerificationDocumentType ParseDocType(string raw)
        => VerificationEnumCodec.TryParse<VerificationDocumentType>(raw, out var val)
            ? val
            : throw new InvalidOperationException($"Unsupported document_type '{raw}'.");
}
