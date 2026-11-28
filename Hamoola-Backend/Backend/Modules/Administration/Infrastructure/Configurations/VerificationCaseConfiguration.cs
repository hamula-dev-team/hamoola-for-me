using Hamoola.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Administration.Infrastructure.Configurations;

public sealed class VerificationCaseConfiguration : IEntityTypeConfiguration<VerificationCase>
{
    public void Configure(EntityTypeBuilder<VerificationCase> builder)
    {
        builder.ToTable("verification_cases", "administration", t =>
        {
            t.HasCheckConstraint(
                "ck_verification_cases_valid_account_type",
                "account_type IN ('Customer', 'IndividualMerchant', 'CompanyMerchant', 'Driver', 'TransportOffice', 'TransportCompany')");
            t.HasCheckConstraint(
                "ck_verification_cases_valid_draft_subject_type",
                "draft_subject_type IS NULL OR draft_subject_type IN ('PersonalIdentity', 'DriverLicense', 'VehicleIntegrated', 'VehicleTractor', 'VehicleTrailer', 'IndividualMerchantCommercial', 'CompanyMerchantCommercial', 'TransportOfficeFoundation', 'TransportOfficeCargoOfficeLicense', 'TransportOfficeCargoAgencyLicense', 'TransportCompanyFoundation', 'TransportCompanyLicense')");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.VerificationRequestId).HasColumnName("verification_request_id").IsRequired();
        builder.HasIndex(x => x.VerificationRequestId).IsUnique().HasDatabaseName("ix_verification_cases_verification_request_id");

        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.HasIndex(x => x.UserId).HasDatabaseName("ix_verification_cases_user_id");

        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id").IsRequired();
        builder.HasIndex(x => x.UserProfileId).HasDatabaseName("ix_verification_cases_user_profile_id");

        builder.Property(x => x.SnapshotId).HasColumnName("snapshot_id").IsRequired();
        builder.HasIndex(x => x.SnapshotId).HasDatabaseName("ix_verification_cases_snapshot_id");

        builder.Property(x => x.AccountType).HasColumnName("account_type").HasMaxLength(50).IsRequired();
        builder.HasIndex(x => x.AccountType).HasDatabaseName("ix_verification_cases_account_type");

        builder.Property(x => x.DraftSubjectType).HasColumnName("draft_subject_type").HasConversion<string>().HasMaxLength(50).IsRequired(false);
        builder.HasIndex(x => x.DraftSubjectType).HasDatabaseName("ix_verification_cases_draft_subject_type");

        builder.Property(x => x.VehicleCombinationId).HasColumnName("vehicle_combination_id").IsRequired(false);
        builder.HasIndex(x => x.VehicleCombinationId).HasDatabaseName("ix_verification_cases_vehicle_combination_id");

        builder.Property(x => x.SubmissionNumber).HasColumnName("submission_number").IsRequired();
        builder.Property(x => x.FullName).HasColumnName("full_name").HasMaxLength(200).IsRequired();
        builder.Property(x => x.PhoneNumber).HasColumnName("phone_number").HasMaxLength(50).IsRequired();

        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired();
        builder.HasIndex(x => x.Status).HasDatabaseName("ix_verification_cases_status");

        builder.Property(x => x.ActiveClaimId).HasColumnName("active_claim_id");
        builder.Property(x => x.SubmittedAtUtc).HasColumnName("submitted_at_utc").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.CompletedAtUtc).HasColumnName("completed_at_utc");
        builder.Property(x => x.LastReopenedAtUtc).HasColumnName("last_reopened_at_utc");
        builder.Property(x => x.ReopenCount).HasColumnName("reopen_count").IsRequired();

        builder.Property(x => x.ConcurrencyVersion)
            .HasColumnName("concurrency_version")
            .IsConcurrencyToken()
            .IsRequired();

        builder.HasMany(x => x.Claims)
            .WithOne(c => c.Case)
            .HasForeignKey(c => c.CaseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Decisions)
            .WithOne(d => d.Case)
            .HasForeignKey(d => d.CaseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.DocumentAudits)
            .WithOne(a => a.Case)
            .HasForeignKey(a => a.CaseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.OverrideOperations)
            .WithOne(o => o.Case)
            .HasForeignKey(o => o.CaseId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

