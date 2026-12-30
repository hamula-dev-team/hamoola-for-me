using Hamoola.Modules.Verification.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence;

/// <summary>
/// Isolated EF Core DbContext owning exclusively the <c>verification</c> PostgreSQL schema.
/// </summary>
internal sealed class VerificationDbContext(DbContextOptions<VerificationDbContext> options) : DbContext(options)
{
    public const string Schema = "verification";
    public const string DocumentsSchema = "documents";

    public DbSet<RejectionReason> RejectionReasons => Set<RejectionReason>();
    public DbSet<AuditEvent> AuditEvents => Set<AuditEvent>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(VerificationDbContext).Assembly);
    }
}
