using Hamoola.Modules.Finance.Domain.Escrow;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence.Configurations;

internal sealed class CompensationSagaConfiguration : IEntityTypeConfiguration<CompensationSaga>
{
    public void Configure(EntityTypeBuilder<CompensationSaga> builder)
    {
        builder.ToTable("compensation_sagas", FinanceDbContext.SchemaName);
        builder.HasKey(x => x.CompensationSagaId);

        builder.Property(x => x.SagaStatus).IsRequired();
        builder.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();

        builder.HasMany(x => x.Attempts)
            .WithOne()
            .HasForeignKey(x => x.CompensationSagaId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class SagaExecutionAttemptConfiguration : IEntityTypeConfiguration<SagaExecutionAttempt>
{
    public void Configure(EntityTypeBuilder<SagaExecutionAttempt> builder)
    {
        builder.ToTable("saga_execution_attempts", FinanceDbContext.SchemaName);
        builder.HasKey(x => x.AttemptId);

        builder.Property(x => x.AttemptTrigger).IsRequired();
        builder.Property(x => x.WorkerId).IsRequired();
        builder.Property(x => x.AttemptOutcome).IsRequired();
    }
}
