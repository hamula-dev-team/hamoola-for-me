using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class UserPortalAccountConfiguration : IEntityTypeConfiguration<UserPortalAccount>
{
    public void Configure(EntityTypeBuilder<UserPortalAccount> builder)
    {
        builder.ToTable("user_portal_accounts", IdentityDbContext.Schema, t =>
        {
            t.HasCheckConstraint("chk_user_portal_accounts_account_status", "account_status IN ('ACTIVE', 'SUSPENDED', 'REVOKED')");
            t.HasCheckConstraint(
                "chk_user_portal_accounts_account_type",
                "account_type IN ('SHIPPER_INDIVIDUAL', 'SHIPPER_BUSINESS', 'DRIVER', 'DRIVER_INDEPENDENT', 'DRIVER_FLEET', 'TRANSPORT_PARTNER')");
            t.HasCheckConstraint(
                "chk_user_portal_accounts_portal_type_consistency",
                "(portal_code IN ('SHIPPER_APP', 'SHIPPER_WEB') AND account_type IN ('SHIPPER_INDIVIDUAL', 'SHIPPER_BUSINESS')) OR " +
                "(portal_code = 'DRIVER_APP' AND ((account_type = 'DRIVER' AND verification_status IN ('UNVERIFIED', 'UNDER_REVIEW', 'REJECTED')) OR account_type IN ('DRIVER_INDEPENDENT', 'DRIVER_FLEET'))) OR " +
                "(portal_code = 'PARTNER_WEB' AND account_type = 'TRANSPORT_PARTNER')");
            t.HasCheckConstraint("chk_user_portal_accounts_updated_after_created", "updated_at >= created_at");
            t.HasCheckConstraint("chk_user_portal_accounts_verification_status", "verification_status IN ('UNVERIFIED', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED')");
            t.HasCheckConstraint("chk_user_portal_accounts_verified_after_created", "verified_at IS NULL OR verified_at >= created_at");
            t.HasCheckConstraint(
                "chk_user_portal_accounts_verified_consistency",
                "(verification_status = 'VERIFIED' AND verified_at IS NOT NULL) OR (verification_status <> 'VERIFIED' AND verified_at IS NULL)");
        });

        builder.HasKey(x => x.Id).HasName("pk_user_portal_accounts");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()").IsRequired();
        builder.Property(x => x.UserId).IsRequired();
        builder.Property(x => x.PortalCode).HasMaxLength(30).IsRequired();
        builder.Property(x => x.AccountType).HasConversion(new IdentityEnumConverter<PortalAccountType>()).HasMaxLength(30).IsRequired();
        builder.Property(x => x.VerificationStatus).HasConversion(new IdentityEnumConverter<AccountVerificationStatus>()).HasMaxLength(25).HasDefaultValue(AccountVerificationStatus.Unverified).HasSentinel((AccountVerificationStatus)0).IsRequired();
        builder.Property(x => x.AccountStatus).HasConversion(new IdentityEnumConverter<PortalAccountStatus>()).HasMaxLength(20).HasDefaultValue(PortalAccountStatus.Active).HasSentinel((PortalAccountStatus)0).IsRequired();
        builder.Property(x => x.VerifiedAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.CreatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.RowVersion).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();

        builder.HasIndex(x => x.UserId).IsUnique().HasDatabaseName("uq_user_portal_accounts_one_per_user");

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .HasConstraintName("fk_user_portal_accounts_user")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Portal)
            .WithMany()
            .HasForeignKey(x => x.PortalCode)
            .HasConstraintName("fk_user_portal_accounts_portal")
            .OnDelete(DeleteBehavior.Restrict);
    }
}
