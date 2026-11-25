using Hamoola.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Administration.Infrastructure.Configurations;

public sealed class RejectionReasonItemConfiguration : IEntityTypeConfiguration<RejectionReasonItem>
{
    public void Configure(EntityTypeBuilder<RejectionReasonItem> builder)
    {
        builder.ToTable("rejection_reason_items", "administration");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");

        builder.Property(x => x.DecisionId).HasColumnName("decision_id").IsRequired();
        builder.HasIndex(x => x.DecisionId).HasDatabaseName("ix_rejection_reason_items_decision_id");

        builder.Property(x => x.TargetType)
            .HasColumnName("target_type")
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.TargetIdentifier).HasColumnName("target_identifier").HasMaxLength(100);
        builder.Property(x => x.ReasonCode).HasColumnName("reason_code").HasMaxLength(100).IsRequired();
        builder.Property(x => x.Description).HasColumnName("description").HasMaxLength(1000).IsRequired();
        builder.Property(x => x.RequiresReplacement).HasColumnName("requires_replacement").IsRequired();
    }
}

