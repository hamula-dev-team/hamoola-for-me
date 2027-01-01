using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Persistence.Configurations;

internal sealed class LoadConfiguration : IEntityTypeConfiguration<Load>
{
    public void Configure(EntityTypeBuilder<Load> builder)
    {
        builder.ToTable("loads");
        builder.HasKey(x => x.LoadId);

        builder.Property(x => x.LoadId).HasColumnName("load_id").ValueGeneratedNever();
        builder.Property(x => x.PublicLoadNumber)
            .HasColumnName("public_load_number")
            .HasDefaultValueSql("((('HML-'::text || to_char((now() AT TIME ZONE 'UTC'::text), 'YY'::text)) || '-'::text) || lpad((nextval('transport_requests.seq_public_load_number'::regclass))::text, 6, '0'::text))")
            .ValueGeneratedOnAdd();
        builder.Property(x => x.OwnerAccountId).HasColumnName("owner_account_id").IsRequired();
        builder.Property(x => x.LoadSource).HasColumnName("load_source").IsRequired();
        builder.Property(x => x.BookingModel).HasColumnName("booking_model").IsRequired();
        builder.Property(x => x.LoadStatus).HasColumnName("load_status").IsRequired();
        builder.Property(x => x.DraftVersion).HasColumnName("draft_version").IsRequired();
        builder.Property(x => x.IdempotencyKey).HasColumnName("idempotency_key");
        builder.Property(x => x.FirstPublishedAtUtc).HasColumnName("first_published_at_utc");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
        builder.Property(x => x.IsDeleted).HasColumnName("is_deleted").IsRequired();
        builder.Property(x => x.DeletedAtUtc).HasColumnName("deleted_at_utc");
        builder.Property(x => x.DeletedByActorUserId).HasColumnName("deleted_by_actor_user_id");
        builder.Property(x => x.DeletionReason).HasColumnName("deletion_reason");

        builder.Property(x => x.ShipperReferenceNumber).HasColumnName("shipper_reference_number");
        builder.Property(x => x.CreationBatchId).HasColumnName("creation_batch_id");
        builder.Property(x => x.BatchSequenceNumber).HasColumnName("batch_sequence_number");
        builder.Property(x => x.ExternalClientId).HasColumnName("external_client_id");
        builder.Property(x => x.ExternalClientName).HasColumnName("external_client_name");
        builder.Property(x => x.ExternalClientReference).HasColumnName("external_client_reference");

        builder.Property(x => x.PrimaryCargoCategoryId).HasColumnName("primary_cargo_category_id");
        builder.Property(x => x.CustomCargoCategoryName).HasColumnName("custom_cargo_category_name");
        builder.Property(x => x.WeightInputMode).HasColumnName("weight_input_mode");
        builder.Property(x => x.EnteredWeightValue).HasColumnName("entered_weight_value").HasPrecision(12, 3);
        builder.Property(x => x.PreferredWeightUnitId).HasColumnName("preferred_weight_unit_id");
        builder.Property(x => x.EstimatedTotalWeightKg).HasColumnName("estimated_total_weight_kg").HasPrecision(12, 2);
        builder.Property(x => x.EstimatedTotalVolumeCbm).HasColumnName("estimated_total_volume_cbm").HasPrecision(10, 3);

        builder.Property(x => x.PickupWindowStartUtc).HasColumnName("pickup_window_start_utc");
        builder.Property(x => x.PickupWindowEndUtc).HasColumnName("pickup_window_end_utc");
        builder.Property(x => x.DeliveryDeadlineUtc).HasColumnName("delivery_deadline_utc");
        builder.Property(x => x.EstimatedDistanceKm).HasColumnName("estimated_distance_km").HasPrecision(8, 2);
        builder.Property(x => x.EstimatedDurationMinutes).HasColumnName("estimated_duration_minutes");

        builder.Property(x => x.TruckTypeSelectionMode).HasColumnName("truck_type_selection_mode").IsRequired();
        builder.Property(x => x.SelectedPresetId).HasColumnName("selected_preset_id");
        builder.Property(x => x.TruckTypeId).HasColumnName("truck_type_id");
        builder.Property(x => x.CustomTruckSpecification).HasColumnName("custom_truck_specification");
        builder.Property(x => x.BodyTypeId).HasColumnName("body_type_id");
        builder.Property(x => x.TrailerTypeId).HasColumnName("trailer_type_id");
        builder.Property(x => x.RequiredTempMinC).HasColumnName("required_temp_min_c").HasPrecision(5, 2);
        builder.Property(x => x.RequiredTempMaxC).HasColumnName("required_temp_max_c").HasPrecision(5, 2);
        builder.Property(x => x.TempControlMode).HasColumnName("temp_control_mode");
        builder.Property(x => x.RequiresSpecialPermit).HasColumnName("requires_special_permit").IsRequired();
        builder.Property(x => x.HandlingInstructions).HasColumnName("handling_instructions");

        builder.Property(x => x.DeclaredCargoValue).HasColumnName("declared_cargo_value").HasPrecision(14, 2);
        builder.Property(x => x.DeclaredCargoCurrencyCode).HasColumnName("declared_cargo_currency_code");
        builder.Property(x => x.IsNegotiable).HasColumnName("is_negotiable").IsRequired();
        builder.Property(x => x.FreightPriceAmount).HasColumnName("freight_price_amount").HasPrecision(12, 2);
        builder.Property(x => x.LoadCurrency).HasColumnName("load_currency");
        builder.Property(x => x.DraftAudience).HasColumnName("draft_audience");
        builder.Property(x => x.HasDocRulesSnapshot).HasColumnName("has_doc_rules_snapshot").IsRequired();
        builder.Property(x => x.LatestDocSnapshotCycle).HasColumnName("latest_doc_snapshot_cycle");

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}
