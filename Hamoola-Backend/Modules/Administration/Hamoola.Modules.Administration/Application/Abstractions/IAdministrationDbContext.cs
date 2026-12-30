using System.Data;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Hamoola.Modules.Administration.Domain.Catalogs;
using Hamoola.Modules.Administration.Domain.Finance;
using Hamoola.Modules.Administration.Domain.Geography;
using Hamoola.Modules.Administration.Domain.Governance;
using Hamoola.Modules.Administration.Domain.Vehicles;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace Hamoola.Modules.Administration.Application.Abstractions;

internal interface IAdministrationDbContext
{
    DbSet<CatalogVersion> CatalogVersions { get; }
    DbSet<AdminAuditLog> AdminAuditLogs { get; }
    DbSet<Country> Countries { get; }
    DbSet<Region> Regions { get; }
    DbSet<City> Cities { get; }
    DbSet<District> Districts { get; }
    DbSet<GeoImportBatch> GeoImportBatches { get; }
    DbSet<GeoSource> GeoSources { get; }
    DbSet<GeoSourceCoverageRule> GeoSourceCoverageRules { get; }
    DbSet<GeoSourceEntityMapping> GeoSourceEntityMappings { get; }
    DbSet<GeoBoundaryRevision> GeoBoundaryRevisions { get; }
    DbSet<LogisticsHub> LogisticsHubs { get; }
    DbSet<LogisticsHubAccessPoint> LogisticsHubAccessPoints { get; }
    DbSet<CustomLocationSuggestion> CustomLocationSuggestions { get; }
    DbSet<CustomLocationSuggestionSource> CustomLocationSuggestionSources { get; }
    DbSet<CargoCategory> CargoCategories { get; }
    DbSet<CargoItemType> CargoItemTypes { get; }
    DbSet<CargoItemSuggestion> CargoItemSuggestions { get; }
    DbSet<CargoItemSuggestionFollower> CargoItemSuggestionFollowers { get; }
    DbSet<CargoItemAlias> CargoItemAliases { get; }
    DbSet<SafetyReviewItem> SafetyReviewItems { get; }
    DbSet<SafetyReviewEvent> SafetyReviewEvents { get; }
    DbSet<MeasurementUnit> MeasurementUnits { get; }
    DbSet<PackagingUnit> PackagingUnits { get; }
    DbSet<DocumentType> DocumentTypes { get; }
    DbSet<DocumentRequirementRule> DocumentRequirementRules { get; }
    DbSet<TruckType> TruckTypes { get; }
    DbSet<BodyType> BodyTypes { get; }
    DbSet<TrailerType> TrailerTypes { get; }
    DbSet<HandlingRequirement> HandlingRequirements { get; }
    DbSet<HandlingRequirementBodyType> HandlingRequirementBodyTypes { get; }
    DbSet<HandlingRequirementTrailerType> HandlingRequirementTrailerTypes { get; }
    DbSet<VehiclePreset> VehiclePresets { get; }
    DbSet<Currency> Currencies { get; }
    DbSet<PublishingAudiencePolicy> PublishingAudiencePolicies { get; }
    DbSet<PublishingDistributionPolicy> PublishingDistributionPolicies { get; }
    DbSet<PricingModePolicy> PricingModePolicies { get; }
    DbSet<ActorOperationPolicy> ActorOperationPolicies { get; }
    DbSet<SystemSetting> SystemSettings { get; }
    DbSet<SystemSettingsAuditLog> SystemSettingsAuditLogs { get; }

    PropertyEntry<TEntity, uint> RowVersionEntry<TEntity>(TEntity entity)
        where TEntity : class;

    Task<T> ExecuteInTransactionAsync<T>(
        IsolationLevel isolationLevel,
        Func<CancellationToken, Task<T>> action,
        CancellationToken cancellationToken = default);

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
