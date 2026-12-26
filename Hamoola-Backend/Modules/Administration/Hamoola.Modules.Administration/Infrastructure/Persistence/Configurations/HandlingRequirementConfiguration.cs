using Hamoola.Modules.Administration.Domain.Vehicles;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class HandlingRequirementConfiguration : IEntityTypeConfiguration<HandlingRequirement>
{
    public void Configure(EntityTypeBuilder<HandlingRequirement> builder)
    {
        builder.ToTable("handling_requirements");
        builder.HasKey(x => x.RequirementId);

        builder.Property(x => x.RequirementId).HasColumnName("requirement_id").ValueGeneratedNever();
        builder.Property(x => x.Code).HasColumnName("code").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.AppliesToAllVehicles).HasColumnName("applies_to_all_vehicles").IsRequired();
        builder.Property(x => x.RequiresCustomDescription).HasColumnName("requires_custom_description").IsRequired();
        builder.Property(x => x.VisibleToIndividualShipper).HasColumnName("visible_to_individual_shipper").IsRequired();
        builder.Property(x => x.IconKey).HasColumnName("icon_key").IsRequired();
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

internal sealed class HandlingRequirementBodyTypeConfiguration : IEntityTypeConfiguration<HandlingRequirementBodyType>
{
    public void Configure(EntityTypeBuilder<HandlingRequirementBodyType> builder)
    {
        builder.ToTable("handling_requirement_body_types");
        builder.HasKey(x => new { x.RequirementId, x.BodyTypeId });

        builder.Property(x => x.RequirementId).HasColumnName("requirement_id");
        builder.Property(x => x.BodyTypeId).HasColumnName("body_type_id");
        builder.Property(x => x.IsMandatoryDefault).HasColumnName("is_mandatory_default").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();

        builder.HasOne<HandlingRequirement>()
            .WithMany()
            .HasForeignKey(x => x.RequirementId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<BodyType>()
            .WithMany()
            .HasForeignKey(x => x.BodyTypeId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class HandlingRequirementTrailerTypeConfiguration : IEntityTypeConfiguration<HandlingRequirementTrailerType>
{
    public void Configure(EntityTypeBuilder<HandlingRequirementTrailerType> builder)
    {
        builder.ToTable("handling_requirement_trailer_types");
        builder.HasKey(x => new { x.RequirementId, x.TrailerTypeId });

        builder.Property(x => x.RequirementId).HasColumnName("requirement_id");
        builder.Property(x => x.TrailerTypeId).HasColumnName("trailer_type_id");
        builder.Property(x => x.IsMandatoryDefault).HasColumnName("is_mandatory_default").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();

        builder.HasOne<HandlingRequirement>()
            .WithMany()
            .HasForeignKey(x => x.RequirementId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<TrailerType>()
            .WithMany()
            .HasForeignKey(x => x.TrailerTypeId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
