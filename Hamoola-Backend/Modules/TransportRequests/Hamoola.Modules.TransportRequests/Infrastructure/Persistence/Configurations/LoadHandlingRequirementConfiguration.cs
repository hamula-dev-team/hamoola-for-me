using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Persistence.Configurations;

internal sealed class LoadHandlingRequirementConfiguration : IEntityTypeConfiguration<LoadHandlingRequirement>
{
    public void Configure(EntityTypeBuilder<LoadHandlingRequirement> builder)
    {
        builder.ToTable("load_handling_requirements");
        builder.HasKey(x => new { x.LoadId, x.RequirementId });

        builder.Property(x => x.LoadId).HasColumnName("load_id");
        builder.Property(x => x.RequirementId).HasColumnName("requirement_id");
        builder.Property(x => x.IsMandatory).HasColumnName("is_mandatory").IsRequired();
        builder.Property(x => x.CustomDescription).HasColumnName("custom_description");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();

        builder.HasOne<Load>()
            .WithMany()
            .HasForeignKey(x => x.LoadId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
