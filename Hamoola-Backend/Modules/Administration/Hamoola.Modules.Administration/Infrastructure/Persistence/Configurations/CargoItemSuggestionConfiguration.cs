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
        builder.Property(x => x.OccurrenceCount).HasColumnName("occurrence_count").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").IsRequired();
        builder.Property(x => x.MatchedItemTypeId).HasColumnName("matched_item_type_id");
        builder.Property(x => x.AdminResolutionNote).HasColumnName("admin_resolution_note");
        builder.Property(x => x.ReviewedByStaffId).HasColumnName("reviewed_by_staff_id");
        builder.Property(x => x.ReviewedAtUtc).HasColumnName("reviewed_at_utc");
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
