using Hamoola.Communication.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Communication.Infrastructure;

public sealed class CommunicationDbContext : DbContext
{
    public CommunicationDbContext(DbContextOptions<CommunicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<InAppNotification> InAppNotifications => Set<InAppNotification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.HasDefaultSchema("communication");

        modelBuilder.Entity<InAppNotification>(entity =>
        {
            entity.ToTable("in_app_notifications");
            entity.HasKey(x => x.Id);

            entity.Property(x => x.RecipientUserId).IsRequired();
            entity.Property(x => x.EventType).HasMaxLength(120).IsRequired();
            entity.Property(x => x.Title).HasMaxLength(250).IsRequired();
            entity.Property(x => x.Message).HasMaxLength(2000).IsRequired();
            entity.Property(x => x.ReferenceType).HasMaxLength(120);
            entity.Property(x => x.IdempotencyKey).HasMaxLength(200).IsRequired();
            entity.Property(x => x.IsRead).IsRequired();
            entity.Property(x => x.CreatedAtUtc).IsRequired();

            entity.HasIndex(x => new { x.RecipientUserId, x.IdempotencyKey })
                .IsUnique()
                .HasDatabaseName("ix_in_app_notifications_recipient_idempotency");

            entity.HasIndex(x => new { x.RecipientUserId, x.IsRead, x.CreatedAtUtc })
                .HasDatabaseName("ix_in_app_notifications_recipient_read_created");
        });
    }
}
