using Hamoola.TransportResources.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.TransportResources.Infrastructure;

public class TransportResourcesDbContext : DbContext
{
    public TransportResourcesDbContext(DbContextOptions<TransportResourcesDbContext> options)
        : base(options)
    {
    }

    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
    public DbSet<VehicleCombination> VehicleCombinations => Set<VehicleCombination>();
    public DbSet<VehicleDraft> VehicleDrafts => Set<VehicleDraft>();
    public DbSet<VehicleDocument> VehicleDocuments => Set<VehicleDocument>();
    public DbSet<VehicleVerificationSnapshot> VehicleVerificationSnapshots => Set<VehicleVerificationSnapshot>();
    public DbSet<VehicleSnapshotDocument> VehicleSnapshotDocuments => Set<VehicleSnapshotDocument>();
    public DbSet<VehicleVerificationRequest> VehicleVerificationRequests => Set<VehicleVerificationRequest>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasDefaultSchema("transport_resources");
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(TransportResourcesDbContext).Assembly);
    }
}

