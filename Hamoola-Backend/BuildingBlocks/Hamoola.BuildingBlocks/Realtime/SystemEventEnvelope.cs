namespace Hamoola.BuildingBlocks.Realtime;

/// <summary>
/// Unified thin-payload real-time event envelope shared across SignalR hubs and transactional outbox processors.
/// Must never contain PII.
/// </summary>
public sealed record SystemEventEnvelope(
    Guid EventId,
    string EventType,
    string Entity,
    string EntityId,
    long? Revision,
    DateTimeOffset OccurredAtUtc,
    string? CorrelationId,
    object? Payload = null)
{
    /// <summary>Creates a new <see cref="SystemEventEnvelope"/> with a time-ordered UUIDv7 <see cref="EventId"/>.</summary>
    public static SystemEventEnvelope Create(
        string eventType,
        string entity,
        string entityId,
        DateTimeOffset occurredAtUtc,
        long? revision = null,
        string? correlationId = null,
        object? payload = null)
        => new(
            Guid.CreateVersion7(),
            eventType,
            entity,
            entityId,
            revision,
            occurredAtUtc,
            correlationId,
            payload);
}
