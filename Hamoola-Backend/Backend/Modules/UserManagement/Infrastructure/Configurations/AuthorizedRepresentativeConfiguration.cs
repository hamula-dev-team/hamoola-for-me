using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class AuthorizedRepresentativeConfiguration : IEntityTypeConfiguration<AuthorizedRepresentative>
{
    public void Configure(EntityTypeBuilder<AuthorizedRepresentative> builder)
    {
        builder.ToTable("authorized_representatives", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.CompanyMerchantProfileId).HasColumnName("company_merchant_profile_id").IsRequired();
        builder.Property(x => x.FullName).HasColumnName("full_name").HasMaxLength(200).IsRequired();
        builder.Property(x => x.IdentityDocumentType).HasColumnName("identity_document_type").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.IdentityDocumentNumber).HasColumnName("identity_document_number").HasMaxLength(100).IsRequired();
        builder.Property(x => x.RepresentativeCapacity).HasColumnName("representative_capacity").HasMaxLength(100).IsRequired();
        builder.Property(x => x.RepresentationBasis).HasColumnName("representation_basis").HasConversion<string>().HasMaxLength(50);
        builder.Property(x => x.DocumentNumber).HasColumnName("document_number").HasMaxLength(100);
        builder.Property(x => x.IssuingAuthority).HasColumnName("issuing_authority").HasMaxLength(200);
        builder.Property(x => x.IssueDate).HasColumnName("issue_date");
        builder.Property(x => x.ValidityStartDate).HasColumnName("validity_start_date");
        builder.Property(x => x.ScopeOfPowers).HasColumnName("scope_of_powers").HasMaxLength(1000);
        builder.Property(x => x.AuthorizationDocumentId).HasColumnName("authorization_document_id");
        builder.Property(x => x.AuthorizationExpiryDate).HasColumnName("authorization_expiry_date");
        builder.Property(x => x.ApprovedIdentitySnapshotId).HasColumnName("approved_identity_snapshot_id");
        builder.Property(x => x.ApprovedIdentityVersion).HasColumnName("approved_identity_version").IsRequired().HasDefaultValue(0);
        builder.Property(x => x.IsIdentityApproved).HasColumnName("is_identity_approved").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.RepresentativeStatus).HasColumnName("representative_status").HasConversion<string>().HasMaxLength(30).IsRequired().HasDefaultValue(RepresentativeStatus.Pending);
        builder.Property(x => x.SuspensionReason).HasColumnName("suspension_reason").HasMaxLength(1000);
        builder.Property(x => x.SuspendedByAdminId).HasColumnName("suspended_by_admin_id");
        builder.Property(x => x.SuspendedAtUtc).HasColumnName("suspended_at_utc");
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.HasIndex(x => x.CompanyMerchantProfileId).IsUnique().HasDatabaseName("ix_authorized_representatives_company_id");
    }
}

