using Hamoola.TransportResources.Domain.Enums;

namespace Hamoola.TransportResources.Domain.Entities;

public sealed class VehicleCombination
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid OwnerUserProfileId { get; set; }
    public Guid TractorVehicleId { get; set; }
    public Guid TrailerVehicleId { get; set; }
    public VehicleCombinationCompatibilityStatus CompatibilityStatus { get; set; } = VehicleCombinationCompatibilityStatus.PendingReview;
    public Guid? CompatibilityReviewedByAdminId { get; set; }
    public DateTimeOffset? CompatibilityReviewedAtUtc { get; set; }
    public string? CompatibilityNotes { get; set; }
    public bool IsActive { get; set; }
    public int OfficialVersion { get; set; }
    public Guid? ReplacedCombinationId { get; set; }
    public Guid? ReplacedByCombinationId { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}

