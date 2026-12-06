using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.TransportResources.Domain.Entities;

public sealed class VehicleDraft
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid OwnerUserProfileId { get; set; }
    public Guid OwnerUserId { get; set; }
    public DraftSubjectType DraftSubjectType { get; set; }
    public Guid? TargetVehicleId { get; set; }
    public Guid? TargetCombinationId { get; set; }
    public string DraftStatus { get; set; } = "Draft";
    public string? PayloadJson { get; set; }
    public int EditVersion { get; set; } = 1;
    public DateTimeOffset LastActivityAtUtc { get; set; }
    public DateTimeOffset? FrozenAtUtc { get; set; }
    public DateTimeOffset? ResumedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public int ConcurrencyVersion { get; set; } = 1;
}

