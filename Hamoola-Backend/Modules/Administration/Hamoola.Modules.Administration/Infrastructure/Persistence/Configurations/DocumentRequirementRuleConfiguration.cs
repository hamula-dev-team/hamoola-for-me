using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class DocumentRequirementRuleConfiguration : IEntityTypeConfiguration<DocumentRequirementRule>
{
    public void Configure(EntityTypeBuilder<DocumentRequirementRule> builder)
    {
        builder.ToTable("document_requirement_rules");
        builder.HasKey(x => x.RuleId);

        builder.Property(x => x.RuleId).HasColumnName("rule_id").ValueGeneratedNever();
        builder.Property(x => x.DocumentTypeId).HasColumnName("document_type_id").IsRequired();
        builder.Property(x => x.TriggerKind).HasColumnName("trigger_kind").IsRequired();
        builder.Property(x => x.TriggerRefId).HasColumnName("trigger_ref_id");
        builder.Property(x => x.RequirementStage).HasColumnName("requirement_stage").IsRequired();
        builder.Property(x => x.NotesAr).HasColumnName("notes_ar");
        builder.Property(x => x.NotesEn).HasColumnName("notes_en");
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.IsArchived).HasColumnName("is_archived").IsRequired();
        builder.Property(x => x.ArchivedAtUtc).HasColumnName("archived_at_utc");
        builder.Property(x => x.ArchivedByActorId).HasColumnName("archived_by_actor_id");
        builder.Property(x => x.ArchiveReason).HasColumnName("archive_reason");
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}
