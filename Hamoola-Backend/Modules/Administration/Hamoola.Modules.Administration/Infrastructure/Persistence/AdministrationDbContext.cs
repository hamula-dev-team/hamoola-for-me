using System.Data;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Hamoola.Modules.Administration.Domain.Catalogs;
using Hamoola.Modules.Administration.Domain.Finance;
using Hamoola.Modules.Administration.Domain.Geography;
using Hamoola.Modules.Administration.Domain.Governance;
using Hamoola.Modules.Administration.Domain.Vehicles;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence;

/// <summary>
/// Bounded Context DbContext for the `administration` PostgreSQL schema.
/// Strictly internal so Hamoola.API cannot bypass Application handlers.
/// </summary>
internal sealed class AdministrationDbContext(
    DbContextOptions<AdministrationDbContext> options)
    : DbContext(options), IAdministrationDbContext
{
    public const string SchemaName = "administration";

    public DbSet<CatalogVersion> CatalogVersions => Set<CatalogVersion>();
    public DbSet<AdminAuditLog> AdminAuditLogs => Set<AdminAuditLog>();
    public DbSet<Country> Countries => Set<Country>();
    public DbSet<Region> Regions => Set<Region>();
    public DbSet<City> Cities => Set<City>();
    public DbSet<District> Districts => Set<District>();
    public DbSet<GeoImportBatch> GeoImportBatches => Set<GeoImportBatch>();
    public DbSet<GeoSource> GeoSources => Set<GeoSource>();
    public DbSet<GeoSourceCoverageRule> GeoSourceCoverageRules => Set<GeoSourceCoverageRule>();
    public DbSet<GeoSourceEntityMapping> GeoSourceEntityMappings => Set<GeoSourceEntityMapping>();
    public DbSet<GeoBoundaryRevision> GeoBoundaryRevisions => Set<GeoBoundaryRevision>();
    public DbSet<LogisticsHub> LogisticsHubs => Set<LogisticsHub>();
    public DbSet<LogisticsHubAccessPoint> LogisticsHubAccessPoints => Set<LogisticsHubAccessPoint>();
    public DbSet<CustomLocationSuggestion> CustomLocationSuggestions => Set<CustomLocationSuggestion>();
    public DbSet<CustomLocationSuggestionSource> CustomLocationSuggestionSources => Set<CustomLocationSuggestionSource>();
    public DbSet<CargoCategory> CargoCategories => Set<CargoCategory>();
    public DbSet<CargoItemType> CargoItemTypes => Set<CargoItemType>();
    public DbSet<CargoItemSuggestion> CargoItemSuggestions => Set<CargoItemSuggestion>();
    public DbSet<CargoItemSuggestionFollower> CargoItemSuggestionFollowers => Set<CargoItemSuggestionFollower>();
    public DbSet<CargoItemAlias> CargoItemAliases => Set<CargoItemAlias>();
    public DbSet<SafetyReviewItem> SafetyReviewItems => Set<SafetyReviewItem>();
    public DbSet<SafetyReviewEvent> SafetyReviewEvents => Set<SafetyReviewEvent>();
    public DbSet<MeasurementUnit> MeasurementUnits => Set<MeasurementUnit>();
    public DbSet<PackagingUnit> PackagingUnits => Set<PackagingUnit>();
    public DbSet<DocumentType> DocumentTypes => Set<DocumentType>();
    public DbSet<DocumentRequirementRule> DocumentRequirementRules => Set<DocumentRequirementRule>();
    public DbSet<TruckType> TruckTypes => Set<TruckType>();
    public DbSet<BodyType> BodyTypes => Set<BodyType>();
    public DbSet<TrailerType> TrailerTypes => Set<TrailerType>();
    public DbSet<HandlingRequirement> HandlingRequirements => Set<HandlingRequirement>();
    public DbSet<HandlingRequirementBodyType> HandlingRequirementBodyTypes => Set<HandlingRequirementBodyType>();
    public DbSet<HandlingRequirementTrailerType> HandlingRequirementTrailerTypes => Set<HandlingRequirementTrailerType>();
    public DbSet<VehiclePreset> VehiclePresets => Set<VehiclePreset>();
    public DbSet<Currency> Currencies => Set<Currency>();
    public DbSet<PublishingAudiencePolicy> PublishingAudiencePolicies => Set<PublishingAudiencePolicy>();
    public DbSet<PublishingDistributionPolicy> PublishingDistributionPolicies => Set<PublishingDistributionPolicy>();
    public DbSet<PricingModePolicy> PricingModePolicies => Set<PricingModePolicy>();
    public DbSet<ActorOperationPolicy> ActorOperationPolicies => Set<ActorOperationPolicy>();
    public DbSet<SystemSetting> SystemSettings => Set<SystemSetting>();
    public DbSet<SystemSettingsAuditLog> SystemSettingsAuditLogs => Set<SystemSettingsAuditLog>();

    public PropertyEntry<TEntity, uint> RowVersionEntry<TEntity>(TEntity entity)
        where TEntity : class => Entry(entity).Property<uint>("RowVersion");

    public async Task<T> ExecuteInTransactionAsync<T>(
        IsolationLevel isolationLevel,
        Func<CancellationToken, Task<T>> action,
        CancellationToken cancellationToken = default)
    {
        if (!Database.IsRelational())
        {
            return await action(cancellationToken);
        }

        await using var tx = await Database.BeginTransactionAsync(isolationLevel, cancellationToken);
        var result = await action(cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return result;
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(SchemaName);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AdministrationDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
