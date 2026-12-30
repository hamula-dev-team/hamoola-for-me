namespace Hamoola.Modules.TransportRequests.Domain.Loads;

/// <summary>
/// Lightweight creation-batch header for PH01 Bulk Load Creation (<c>transport_requests.load_creation_batches</c>).
/// Enforces IdempotencyKey + SHA-256 PayloadHash without introducing a parallel group lifecycle (DEC-PROD-004/005).
/// </summary>
public sealed class LoadCreationBatch
{
    private LoadCreationBatch() { }

    public Guid CreationBatchId { get; private set; }
    public Guid OwnerAccountId { get; private set; }
    public Guid CreatedByActorUserId { get; private set; }
    public string IdempotencyKey { get; private set; } = string.Empty;
    public string PayloadHashSha256 { get; private set; } = string.Empty;
    public int RequestedCount { get; private set; }
    public int CreatedCount { get; private set; }
    public decimal? TotalPlannedWeightKg { get; private set; }
    public string? BatchLabel { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static LoadCreationBatch Create(
        Guid ownerAccountId,
        Guid createdByActorUserId,
        string idempotencyKey,
        string payloadHashSha256,
        int requestedCount,
        decimal? totalPlannedWeightKg,
        string? batchLabel,
        DateTimeOffset nowUtc)
    {
        return new LoadCreationBatch
        {
            CreationBatchId = Guid.CreateVersion7(),
            OwnerAccountId = ownerAccountId,
            CreatedByActorUserId = createdByActorUserId,
            IdempotencyKey = idempotencyKey.Trim(),
            PayloadHashSha256 = payloadHashSha256.Trim(),
            RequestedCount = requestedCount,
            CreatedCount = requestedCount,
            TotalPlannedWeightKg = totalPlannedWeightKg,
            BatchLabel = string.IsNullOrWhiteSpace(batchLabel) ? null : batchLabel.Trim(),
            CreatedAtUtc = nowUtc,
        };
    }
}
