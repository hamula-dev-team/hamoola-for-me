using Hamoola.Modules.Finance.Domain.Providers;
using Hamoola.Modules.Finance.Domain.Transfers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class UserFinancialAccountConfiguration : IEntityTypeConfiguration<UserFinancialAccount>
{
    public void Configure(EntityTypeBuilder<UserFinancialAccount> builder)
    {
        builder.ToTable("user_financial_accounts");
        builder.HasKey(a => a.UserFinancialAccountId);

        builder.Property(a => a.UserFinancialAccountId).ValueGeneratedNever();
        builder.Property(a => a.OwnerAccountId).IsRequired();
        builder.Property(a => a.FinancialProviderId).IsRequired();
        builder.Property(a => a.CurrencyCode).HasColumnType("char(3)").HasMaxLength(3).IsRequired();
        builder.Property(a => a.IdentifierType).HasMaxLength(32).IsRequired();
        builder.Property(a => a.AccountAliasName);
        builder.Property(a => a.AccountHolderName).IsRequired();
        builder.Property(a => a.AccountNumberOrIdentifier).IsRequired();
        builder.Property(a => a.SupportsTopup).IsRequired();
        builder.Property(a => a.SupportsPayout).IsRequired();
        builder.Property(a => a.IsDefaultForTopup).IsRequired();
        builder.Property(a => a.IsDefaultForPayout).IsRequired();

        builder.Property(a => a.OwnershipRelation).HasMaxLength(32).HasDefaultValue("RegisteredOwner").IsRequired();
        builder.Property(a => a.VerificationStatus).HasMaxLength(32).IsRequired();
        builder.Property(a => a.VerificationMethod).HasMaxLength(32);
        builder.Property(a => a.ProofAttachmentKey).HasMaxLength(255);
        builder.Property(a => a.ProofDocumentType).HasMaxLength(40);
        builder.Property(a => a.ProofSubmittedAtUtc);
        builder.Property(a => a.VerifiedAtUtc);
        builder.Property(a => a.VerifiedByFinanceAdminUserId);
        builder.Property(a => a.VerificationNotes);
        builder.Property(a => a.RejectionReason);

        builder.Property(a => a.DisabledAtUtc);
        builder.Property(a => a.DisabledByActorUserId);
        builder.Property(a => a.DisableReason);
        builder.Property(a => a.PayoutEligibleAfterUtc);

        builder.Property(a => a.IsActive).IsRequired();
        builder.Property(a => a.UpdatedByActorUserId);
        builder.Property(a => a.CreatedAtUtc).IsRequired();
        builder.Property(a => a.UpdatedAtUtc).IsRequired();

        builder.HasOne<FinancialProvider>()
            .WithMany()
            .HasForeignKey(a => a.FinancialProviderId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
