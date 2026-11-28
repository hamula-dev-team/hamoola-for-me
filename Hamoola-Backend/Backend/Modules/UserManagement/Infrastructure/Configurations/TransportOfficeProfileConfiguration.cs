using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportOfficeProfileConfiguration : IEntityTypeConfiguration<TransportOfficeProfile>
{
    public void Configure(EntityTypeBuilder<TransportOfficeProfile> builder)
    {
        builder.ToTable("transport_office_profiles", "user_management");

        builder.HasKey(x => x.UserProfileId);
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id");
        builder.Property(x => x.CommercialRegistrationNumber).HasColumnName("commercial_registration_number").HasMaxLength(50);
        builder.Property(x => x.BrokerLicenseNumber).HasColumnName("broker_license_number").HasMaxLength(50);
        builder.Property(x => x.BrokerLicenseExpiryDate).HasColumnName("broker_license_expiry_date");
        builder.Property(x => x.OfficeManagerName).HasColumnName("office_manager_name").HasMaxLength(200);

        builder.Property(x => x.LegalEntityName).HasColumnName("legal_entity_name").HasMaxLength(250);
        builder.Property(x => x.RegisteredCommercialActivitiesText).HasColumnName("registered_commercial_activities_text").HasMaxLength(500);
        builder.Property(x => x.CommercialIssuingOffice).HasColumnName("commercial_issuing_office").HasMaxLength(150);
        builder.Property(x => x.CommercialRegistrationDate).HasColumnName("commercial_registration_date");
        builder.Property(x => x.CommercialRenewalOrExpiryDate).HasColumnName("commercial_renewal_or_expiry_date");
        builder.Property(x => x.EntityLegalNature).HasColumnName("entity_legal_nature").HasConversion<string>().HasMaxLength(40);
        builder.Property(x => x.LegalFormCode).HasColumnName("legal_form_code").HasMaxLength(60);
        builder.Property(x => x.OtherLegalFormName).HasColumnName("other_legal_form_name").HasMaxLength(200);
        builder.Property(x => x.FormationDocumentNumber).HasColumnName("formation_document_number").HasMaxLength(80);
        builder.Property(x => x.FormationDate).HasColumnName("formation_date");
        builder.Property(x => x.RepresentativeCapacity).HasColumnName("representative_capacity").HasMaxLength(150);
        builder.Property(x => x.RepresentationBasis).HasColumnName("representation_basis").HasConversion<string>().HasMaxLength(50);
        builder.Property(x => x.AuthorizationDocumentNumber).HasColumnName("authorization_document_number").HasMaxLength(80);
        builder.Property(x => x.AuthorizationIssueDate).HasColumnName("authorization_issue_date");
        builder.Property(x => x.AuthorizationIssuingAuthority).HasColumnName("authorization_issuing_authority").HasMaxLength(200);
        builder.Property(x => x.AuthorizationExpiryDate).HasColumnName("authorization_expiry_date");
        builder.Property(x => x.ChamberMembershipNumber).HasColumnName("chamber_membership_number").HasMaxLength(80);
        builder.Property(x => x.ChamberIssuingAuthority).HasColumnName("chamber_issuing_authority").HasMaxLength(150);
        builder.Property(x => x.ChamberCardExpiryDate).HasColumnName("chamber_card_expiry_date");

        builder.Property(x => x.ApprovedCommercialRegistryDocumentId).HasColumnName("approved_commercial_registry_document_id");
        builder.Property(x => x.ApprovedFormationDocumentId).HasColumnName("approved_formation_document_id");
        builder.Property(x => x.ApprovedAuthorizationDocumentId).HasColumnName("approved_authorization_document_id");
        builder.Property(x => x.ApprovedChamberCardDocumentId).HasColumnName("approved_chamber_card_document_id");

        builder.Property(x => x.IsFoundationApproved).HasColumnName("is_foundation_approved").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.ApprovedFoundationSnapshotId).HasColumnName("approved_foundation_snapshot_id");
        builder.Property(x => x.FoundationVerifiedVersion).HasColumnName("foundation_verified_version").IsRequired().HasDefaultValue(0);
        builder.Property(x => x.ApprovedAtUtc).HasColumnName("approved_at_utc");
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Ignore(x => x.IsOfficeApproved);
    }
}
