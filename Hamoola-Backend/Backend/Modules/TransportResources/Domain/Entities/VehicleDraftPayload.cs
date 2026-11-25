using Hamoola.TransportResources.Domain.Enums;

namespace Hamoola.TransportResources.Domain.Entities;

public sealed record VehicleDraftPayload
{
    public VehicleType? VehicleType { get; init; }
    public string? Make { get; init; }
    public string? Model { get; init; }
    public int? ManufactureYear { get; init; }
    public string? PlateNumber { get; init; }
    public string? ChassisNumber { get; init; }
    public string? Color { get; init; }
    public TrailerType? TrailerType { get; init; }
    public VehicleBodyType? BodyType { get; init; }
    public decimal? MaxPayload { get; init; }
    public PayloadUnit? PayloadUnit { get; init; }
    public decimal? VolumeCapacityCubicMeters { get; init; }
    public string? RegistrationCardNumber { get; init; }
    public string? RegistrationIssuingAuthority { get; init; }
    public DateOnly? RegistrationIssueDate { get; init; }
    public DateOnly? RegistrationExpiryDate { get; init; }
    public OwnershipProofType? OwnershipProofType { get; init; }
}

