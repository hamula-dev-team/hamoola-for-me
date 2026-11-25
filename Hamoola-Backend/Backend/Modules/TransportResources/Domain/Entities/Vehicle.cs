using Hamoola.TransportResources.Domain.Enums;

namespace Hamoola.TransportResources.Domain.Entities;

public sealed class Vehicle
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid OwnerUserProfileId { get; set; }
    public Guid OwnerUserId { get; set; }
    public VehicleUnitRole UnitRole { get; set; }
    public VehicleType VehicleType { get; set; }
    public string? Make { get; set; }
    public string? Model { get; set; }
    public int ManufactureYear { get; set; }
    public string PlateNumber { get; set; } = string.Empty;
    public string ChassisNumber { get; set; } = string.Empty;
    public string? Color { get; set; }
    public TrailerType? TrailerType { get; set; }
    public VehicleBodyType BodyType { get; set; }
    public decimal MaxPayloadKg { get; set; }
    public PayloadUnit InputPayloadUnit { get; set; }
    public decimal VolumeCapacityCubicMeters { get; set; }
    public string? RegistrationCardNumber { get; set; }
    public string? RegistrationIssuingAuthority { get; set; }
    public DateOnly? RegistrationIssueDate { get; set; }
    public DateOnly? RegistrationExpiryDate { get; set; }
    public OwnershipProofType? OwnershipProofType { get; set; }
    public bool IsApproved { get; set; }
    public bool IsActive { get; set; }
    public int OfficialVersion { get; set; }
    public Guid? ApprovedSnapshotId { get; set; }
    public Guid? ReplacedByVehicleId { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}

