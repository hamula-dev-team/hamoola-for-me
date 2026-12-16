using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence;

/// <summary>
/// Isolated EF Core DbContext owning the <c>administration</c> PostgreSQL schema.
/// </summary>
internal sealed class AdministrationDbContext(DbContextOptions<AdministrationDbContext> options) : DbContext(options)
{
    public const string Schema = "administration";
    public const string EmployeeCodeSequenceName = "seq_admin_staff_employee_code";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.HasSequence<long>(EmployeeCodeSequenceName, Schema)
            .StartsAt(2)
            .IncrementsBy(1);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AdministrationDbContext).Assembly);
    }
}
