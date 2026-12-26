using Hamoola.Modules.Administration.Domain.Vehicles;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class TrailerTypeConfiguration : IEntityTypeConfiguration<TrailerType>
{
    public void Configure(EntityTypeBuilder<TrailerType> builder)
    {
        builder.ToTable("trailer_types");
        builder.HasKey(x => x.TrailerTypeId);

        builder.Property(x => x.TrailerTypeId).HasColumnName("trailer_type_id").ValueGeneratedNever();
        builder.Property(x => x.Code).HasColumnName("code").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.EquivalentBodyTypeId).HasColumnName("equivalent_body_type_id");
        builder.Property(x => x.RequiresTemperatureControl).HasColumnName("requires_temperature_control").IsRequired();
        builder.Property(x => x.StandardLengthFeet).HasColumnName("standard_length_feet").HasPrecision(6, 2);
        builder.Property(x => x.MaxPayloadTons).HasColumnName("max_payload_tons").HasPrecision(8, 2).IsRequired();
        builder.Property(x => x.IconKey).HasColumnName("icon_key").IsRequired();
        builder.Property(x => x.ImageUrl).HasColumnName("image_url");
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();

        builder.HasOne<BodyType>()
            .WithMany()
            .HasForeignKey(x => x.EquivalentBodyTypeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
