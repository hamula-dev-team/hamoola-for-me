using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class CommercialProfileConfiguration : IEntityTypeConfiguration<CommercialProfile>
{
    public void Configure(EntityTypeBuilder<CommercialProfile> builder)
    {
        builder.ToTable("commercial_profiles", "user_management");

        builder.HasKey(x => x.UserProfileId);
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id");
        builder.Property(x => x.CommercialRegistrationNumber).HasColumnName("commercial_registration_number").HasMaxLength(50);
        builder.Property(x => x.TaxNumber).HasColumnName("tax_number").HasMaxLength(50);
        builder.Property(x => x.CompanyLegalName).HasColumnName("company_legal_name").HasMaxLength(200);
        builder.Property(x => x.AuthorizedRepresentativeName).HasColumnName("authorized_representative_name").HasMaxLength(200);
        builder.Property(x => x.RepresentativeNationalId).HasColumnName("representative_national_id").HasMaxLength(50);
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}

