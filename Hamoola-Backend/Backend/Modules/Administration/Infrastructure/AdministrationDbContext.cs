using Hamoola.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Administration.Infrastructure;

public class AdministrationDbContext : DbContext
{
    public AdministrationDbContext(DbContextOptions<AdministrationDbContext> options)
        : base(options)
    {
    }

    public DbSet<VerificationCase> VerificationCases => Set<VerificationCase>();
    public DbSet<VerificationClaim> VerificationClaims => Set<VerificationClaim>();
    public DbSet<VerificationDecision> VerificationDecisions => Set<VerificationDecision>();
    public DbSet<RejectionReasonItem> RejectionReasonItems => Set<RejectionReasonItem>();
    public DbSet<DocumentAuditRecord> DocumentAuditRecords => Set<DocumentAuditRecord>();
    public DbSet<AdminOverrideOperation> AdminOverrideOperations => Set<AdminOverrideOperation>();
    public DbSet<AdminAuditLog> AdminAuditLogs => Set<AdminAuditLog>();
    public DbSet<SystemSetting> SystemSettings => Set<SystemSetting>();
    public DbSet<VehicleCombinationCompatibilityReview> VehicleCombinationCompatibilityReviews => Set<VehicleCombinationCompatibilityReview>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.HasDefaultSchema("administration");

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AdministrationDbContext).Assembly);
    }
}

