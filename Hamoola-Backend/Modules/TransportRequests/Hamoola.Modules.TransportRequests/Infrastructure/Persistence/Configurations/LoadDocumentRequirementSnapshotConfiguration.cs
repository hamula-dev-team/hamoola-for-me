using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Persistence.Configurations;

internal sealed class LoadDocumentRequirementSnapshotConfiguration : IEntityTypeConfiguration<LoadDocumentRequirementSnapshot>
{
    public void Configure(EntityTypeBuilder<LoadDocumentRequirementSnapshot> builder)
    {
        builder.ToTable("load_document_requirement_snapshots");
        builder.HasKey(x => x.SnapshotId);

        builder.Property(x => x.SnapshotId).HasColumnName("snapshot_id").ValueGeneratedNever();
        builder.Property(x => x.LoadId).HasColumnName("load_id").IsRequired();
        builder.Property(x => x.PublishingCycleId).HasColumnName("publishing_cycle_id");
        builder.Property(x => x.CycleNumber).HasColumnName("cycle_number").IsRequired();
        builder.Property(x => x.RuleId).HasColumnName("rule_id").IsRequired();
        builder.Property(x => x.DocumentTypeId).HasColumnName("document_type_id").IsRequired();
        builder.Property(x => x.DocumentTypeCode).HasColumnName("document_type_code").IsRequired();
        builder.Property(x => x.DocumentTypeNameAr).HasColumnName("document_type_name_ar");
        builder.Property(x => x.DocumentTypeNameEn).HasColumnName("document_type_name_en");
        builder.Property(x => x.TriggerKind).HasColumnName("trigger_kind").IsRequired();
        builder.Property(x => x.TriggerRefId).HasColumnName("trigger_ref_id");
        builder.Property(x => x.RequirementStage).HasColumnName("requirement_stage").IsRequired();
        builder.Property(x => x.NotesAr).HasColumnName("notes_ar");
        builder.Property(x => x.NotesEn).HasColumnName("notes_en");
        builder.Property(x => x.VisibleToIndividualShipper).HasColumnName("visible_to_individual_shipper").IsRequired();
        builder.Property(x => x.CapturedAtUtc).HasColumnName("captured_at_utc").IsRequired();

        builder.HasOne<Load>()
            .WithMany()
            .HasForeignKey(x => x.LoadId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
