using Hamoola.Modules.Finance.Domain.Escrow;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class FinanceOutboxMessageConfiguration : IEntityTypeConfiguration<FinanceOutboxMessage>
{
    public void Configure(EntityTypeBuilder<FinanceOutboxMessage> builder)
    {
        builder.ToTable("outbox_messages", FinanceDbContext.SchemaName);
        builder.HasKey(x => x.OutboxMessageId);

        builder.Property(x => x.EventType).IsRequired();
        builder.Property(x => x.Destination).IsRequired();
        builder.Property(x => x.SourceOperationType).IsRequired();
        builder.Property(x => x.PayloadJson).HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.MessageStatus).IsRequired();
        builder.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();
    }
}
