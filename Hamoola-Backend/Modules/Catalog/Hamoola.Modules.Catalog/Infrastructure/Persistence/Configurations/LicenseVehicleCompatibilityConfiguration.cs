using Hamoola.Modules.Catalog.Domain.Entities;
using Hamoola.Modules.Catalog.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Hamoola.Modules.Catalog.Infrastructure.Persistence.Configurations;

internal sealed class LicenseVehicleCompatibilityConfiguration : IEntityTypeConfiguration<LicenseVehicleCompatibility>
{
    private static readonly ValueConverter<LicenseCategory, string> LicenseCategoryConverter = new(
        v => LicenseCategoryCodec.ToDatabaseValue(v),
        v => LicenseCategoryCodec.ParseFromDatabase(v));

    public void Configure(EntityTypeBuilder<LicenseVehicleCompatibility> builder)
    {
        builder.ToTable("license_vehicle_compatibilities", CatalogDbContext.Schema, t =>
        {
            t.HasCheckConstraint(
                "chk_lvc_license_category",
                "license_category IN ('HEAVY_TRANSPORT', 'PUBLIC_WORKS', 'MEDIUM_TRANSPORT')");
            t.HasCheckConstraint(
                "chk_lvc_notes_ar_non_empty",
                "notes_ar IS NULL OR length(btrim(notes_ar)) > 0");
            t.HasCheckConstraint(
                "chk_lvc_updated_after_created",
                "updated_at >= created_at");
        });

        builder.HasKey(x => new { x.LicenseCategory, x.TransportUnitType })
            .HasName("pk_license_vehicle_compatibilities");

        builder.Property(x => x.LicenseCategory)
            .HasConversion(LicenseCategoryConverter)
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(x => x.TransportUnitType)
            .HasMaxLength(40)
            .IsRequired();

        builder.Property(x => x.IsActive)
            .HasDefaultValue(true)
            .IsRequired();

        builder.Property(x => x.NotesAr)
            .HasColumnType("text");

        builder.Property(x => x.CreatedAt)
            .HasColumnType("timestamp with time zone")
            .HasDefaultValueSql("now()")
            .IsRequired();

        builder.Property(x => x.UpdatedAt)
            .HasColumnType("timestamp with time zone")
            .HasDefaultValueSql("now()")
            .IsRequired();

        builder.HasOne(x => x.UnitType)
            .WithMany()
            .HasForeignKey(x => x.TransportUnitType)
            .HasConstraintName("fk_lvc_transport_unit_type")
            .OnDelete(DeleteBehavior.Restrict);
    }
}
