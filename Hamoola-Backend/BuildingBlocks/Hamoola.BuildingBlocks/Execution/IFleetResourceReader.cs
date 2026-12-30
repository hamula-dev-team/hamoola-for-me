namespace Hamoola.BuildingBlocks.Execution;

/// <summary>
/// Read-only fleet/driver descriptor bridged from the external Fleet/Profiles track.
/// Swappable to <c>transport_resources.*</c> once teammate Shehab merges Fleet tables.
/// </summary>
public sealed record FleetDriverSummaryDto(
    Guid? DriverId,
    string FullName,
    string? PhoneNumber,
    bool IsVerified);

public sealed record FleetVehicleSummaryDto(
    Guid? VehicleId,
    string PlateNumber,
    Guid? TruckTypeId,
    string? SummaryLabel,
    bool IsAvailable);

public sealed record ProviderFleetSnapshotDto(
    Guid ProviderAccountId,
    string ProviderDisplayName,
    bool HasRegisteredFleetCatalog,
    IReadOnlyList<FleetDriverSummaryDto> Drivers,
    IReadOnlyList<FleetVehicleSummaryDto> Vehicles);

/// <summary>
/// Narrow BuildingBlocks contract isolating <c>Hamoola.Modules.Execution</c> from
/// <c>Identity</c>, <c>Profiles</c>, and future <c>TransportResources</c>.
/// </summary>
public interface IFleetResourceReader
{
    Task<ProviderFleetSnapshotDto> GetProviderFleetSnapshotAsync(
        Guid providerAccountId,
        CancellationToken ct = default);
}
