using Hamoola.Modules.Verification.Domain.Entities;
using Hamoola.Modules.Verification.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence.Configurations;

internal sealed class CompanyDraftConfiguration : IEntityTypeConfiguration<CompanyDraft>
{
    public void Configure(EntityTypeBuilder<CompanyDraft> builder)
    {
        builder.ToTable("company_drafts", VerificationDbContext.Schema);
        builder.HasKey(x => x.RequestId).HasName("pk_company_drafts");

        builder.Property(x => x.CompanyRole)
            .HasMaxLength(25)
            .HasConversion(
                v => VerificationEnumCodec.ToDatabaseValue(v),
                v => ParseCompanyRole(v))
            .IsRequired();
        builder.Property(x => x.EnterpriseName).HasMaxLength(200);
        builder.Property(x => x.CommercialRegistrationNumber).HasMaxLength(50);
        builder.Property(x => x.CrExpiryDate).HasColumnType("date");
        builder.Property(x => x.TransportLicenseNumber).HasMaxLength(50);
        builder.Property(x => x.TransportLicenseExpiryDate).HasColumnType("date");
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }

    private static CompanyRole ParseCompanyRole(string raw)
        => VerificationEnumCodec.TryParse<CompanyRole>(raw, out var val)
            ? val
            : throw new InvalidOperationException($"Unsupported company_role '{raw}'.");
}
