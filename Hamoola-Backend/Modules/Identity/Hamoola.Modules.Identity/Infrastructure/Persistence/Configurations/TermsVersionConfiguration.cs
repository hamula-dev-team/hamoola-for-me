using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class TermsVersionConfiguration : IEntityTypeConfiguration<TermsVersion>
{
    public void Configure(EntityTypeBuilder<TermsVersion> builder)
    {
        builder.ToTable("terms_versions", IdentityDbContext.Schema, t =>
        {
            t.HasCheckConstraint("chk_terms_versions_target_role", "target_role IN ('SHIPPER', 'DRIVER', 'PARTNER')");
            t.HasCheckConstraint(
                "chk_terms_versions_text_non_empty",
                "length(btrim(title_ar)) > 0 AND length(btrim(title_en)) > 0 AND length(btrim(content_ar)) > 0 AND length(btrim(content_en)) > 0");
            t.HasCheckConstraint("chk_terms_versions_updated_after_created", "updated_at >= created_at");
            t.HasCheckConstraint("chk_terms_versions_version_non_empty", "length(btrim(version_code)) > 0 AND version_code = btrim(version_code)");
        });

        builder.HasKey(x => x.Id).HasName("pk_terms_versions");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()").IsRequired();
        builder.Property(x => x.TargetRole).HasConversion(new IdentityEnumConverter<UserRole>()).HasMaxLength(20).IsRequired();
        builder.Property(x => x.VersionCode).HasMaxLength(20).IsRequired();
        builder.Property(x => x.TitleAr).HasMaxLength(150).IsRequired();
        builder.Property(x => x.TitleEn).HasMaxLength(150).IsRequired();
        builder.Property(x => x.ContentAr).HasColumnType("text").IsRequired();
        builder.Property(x => x.ContentEn).HasColumnType("text").IsRequired();
        builder.Property(x => x.IsActive).HasDefaultValue(true).IsRequired();
        builder.Property(x => x.PublishedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.CreatedByStaffId);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();

        builder.HasIndex(x => x.CreatedByStaffId).HasDatabaseName("idx_terms_versions_created_by_staff");
        builder.HasIndex(x => new { x.TargetRole, x.VersionCode }).IsUnique().HasDatabaseName("uq_terms_versions_role_version");
        builder.HasIndex(x => x.TargetRole).IsUnique().HasFilter("is_active = true").HasDatabaseName("uq_terms_versions_one_active_per_role");
    }
}
