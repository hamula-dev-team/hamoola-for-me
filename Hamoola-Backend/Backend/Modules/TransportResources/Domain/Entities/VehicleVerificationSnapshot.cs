using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.TransportResources.Domain.Entities;

public sealed class VehicleVerificationSnapshot
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid VehicleDraftId { get; set; }
    public Guid OwnerUserProfileId { get; set; }
    public Guid? TargetVehicleId { get; set; }
    public Guid? VehicleCombinationId { get; set; }
    public int SubmissionNumber { get; set; }
    public DraftSubjectType DraftSubjectType { get; set; }
    public string SnapshotDataPayload { get; set; } = string.Empty;
    public string SnapshotSha256 { get; set; } = string.Empty;
    public DateTimeOffset CapturedAtUtc { get; set; }

    public ICollection<VehicleSnapshotDocument> Documents { get; set; } = [];
}

