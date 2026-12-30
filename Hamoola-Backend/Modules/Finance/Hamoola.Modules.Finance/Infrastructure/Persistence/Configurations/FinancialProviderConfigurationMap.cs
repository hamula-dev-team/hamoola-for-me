using Hamoola.Modules.Finance.Domain.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class FinancialProviderConfigurationMap : IEntityTypeConfiguration<FinancialProvider>
{
    public void Configure(EntityTypeBuilder<FinancialProvider> builder)
    {
        builder.ToTable("financial_providers");
        builder.HasKey(p => p.ProviderId);

        builder.Property(p => p.ProviderId).ValueGeneratedNever();
        builder.Property(p => p.ProviderCode).IsRequired();
        builder.Property(p => p.ProviderCategory).HasMaxLength(32).IsRequired();
        builder.Property(p => p.CountryIso2).HasColumnType("char(2)").HasMaxLength(2).IsRequired();
        builder.Property(p => p.NameAr).IsRequired();
        builder.Property(p => p.NameEn).IsRequired();
        builder.Property(p => p.LogoUrl).HasMaxLength(512);
        builder.Property(p => p.SupportedCurrencies).HasColumnType("text[]").IsRequired();
        builder.Property(p => p.SupportsManualReceiptTopup).IsRequired();
        builder.Property(p => p.SupportsApiTopup).IsRequired();
        builder.Property(p => p.SupportsManualPayout).IsRequired();
        builder.Property(p => p.SupportsApiPayout).IsRequired();
        builder.Property(p => p.IsApiEnabled).IsRequired();
        builder.Property(p => p.SortOrder).IsRequired();
        builder.Property(p => p.IsActive).IsRequired();
        builder.Property(p => p.CreatedAtUtc).IsRequired();
        builder.Property(p => p.UpdatedAtUtc).IsRequired();
        builder.Property(p => p.UpdatedByFinanceAdminUserId);

        builder.HasIndex(p => p.ProviderCode)
            .IsUnique()
            .HasDatabaseName("uq_fp_code");
    }
}
