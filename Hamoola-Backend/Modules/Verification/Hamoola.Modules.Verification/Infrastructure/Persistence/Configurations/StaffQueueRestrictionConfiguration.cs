using Hamoola.Modules.Verification.Domain.Entities;
using Hamoola.Modules.Verification.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence.Configurations;

internal sealed class StaffQueueRestrictionConfiguration : IEntityTypeConfiguration<StaffQueueRestriction>
{
    public void Configure(EntityTypeBuilder<StaffQueueRestriction> builder)
    {
        builder.ToTable("staff_queue_restrictions", VerificationDbContext.Schema);
        builder.HasKey(x => new { x.RequestId, x.StaffId }).HasName("pk_staff_queue_restrictions");

        builder.Property(x => x.BlockedUntil);
        builder.Property(x => x.ReasonCode)
            .HasMaxLength(40)
            .HasConversion(
                v => VerificationEnumCodec.ToDatabaseValue(v),
                v => ParseReason(v))
            .IsRequired();
        builder.Property(x => x.PendingNoticeType)
            .HasMaxLength(40)
            .HasConversion(
                v => v.HasValue ? VerificationEnumCodec.ToDatabaseValue(v.Value) : null,
                v => string.IsNullOrWhiteSpace(v) ? null : ParseReason(v));
        builder.Property(x => x.NoticeCreatedAt);
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }

    private static QueueRestrictionReason ParseReason(string raw)
        => VerificationEnumCodec.TryParse<QueueRestrictionReason>(raw, out var val)
            ? val
            : throw new InvalidOperationException($"Unsupported queue restriction reason '{raw}'.");
}
