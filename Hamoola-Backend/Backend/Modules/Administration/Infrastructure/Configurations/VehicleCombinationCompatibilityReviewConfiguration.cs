using Hamoola.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Administration.Infrastructure.Configurations;

public sealed class VehicleCombinationCompatibilityReviewConfiguration : IEntityTypeConfiguration<VehicleCombinationCompatibilityReview>
{
    public void Configure(EntityTypeBuilder<VehicleCombinationCompatibilityReview> builder)
    {
        builder.ToTable("vehicle_combination_compatibility_reviews", "administration");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.VehicleCombinationId).HasColumnName("vehicle_combination_id").IsRequired();
        builder.HasIndex(x => x.VehicleCombinationId).HasDatabaseName("ix_vc_compat_reviews_combination_id");
        builder.Property(x => x.TractorCaseId).HasColumnName("tractor_case_id");
        builder.Property(x => x.TrailerCaseId).HasColumnName("trailer_case_id");
        builder.Property(x => x.IsCompatible).HasColumnName("is_compatible").IsRequired();
        builder.Property(x => x.ReviewedByAdminId).HasColumnName("reviewed_by_admin_id").IsRequired();
        builder.Property(x => x.ReviewedByAdminName).HasColumnName("reviewed_by_admin_name").HasMaxLength(200).IsRequired();
        builder.Property(x => x.ReviewedAtUtc).HasColumnName("reviewed_at_utc").IsRequired();
        builder.Property(x => x.Notes).HasColumnName("notes").HasMaxLength(1000);
        builder.Property(x => x.AttemptNumber).HasColumnName("attempt_number").IsRequired();
    }
}

