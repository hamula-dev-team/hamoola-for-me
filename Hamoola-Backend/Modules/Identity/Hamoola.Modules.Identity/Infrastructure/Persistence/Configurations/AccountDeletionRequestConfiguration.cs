using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class AccountDeletionRequestConfiguration : IEntityTypeConfiguration<AccountDeletionRequest>
{
    public void Configure(EntityTypeBuilder<AccountDeletionRequest> builder)
    {
        builder.ToTable("account_deletion_requests", IdentityDbContext.Schema, t =>
        {
            t.HasCheckConstraint(
                "chk_account_deletion_requests_status",
                "status IN ('PENDING', 'CANCELLED', 'REJECTED', 'APPROVED')");
            t.HasCheckConstraint(
                "chk_account_deletion_requests_reviewed_after_requested",
                "reviewed_at_utc IS NULL OR reviewed_at_utc >= requested_at_utc");
        });

        builder.HasKey(x => x.Id).HasName("pk_account_deletion_requests");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()").IsRequired();
        builder.Property(x => x.UserId).IsRequired();
        builder.Property(x => x.UserReason).HasColumnType("text");
        builder.Property(x => x.Status)
            .HasConversion(new IdentityEnumConverter<AccountDeletionRequestStatus>())
            .HasMaxLength(20)
            .HasDefaultValue(AccountDeletionRequestStatus.Pending)
            .HasSentinel((AccountDeletionRequestStatus)0)
            .IsRequired();
        builder.Property(x => x.RequestedAtUtc).HasColumnName("requested_at_utc").HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.ReviewedByStaffId);
        builder.Property(x => x.AdminReason).HasColumnType("text");
        builder.Property(x => x.ReviewedAtUtc).HasColumnName("reviewed_at_utc").HasColumnType("timestamp with time zone");
        builder.Property(x => x.RowVersion).HasColumnName("xmin").HasColumnType("xid").IsRowVersion();

        builder.HasIndex(x => x.UserId).HasDatabaseName("idx_account_deletion_requests_user");
        builder.HasIndex(x => x.UserId)
            .IsUnique()
            .HasFilter("status = 'PENDING'")
            .HasDatabaseName("uq_account_deletion_requests_one_pending_per_user");
        builder.HasIndex(x => new { x.Status, x.RequestedAtUtc }).HasDatabaseName("idx_account_deletion_requests_status_requested");

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .HasConstraintName("fk_account_deletion_requests_user")
            .OnDelete(DeleteBehavior.Cascade);
    }
}
