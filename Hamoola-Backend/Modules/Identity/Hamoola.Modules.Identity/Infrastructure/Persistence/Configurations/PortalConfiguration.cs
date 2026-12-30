using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class PortalConfiguration : IEntityTypeConfiguration<Portal>
{
    public void Configure(EntityTypeBuilder<Portal> builder)
    {
        builder.ToTable("portals", IdentityDbContext.Schema, t =>
        {
            t.HasCheckConstraint("chk_portals_auth_method", "allowed_auth_method IN ('NONE', 'PHONE', 'EMAIL_PASSWORD')");
            t.HasCheckConstraint("chk_portals_category", "portal_category IN ('PUBLIC_INFO', 'TRANSACTIONAL', 'ADMIN')");
            t.HasCheckConstraint(
                "chk_portals_category_auth_consistency",
                "(portal_category = 'PUBLIC_INFO' AND allowed_auth_method = 'NONE') OR " +
                "(portal_category = 'TRANSACTIONAL' AND allowed_auth_method = 'PHONE') OR " +
                "(portal_category = 'ADMIN' AND allowed_auth_method = 'EMAIL_PASSWORD')");
            t.HasCheckConstraint("chk_portals_code_format", "code ~ '^[A-Z][A-Z0-9_]{2,29}$'");
            t.HasCheckConstraint("chk_portals_updated_after_created", "updated_at >= created_at");
        });

        builder.HasKey(x => x.Code).HasName("pk_portals");

        builder.Property(x => x.Code).HasMaxLength(30).IsRequired();
        builder.Property(x => x.NameAr).HasMaxLength(100).IsRequired();
        builder.Property(x => x.NameEn).HasMaxLength(100).IsRequired();
        builder.Property(x => x.PortalCategory).HasConversion(new IdentityEnumConverter<PortalCategory>()).HasMaxLength(20).IsRequired();
        builder.Property(x => x.AllowedAuthMethod).HasConversion(new IdentityEnumConverter<PortalAuthMethod>()).HasMaxLength(20).IsRequired();
        builder.Property(x => x.IsActive).HasDefaultValue(true).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.RowVersion).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();
    }
}
