using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportLicenseIssuingAuthorityConfiguration : IEntityTypeConfiguration<TransportLicenseIssuingAuthority>
{
    public void Configure(EntityTypeBuilder<TransportLicenseIssuingAuthority> builder)
    {
        builder.ToTable("transport_license_issuing_authority_catalog", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Code).HasColumnName("code").HasMaxLength(60).IsRequired();
        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("ix_transport_license_authorities_code");

        builder.Property(x => x.AuthorityNameAr).HasColumnName("authority_name_ar").HasMaxLength(200).IsRequired();
        builder.Property(x => x.AuthorityNameEn).HasColumnName("authority_name_en").HasMaxLength(200).IsRequired();
        builder.Property(x => x.AuthorityType).HasColumnName("authority_type").HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.BranchName).HasColumnName("branch_name").HasMaxLength(150);
        builder.Property(x => x.GovernorateCode).HasColumnName("governorate_code").HasMaxLength(50).IsRequired();
        builder.Property(x => x.GeographicScope).HasColumnName("geographic_scope").HasConversion<string>().HasMaxLength(30).IsRequired();
        builder.Property(x => x.AllowedGovernoratesJson).HasColumnName("allowed_governorates_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.AllowedActivityKindsJson).HasColumnName("allowed_activity_kinds_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.LegalBasisReference).HasColumnName("legal_basis_reference").HasMaxLength(500).IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(30).IsRequired();
        builder.Property(x => x.RequiresExtraVerification).HasColumnName("requires_extra_verification").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}

