using Hamoola.Modules.Finance.Domain.Providers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class FinancialProviderConfigEntityConfiguration : IEntityTypeConfiguration<FinancialProviderConfiguration>
{
    public void Configure(EntityTypeBuilder<FinancialProviderConfiguration> builder)
    {
        builder.ToTable("financial_provider_configurations");
        builder.HasKey(c => c.ProviderConfigId);

        builder.Property(c => c.ProviderConfigId).ValueGeneratedNever();
        builder.Property(c => c.FinancialProviderId).IsRequired();
        builder.Property(c => c.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3);
        builder.Property(c => c.ConfigVersion).IsRequired();
        builder.Property(c => c.IsCurrent).IsRequired();
        builder.Property(c => c.EffectiveFromUtc).IsRequired();
        builder.Property(c => c.IntegrationMode).HasMaxLength(32).IsRequired();
        builder.Property(c => c.FeeType).HasMaxLength(32).IsRequired();
        builder.Property(c => c.FeeValue).HasPrecision(12, 4).IsRequired();
        builder.Property(c => c.MinOperationAmount).HasPrecision(20, 4);
        builder.Property(c => c.MaxOperationAmount).HasPrecision(20, 4);
        builder.Property(c => c.VaultSecretRef);
        builder.Property(c => c.WebhookEnabled).IsRequired();
        builder.Property(c => c.IsActive).IsRequired();
        builder.Property(c => c.CreatedByFinanceAdminUserId).IsRequired();
        builder.Property(c => c.AuditReason);
        builder.Property(c => c.CreatedAtUtc).IsRequired();
        builder.Property(c => c.UpdatedAtUtc).IsRequired();

        builder.HasOne<FinancialProvider>()
            .WithMany()
            .HasForeignKey(c => c.FinancialProviderId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(c => new { c.FinancialProviderId, c.ConfigVersion })
            .IsUnique()
            .HasDatabaseName("uq_fpc_provider_version");
    }
}
