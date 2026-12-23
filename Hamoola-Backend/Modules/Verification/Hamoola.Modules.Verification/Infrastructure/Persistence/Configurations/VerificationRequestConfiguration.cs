using Hamoola.Modules.Verification.Domain.Entities;
using Hamoola.Modules.Verification.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence.Configurations;

internal sealed class VerificationRequestConfiguration : IEntityTypeConfiguration<VerificationRequest>
{
    public void Configure(EntityTypeBuilder<VerificationRequest> builder)
    {
        builder.ToTable("requests", VerificationDbContext.Schema);
        builder.HasKey(x => x.Id).HasName("pk_requests");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.UserId).IsRequired();
        builder.Property(x => x.PortalAccountId).IsRequired();
        builder.Property(x => x.RequestType)
            .HasMaxLength(20)
            .HasConversion(
                v => VerificationEnumCodec.ToDatabaseValue(v),
                v => ParseRequestType(v))
            .IsRequired();
        builder.Property(x => x.AttemptNumber).HasDefaultValue((short)1).IsRequired();
        builder.Property(x => x.Status)
            .HasMaxLength(20)
            .HasConversion(
                v => VerificationEnumCodec.ToDatabaseValue(v),
                v => ParseRequestStatus(v))
            .IsRequired();
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.AssignedStaffId);
        builder.Property(x => x.AssignedAt);
        builder.Property(x => x.AssignmentExpiresAt);
        builder.Property(x => x.AssignmentVersion).HasDefaultValue(0).IsConcurrencyToken().IsRequired();
        builder.Property(x => x.ReviewDraftData).HasColumnType("jsonb");
        builder.Property(x => x.ReviewDraftNotes);
        builder.Property(x => x.RowVersion).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
    }

    private static VerificationRequestType ParseRequestType(string raw)
        => VerificationEnumCodec.TryParse<VerificationRequestType>(raw, out var val)
            ? val
            : throw new InvalidOperationException($"Unsupported request_type '{raw}'.");

    private static VerificationRequestStatus ParseRequestStatus(string raw)
        => VerificationEnumCodec.TryParse<VerificationRequestStatus>(raw, out var val)
            ? val
            : throw new InvalidOperationException($"Unsupported status '{raw}'.");
}
