using Hamoola.Modules.Staff.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

/// <summary>
/// Isolated EF Core DbContext owning the <c>staff</c> PostgreSQL schema.
/// </summary>
internal sealed class StaffDbContext(DbContextOptions<StaffDbContext> options) : DbContext(options)
{
    public const string Schema = "staff";
    public const string RbacSchema = "rbac";
    public const string SettingsSchema = "settings";
    public const string AuditSchema = "audit";
    public const string EmployeeCodeSequenceName = "seq_employee_code";

    public DbSet<StaffOutboxMessage> OutboxMessages => Set<StaffOutboxMessage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.HasSequence<long>(EmployeeCodeSequenceName, Schema)
            .StartsAt(2)
            .IncrementsBy(1);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(StaffDbContext).Assembly);
    }
}
