using Hamoola.Modules.Verification.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence.Configurations;

internal sealed class AuditEventConfiguration : IEntityTypeConfiguration<AuditEvent>
{
    public void Configure(EntityTypeBuilder<AuditEvent> builder)
    {
        builder.ToTable("audit_events", VerificationDbContext.Schema);
        builder.HasKey(x => x.Id).HasName("audit_events_pkey");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.RequestId).IsRequired();
        builder.Property(x => x.SectionCode).HasMaxLength(30);
        builder.Property(x => x.EventType).HasMaxLength(50).IsRequired();
        builder.Property(x => x.ActorType).HasMaxLength(20).IsRequired();
        builder.Property(x => x.ActorId);
        builder.Property(x => x.Payload).HasColumnType("jsonb").HasDefaultValueSql("'{}'::jsonb").IsRequired();
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
    }
}
