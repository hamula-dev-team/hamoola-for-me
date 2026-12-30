using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Domain.Claims;
using Hamoola.Modules.Execution.Domain.Delivery;
using Hamoola.Modules.Execution.Domain.Outbox;
using Hamoola.Modules.Execution.Domain.Ratings;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Execution.Infrastructure.Persistence.Configurations;

internal sealed class LoadAssignmentConfiguration : IEntityTypeConfiguration<LoadAssignment>
{
    public void Configure(EntityTypeBuilder<LoadAssignment> b)
    {
        b.ToTable("load_assignments", ExecutionDbContext.SchemaName);
        b.HasKey(x => x.AssignmentId);
        b.Property(x => x.ReadinessChecklistJson).HasColumnType("jsonb");
        b.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();
    }
}

internal sealed class CapacityCommitmentConfiguration : IEntityTypeConfiguration<CapacityCommitment>
{
    public void Configure(EntityTypeBuilder<CapacityCommitment> b)
    {
        b.ToTable("capacity_commitments", ExecutionDbContext.SchemaName);
        b.HasKey(x => x.CommitmentId);
        b.HasOne<LoadAssignment>()
            .WithMany()
            .HasForeignKey(x => x.AssignmentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class LoadExecutionEventConfiguration : IEntityTypeConfiguration<LoadExecutionEvent>
{
    public void Configure(EntityTypeBuilder<LoadExecutionEvent> b)
    {
        b.ToTable("load_execution_events", ExecutionDbContext.SchemaName);
        b.HasKey(x => x.EventId);
        b.Property(x => x.MetadataJson).HasColumnType("jsonb");
        b.HasOne<LoadAssignment>()
            .WithMany()
            .HasForeignKey(x => x.AssignmentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class DeliveryProofConfiguration : IEntityTypeConfiguration<DeliveryProof>
{
    public void Configure(EntityTypeBuilder<DeliveryProof> b)
    {
        b.ToTable("delivery_proofs", ExecutionDbContext.SchemaName);
        b.HasKey(x => x.DeliveryProofId);
        b.Property(x => x.EvidenceFilesJson).HasColumnType("jsonb");
        b.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();
        b.HasOne<LoadAssignment>()
            .WithMany()
            .HasForeignKey(x => x.AssignmentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class PostClosureClaimConfiguration : IEntityTypeConfiguration<PostClosureClaim>
{
    public void Configure(EntityTypeBuilder<PostClosureClaim> b)
    {
        b.ToTable("post_closure_claims", ExecutionDbContext.SchemaName);
        b.HasKey(x => x.ClaimId);
        b.Property(x => x.EvidenceFilesJson).HasColumnType("jsonb");
        b.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();
        b.HasOne<LoadAssignment>()
            .WithMany()
            .HasForeignKey(x => x.AssignmentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class TripRatingConfiguration : IEntityTypeConfiguration<TripRating>
{
    public void Configure(EntityTypeBuilder<TripRating> b)
    {
        b.ToTable("trip_ratings", ExecutionDbContext.SchemaName);
        b.HasKey(x => x.RatingId);
        b.Property(x => x.OperationalTags).HasColumnType("text[]");
        b.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();
        b.HasOne<LoadAssignment>()
            .WithMany()
            .HasForeignKey(x => x.AssignmentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class ExecutionOutboxMessageConfiguration : IEntityTypeConfiguration<ExecutionOutboxMessage>
{
    public void Configure(EntityTypeBuilder<ExecutionOutboxMessage> b)
    {
        b.ToTable("outbox_messages", ExecutionDbContext.SchemaName);
        b.HasKey(x => x.OutboxMessageId);
        b.Property(x => x.PayloadJson).HasColumnType("jsonb");
        b.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();
    }
}
