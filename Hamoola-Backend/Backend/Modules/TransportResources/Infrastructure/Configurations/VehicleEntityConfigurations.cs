using Hamoola.TransportResources.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.TransportResources.Infrastructure.Configurations;

public sealed class VehicleConfiguration : IEntityTypeConfiguration<Vehicle>
{
    public void Configure(EntityTypeBuilder<Vehicle> builder)
    {
        builder.ToTable("vehicles", "transport_resources");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.OwnerUserProfileId).HasColumnName("owner_user_profile_id").IsRequired();
        builder.Property(x => x.OwnerUserId).HasColumnName("owner_user_id").IsRequired();
        builder.HasIndex(x => x.OwnerUserProfileId).HasDatabaseName("ix_vehicles_owner_user_profile_id");
        builder.Property(x => x.UnitRole).HasColumnName("unit_role").HasConversion<string>().HasMaxLength(30).IsRequired();
        builder.Property(x => x.VehicleType).HasColumnName("vehicle_type").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.Make).HasColumnName("make").HasMaxLength(100);
        builder.Property(x => x.Model).HasColumnName("model").HasMaxLength(100);
        builder.Property(x => x.ManufactureYear).HasColumnName("manufacture_year").IsRequired();
        builder.Property(x => x.PlateNumber).HasColumnName("plate_number").HasMaxLength(50).IsRequired();
        builder.Property(x => x.ChassisNumber).HasColumnName("chassis_number").HasMaxLength(100).IsRequired();
        builder.Property(x => x.Color).HasColumnName("color").HasMaxLength(50);
        builder.Property(x => x.TrailerType).HasColumnName("trailer_type").HasConversion<string>().HasMaxLength(50);
        builder.Property(x => x.BodyType).HasColumnName("body_type").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.MaxPayloadKg).HasColumnName("max_payload_kg").HasColumnType("numeric(12,2)").IsRequired();
        builder.Property(x => x.InputPayloadUnit).HasColumnName("input_payload_unit").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.VolumeCapacityCubicMeters).HasColumnName("volume_capacity_cubic_meters").HasColumnType("numeric(10,2)").IsRequired();
        builder.Property(x => x.RegistrationCardNumber).HasColumnName("registration_card_number").HasMaxLength(100);
        builder.Property(x => x.RegistrationIssuingAuthority).HasColumnName("registration_issuing_authority").HasMaxLength(150);
        builder.Property(x => x.RegistrationIssueDate).HasColumnName("registration_issue_date");
        builder.Property(x => x.RegistrationExpiryDate).HasColumnName("registration_expiry_date");
        builder.Property(x => x.OwnershipProofType).HasColumnName("ownership_proof_type").HasConversion<string>().HasMaxLength(50);
        builder.Property(x => x.IsApproved).HasColumnName("is_approved").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.OfficialVersion).HasColumnName("official_version").IsRequired().HasDefaultValue(0);
        builder.Property(x => x.ApprovedSnapshotId).HasColumnName("approved_snapshot_id");
        builder.Property(x => x.ReplacedByVehicleId).HasColumnName("replaced_by_vehicle_id");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}

public sealed class VehicleCombinationConfiguration : IEntityTypeConfiguration<VehicleCombination>
{
    public void Configure(EntityTypeBuilder<VehicleCombination> builder)
    {
        builder.ToTable("vehicle_combinations", "transport_resources");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.OwnerUserProfileId).HasColumnName("owner_user_profile_id").IsRequired();
        builder.HasIndex(x => x.OwnerUserProfileId).HasDatabaseName("ix_vehicle_combinations_owner_user_profile_id");
        builder.Property(x => x.TractorVehicleId).HasColumnName("tractor_vehicle_id").IsRequired();
        builder.Property(x => x.TrailerVehicleId).HasColumnName("trailer_vehicle_id").IsRequired();
        builder.Property(x => x.CompatibilityStatus).HasColumnName("compatibility_status").HasConversion<string>().HasMaxLength(30).IsRequired();
        builder.Property(x => x.CompatibilityReviewedByAdminId).HasColumnName("compatibility_reviewed_by_admin_id");
        builder.Property(x => x.CompatibilityReviewedAtUtc).HasColumnName("compatibility_reviewed_at_utc");
        builder.Property(x => x.CompatibilityNotes).HasColumnName("compatibility_notes").HasMaxLength(1000);
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.OfficialVersion).HasColumnName("official_version").IsRequired().HasDefaultValue(0);
        builder.Property(x => x.ReplacedCombinationId).HasColumnName("replaced_combination_id");
        builder.Property(x => x.ReplacedByCombinationId).HasColumnName("replaced_by_combination_id");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}

public sealed class VehicleDraftConfiguration : IEntityTypeConfiguration<VehicleDraft>
{
    public void Configure(EntityTypeBuilder<VehicleDraft> builder)
    {
        builder.ToTable("vehicle_drafts", "transport_resources");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.OwnerUserProfileId).HasColumnName("owner_user_profile_id").IsRequired();
        builder.HasIndex(x => x.OwnerUserProfileId).HasDatabaseName("ix_vehicle_drafts_owner_user_profile_id");
        builder.Property(x => x.OwnerUserId).HasColumnName("owner_user_id").IsRequired();
        builder.Property(x => x.DraftSubjectType).HasColumnName("draft_subject_type").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.TargetVehicleId).HasColumnName("target_vehicle_id");
        builder.Property(x => x.TargetCombinationId).HasColumnName("target_combination_id");
        builder.Property(x => x.DraftStatus).HasColumnName("draft_status").HasMaxLength(50).IsRequired().HasDefaultValue("Draft");
        builder.Property(x => x.PayloadJson).HasColumnName("payload_json").HasColumnType("jsonb");
        builder.Property(x => x.EditVersion).HasColumnName("edit_version").IsRequired().HasDefaultValue(1);
        builder.Property(x => x.LastActivityAtUtc).HasColumnName("last_activity_at_utc").IsRequired();
        builder.Property(x => x.FrozenAtUtc).HasColumnName("frozen_at_utc");
        builder.Property(x => x.ResumedAtUtc).HasColumnName("resumed_at_utc");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
        builder.Property(x => x.ConcurrencyVersion).HasColumnName("concurrency_version").IsConcurrencyToken().IsRequired().HasDefaultValue(1);
    }
}

public sealed class VehicleDocumentConfiguration : IEntityTypeConfiguration<VehicleDocument>
{
    public void Configure(EntityTypeBuilder<VehicleDocument> builder)
    {
        builder.ToTable("vehicle_documents", "transport_resources");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.VehicleDraftId).HasColumnName("vehicle_draft_id").IsRequired();
        builder.Property(x => x.OwnerUserProfileId).HasColumnName("owner_user_profile_id").IsRequired();
        builder.HasIndex(x => new { x.VehicleDraftId, x.DocumentType })
            .IsUnique()
            .HasFilter("document_status != 'Superseded'")
            .HasDatabaseName("ix_vehicle_documents_draft_id_type_active");
        builder.Property(x => x.DocumentType).HasColumnName("document_type").HasMaxLength(50).IsRequired();
        builder.Property(x => x.FileName).HasColumnName("file_name").HasMaxLength(255).IsRequired();
        builder.Property(x => x.MimeType).HasColumnName("mime_type").HasMaxLength(100).IsRequired();
        builder.Property(x => x.FileSizeBytes).HasColumnName("file_size_bytes").IsRequired();
        builder.Property(x => x.StoragePath).HasColumnName("storage_path").HasMaxLength(500).IsRequired();
        builder.Property(x => x.Sha256Hash).HasColumnName("sha256_hash").HasMaxLength(64).IsRequired();
        builder.Property(x => x.DocumentStatus).HasColumnName("document_status").HasMaxLength(50).IsRequired().HasDefaultValue("Uploaded");
        builder.Property(x => x.RejectionReason).HasColumnName("rejection_reason").HasMaxLength(500);
        builder.Property(x => x.ReplacedByDocumentId).HasColumnName("replaced_by_document_id");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}

public sealed class VehicleVerificationSnapshotConfiguration : IEntityTypeConfiguration<VehicleVerificationSnapshot>
{
    public void Configure(EntityTypeBuilder<VehicleVerificationSnapshot> builder)
    {
        builder.ToTable("vehicle_verification_snapshots", "transport_resources");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.VehicleDraftId).HasColumnName("vehicle_draft_id").IsRequired();
        builder.Property(x => x.OwnerUserProfileId).HasColumnName("owner_user_profile_id").IsRequired();
        builder.Property(x => x.TargetVehicleId).HasColumnName("target_vehicle_id");
        builder.Property(x => x.VehicleCombinationId).HasColumnName("vehicle_combination_id");
        builder.Property(x => x.SubmissionNumber).HasColumnName("submission_number").IsRequired();
        builder.Property(x => x.DraftSubjectType).HasColumnName("draft_subject_type").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.SnapshotDataPayload).HasColumnName("snapshot_data_payload").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.SnapshotSha256).HasColumnName("snapshot_sha256").HasMaxLength(64).IsRequired();
        builder.Property(x => x.CapturedAtUtc).HasColumnName("captured_at_utc").IsRequired();
    }
}

public sealed class VehicleSnapshotDocumentConfiguration : IEntityTypeConfiguration<VehicleSnapshotDocument>
{
    public void Configure(EntityTypeBuilder<VehicleSnapshotDocument> builder)
    {
        builder.ToTable("vehicle_snapshot_documents", "transport_resources");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.SnapshotId).HasColumnName("snapshot_id").IsRequired();
        builder.Property(x => x.DocumentId).HasColumnName("document_id").IsRequired();
        builder.Property(x => x.DocumentType).HasColumnName("document_type").HasMaxLength(50).IsRequired();
        builder.Property(x => x.FileName).HasColumnName("file_name").HasMaxLength(255).IsRequired();
        builder.Property(x => x.MimeType).HasColumnName("mime_type").HasMaxLength(100).IsRequired();
        builder.Property(x => x.FileSizeBytes).HasColumnName("file_size_bytes").IsRequired();
        builder.Property(x => x.StoragePath).HasColumnName("storage_path").HasMaxLength(500).IsRequired();
        builder.Property(x => x.Sha256Hash).HasColumnName("sha256_hash").HasMaxLength(64).IsRequired();
        builder.Property(x => x.CapturedAtUtc).HasColumnName("captured_at_utc").IsRequired();
        builder.HasOne(x => x.Snapshot).WithMany(s => s.Documents).HasForeignKey(x => x.SnapshotId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class VehicleVerificationRequestConfiguration : IEntityTypeConfiguration<VehicleVerificationRequest>
{
    public void Configure(EntityTypeBuilder<VehicleVerificationRequest> builder)
    {
        builder.ToTable("vehicle_verification_requests", "transport_resources");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.VehicleDraftId).HasColumnName("vehicle_draft_id").IsRequired();
        builder.Property(x => x.OwnerUserProfileId).HasColumnName("owner_user_profile_id").IsRequired();
        builder.Property(x => x.SnapshotId).HasColumnName("snapshot_id").IsRequired();
        builder.Property(x => x.VehicleCombinationId).HasColumnName("vehicle_combination_id");
        builder.HasIndex(x => x.VehicleCombinationId).HasDatabaseName("ix_vehicle_verification_requests_combination_id");
        builder.Property(x => x.SubmissionNumber).HasColumnName("submission_number").IsRequired();
        builder.Property(x => x.DraftSubjectType).HasColumnName("draft_subject_type").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.RequestStatus).HasColumnName("request_status").HasMaxLength(50).IsRequired().HasDefaultValue("Submitted");
        builder.Property(x => x.ReviewerAdminId).HasColumnName("reviewer_admin_id");
        builder.Property(x => x.DecidedAtUtc).HasColumnName("decided_at_utc");
        builder.Property(x => x.RejectionReasonSummary).HasColumnName("rejection_reason_summary").HasMaxLength(1000);
        builder.Property(x => x.IngestionStatus).HasColumnName("ingestion_status").HasMaxLength(50).IsRequired().HasDefaultValue("NotAttempted");
        builder.HasIndex(x => x.IngestionStatus).HasDatabaseName("ix_vehicle_verification_requests_ingestion_status");
        builder.Property(x => x.IngestionCaseId).HasColumnName("ingestion_case_id");
        builder.Property(x => x.IngestionAttemptCount).HasColumnName("ingestion_attempt_count").IsRequired().HasDefaultValue(0);
        builder.Property(x => x.LastIngestionError).HasColumnName("last_ingestion_error").HasMaxLength(2000);
        builder.Property(x => x.SubmittedAtUtc).HasColumnName("submitted_at_utc").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
        builder.HasOne(x => x.Snapshot).WithMany().HasForeignKey(x => x.SnapshotId).OnDelete(DeleteBehavior.Cascade);
    }
}

