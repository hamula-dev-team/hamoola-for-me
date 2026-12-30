using Hamoola.Modules.Verification.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence.Configurations;

internal sealed class RejectionReasonConfiguration : IEntityTypeConfiguration<RejectionReason>
{
    public void Configure(EntityTypeBuilder<RejectionReason> builder)
    {
        builder.ToTable("rejection_reasons", VerificationDbContext.Schema);
        builder.HasKey(x => x.Code).HasName("rejection_reasons_pkey");

        builder.Property(x => x.Code).HasMaxLength(60).IsRequired();
        builder.Property(x => x.TitleAr).HasMaxLength(150).IsRequired();
        builder.Property(x => x.TitleEn).HasMaxLength(150).IsRequired();
        builder.Property(x => x.DescriptionAr);
        builder.Property(x => x.DescriptionEn);
        builder.Property(x => x.DefaultRejectType).HasMaxLength(10).IsRequired();
        builder.Property(x => x.ApplicableSections).HasColumnType("text[]").IsRequired();
        builder.Property(x => x.IsActive).HasDefaultValue(true).IsRequired();
        builder.Property(x => x.SortOrder).HasDefaultValue(0).IsRequired();
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }
}
