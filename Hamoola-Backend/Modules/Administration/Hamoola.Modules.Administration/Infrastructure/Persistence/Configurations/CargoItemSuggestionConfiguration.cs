using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class CargoItemSuggestionConfiguration : IEntityTypeConfiguration<CargoItemSuggestion>
{
    public void Configure(EntityTypeBuilder<CargoItemSuggestion> builder)
    {
        builder.ToTable("cargo_item_suggestions");
        builder.HasKey(x => x.SuggestionId);

        builder.Property(x => x.SuggestionId).HasColumnName("suggestion_id").ValueGeneratedNever();
        builder.Property(x => x.CargoCategoryId).HasColumnName("cargo_category_id").IsRequired();
        builder.Property(x => x.ProposedName).HasColumnName("proposed_name").IsRequired();
        builder.Property(x => x.NormalizedName).HasColumnName("normalized_name").IsRequired();
        builder.Property(x => x.ShortDescription).HasColumnName("short_description");
        builder.Property(x => x.SubmittedAccountType).HasColumnName("submitted_account_type").IsRequired();
        builder.Property(x => x.SubmittedByAccountId).HasColumnName("submitted_by_account_id");
        builder.Property(x => x.OccurrenceCount).HasColumnName("occurrence_count").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").IsRequired();
        builder.Property(x => x.MatchedItemTypeId).HasColumnName("matched_item_type_id");
        builder.Property(x => x.AdminResolutionNote).HasColumnName("admin_resolution_note");
        builder.Property(x => x.ClarificationRequestNote).HasColumnName("clarification_request_note");
        builder.Property(x => x.InternalAdminNote).HasColumnName("internal_admin_note");
        builder.Property(x => x.ReviewedByStaffId).HasColumnName("reviewed_by_staff_id");
        builder.Property(x => x.ReviewedAtUtc).HasColumnName("reviewed_at_utc");
        builder.Property(x => x.LastRejectedAtUtc).HasColumnName("last_rejected_at_utc");
        builder.Property(x => x.AppealCount).HasColumnName("appeal_count").IsRequired();
        builder.Property(x => x.AppealJustification).HasColumnName("appeal_justification");
        builder.Property(x => x.LastClarificationReply).HasColumnName("last_clarification_reply");
        builder.Property(x => x.LastClarifiedAtUtc).HasColumnName("last_clarified_at_utc");
        builder.Property(x => x.OwnerHiddenAtUtc).HasColumnName("owner_hidden_at_utc");
        builder.Property(x => x.FirstSeenAtUtc).HasColumnName("first_seen_at_utc").IsRequired();
        builder.Property(x => x.LastSeenAtUtc).HasColumnName("last_seen_at_utc").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

internal sealed class CargoItemSuggestionFollowerConfiguration : IEntityTypeConfiguration<CargoItemSuggestionFollower>
{
    public void Configure(EntityTypeBuilder<CargoItemSuggestionFollower> builder)
    {
        builder.ToTable("cargo_item_suggestion_followers");
        builder.HasKey(x => new { x.SuggestionId, x.AccountId });

        builder.Property(x => x.SuggestionId).HasColumnName("suggestion_id").IsRequired();
        builder.Property(x => x.AccountId).HasColumnName("account_id").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.HiddenAtUtc).HasColumnName("hidden_at_utc");

        builder.HasOne<CargoItemSuggestion>()
            .WithMany()
            .HasForeignKey(x => x.SuggestionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class CargoItemAliasConfiguration : IEntityTypeConfiguration<CargoItemAlias>
{
    public void Configure(EntityTypeBuilder<CargoItemAlias> builder)
    {
        builder.ToTable("cargo_item_aliases");
        builder.HasKey(x => x.AliasId);

        builder.Property(x => x.AliasId).HasColumnName("alias_id").ValueGeneratedNever();
        builder.Property(x => x.CargoItemTypeId).HasColumnName("cargo_item_type_id").IsRequired();
        builder.Property(x => x.AliasAr).HasColumnName("alias_ar").IsRequired();
        builder.Property(x => x.AliasEn).HasColumnName("alias_en");
        builder.Property(x => x.NormalizedAlias).HasColumnName("normalized_alias").IsRequired();
        builder.Property(x => x.SourceSuggestionId).HasColumnName("source_suggestion_id");
        builder.Property(x => x.CreatedByStaffId).HasColumnName("created_by_staff_id");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.RevertedAtUtc).HasColumnName("reverted_at_utc");

        builder.HasOne<CargoItemType>()
            .WithMany()
            .HasForeignKey(x => x.CargoItemTypeId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<CargoItemSuggestion>()
            .WithMany()
            .HasForeignKey(x => x.SourceSuggestionId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

internal sealed class SafetyReviewItemConfiguration : IEntityTypeConfiguration<SafetyReviewItem>
{
    public void Configure(EntityTypeBuilder<SafetyReviewItem> builder)
    {
        builder.ToTable("safety_review_items");
        builder.HasKey(x => x.ReviewId);

        builder.Property(x => x.ReviewId).HasColumnName("review_id").ValueGeneratedNever();
        builder.Property(x => x.TargetType).HasColumnName("target_type").IsRequired();
        builder.Property(x => x.TargetId).HasColumnName("target_id").IsRequired();
        builder.Property(x => x.CargoCategoryId).HasColumnName("cargo_category_id");
        builder.Property(x => x.TitleAr).HasColumnName("title_ar").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").IsRequired();
        builder.Property(x => x.Priority).HasColumnName("priority").IsRequired();
        builder.Property(x => x.SlaDueAtUtc).HasColumnName("sla_due_at_utc");
        builder.Property(x => x.UnNumber).HasColumnName("un_number").HasMaxLength(10);
        builder.Property(x => x.HazardClass).HasColumnName("hazard_class").HasMaxLength(16);
        builder.Property(x => x.PackingGroup).HasColumnName("packing_group").HasMaxLength(8);
        builder.Property(x => x.SdsDocumentRef).HasColumnName("sds_document_ref");
        builder.Property(x => x.DecisionNote).HasColumnName("decision_note");
        builder.Property(x => x.InternalNote).HasColumnName("internal_note");
        builder.Property(x => x.AssignedStaffId).HasColumnName("assigned_staff_id");
        builder.Property(x => x.ResolvedByStaffId).HasColumnName("resolved_by_staff_id");
        builder.Property(x => x.ResolvedAtUtc).HasColumnName("resolved_at_utc");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

internal sealed class SafetyReviewEventConfiguration : IEntityTypeConfiguration<SafetyReviewEvent>
{
    public void Configure(EntityTypeBuilder<SafetyReviewEvent> builder)
    {
        builder.ToTable("safety_review_events");
        builder.HasKey(x => x.EventId);

        builder.Property(x => x.EventId).HasColumnName("event_id").ValueGeneratedNever();
        builder.Property(x => x.ReviewId).HasColumnName("review_id").IsRequired();
        builder.Property(x => x.EventType).HasColumnName("event_type").IsRequired();
        builder.Property(x => x.ActorStaffId).HasColumnName("actor_staff_id");
        builder.Property(x => x.Note).HasColumnName("note");
        builder.Property(x => x.PayloadJson).HasColumnName("payload_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();

        builder.HasOne<SafetyReviewItem>()
            .WithMany()
            .HasForeignKey(x => x.ReviewId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
