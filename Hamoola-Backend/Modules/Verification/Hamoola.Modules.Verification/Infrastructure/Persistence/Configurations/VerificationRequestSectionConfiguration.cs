using Hamoola.Modules.Verification.Domain.Entities;
using Hamoola.Modules.Verification.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence.Configurations;

internal sealed class VerificationRequestSectionConfiguration : IEntityTypeConfiguration<VerificationRequestSection>
{
    public void Configure(EntityTypeBuilder<VerificationRequestSection> builder)
    {
        builder.ToTable("request_sections", VerificationDbContext.Schema);
        builder.HasKey(x => x.Id).HasName("pk_request_sections");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.RequestId).IsRequired();
        builder.Property(x => x.SectionType)
            .HasMaxLength(30)
            .HasConversion(
                v => VerificationEnumCodec.ToDatabaseValue(v),
                v => ParseSectionType(v))
            .IsRequired();
        builder.Property(x => x.Status)
            .HasMaxLength(20)
            .HasConversion(
                v => VerificationEnumCodec.ToDatabaseValue(v),
                v => ParseSectionStatus(v))
            .IsRequired();
        builder.Property(x => x.RejectionReason);
        builder.Property(x => x.RejectType).HasMaxLength(10);
        builder.Property(x => x.RejectionCode).HasMaxLength(60);
        builder.Property(x => x.SubmittedAt);
        builder.Property(x => x.ReviewedByStaffId);
        builder.Property(x => x.ReviewedAt);
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }

    private static VerificationSectionType ParseSectionType(string raw)
        => VerificationEnumCodec.TryParse<VerificationSectionType>(raw, out var val)
            ? val
            : throw new InvalidOperationException($"Unsupported section_type '{raw}'.");

    private static VerificationSectionStatus ParseSectionStatus(string raw)
        => VerificationEnumCodec.TryParse<VerificationSectionStatus>(raw, out var val)
            ? val
            : throw new InvalidOperationException($"Unsupported section status '{raw}'.");
}
