namespace Hamoola.Modules.Marketplace.Domain.Publishing;

/// <summary>
/// Append-only audit snapshot of every bid revision mapped to <c>marketplace.bid_revision_history</c>.
/// Protected by database trigger <c>trg_bid_revision_history_append_only</c>.
/// </summary>
public sealed class BidRevisionHistory
{
    private BidRevisionHistory() { }

    public Guid RevisionId { get; private set; }
    public Guid BidId { get; private set; }
    public Guid PublishingCycleId { get; private set; }
    public int RevisionNumber { get; private set; }
    public int PreviousVersion { get; private set; }
    public int NewVersion { get; private set; }
    public decimal PreviousAmount { get; private set; }
    public decimal NewAmount { get; private set; }
    public string[] ChangedFields { get; private set; } = [];
    public string PreviousSnapshotJson { get; private set; } = "{}";
    public string NewSnapshotJson { get; private set; } = "{}";
    public string? ChangeReason { get; private set; }
    public Guid RevisedByActorUserId { get; private set; }
    public DateTimeOffset RevisedAtUtc { get; private set; }

    internal static BidRevisionHistory Create(
        Guid bidId,
        Guid publishingCycleId,
        int revisionNumber,
        int previousVersion,
        int newVersion,
        decimal previousAmount,
        decimal newAmount,
        string[] changedFields,
        string previousSnapshotJson,
        string newSnapshotJson,
        string? changeReason,
        Guid revisedByActorUserId,
        DateTimeOffset revisedAtUtc)
    {
        return new BidRevisionHistory
        {
            RevisionId = Guid.CreateVersion7(),
            BidId = bidId,
            PublishingCycleId = publishingCycleId,
            RevisionNumber = revisionNumber,
            PreviousVersion = previousVersion,
            NewVersion = newVersion,
            PreviousAmount = decimal.Round(previousAmount, 2, MidpointRounding.AwayFromZero),
            NewAmount = decimal.Round(newAmount, 2, MidpointRounding.AwayFromZero),
            ChangedFields = changedFields,
            PreviousSnapshotJson = previousSnapshotJson,
            NewSnapshotJson = newSnapshotJson,
            ChangeReason = string.IsNullOrWhiteSpace(changeReason) ? null : changeReason.Trim(),
            RevisedByActorUserId = revisedByActorUserId,
            RevisedAtUtc = revisedAtUtc,
        };
    }
}
