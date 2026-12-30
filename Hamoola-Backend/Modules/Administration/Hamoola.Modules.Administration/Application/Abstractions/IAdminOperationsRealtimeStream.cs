using System.Diagnostics.CodeAnalysis;
using System.Threading.Channels;

namespace Hamoola.Modules.Administration.Application.Abstractions;

/// <summary>
/// Lightweight invalidation-only event broadcast over the unified AdminWeb operations SSE stream.
/// Never carries PII or full entity payloads (Rule 19).
/// </summary>
public sealed record AdminQueueChangedEvent(
    string Topic,
    string Reason,
    DateTimeOffset EmittedAtUtc);

/// <summary>
/// Well-known SSE topic identifiers emitted on <c>/api/v1/admin/operations/stream</c>.
/// </summary>
public static class AdminOperationsTopics
{
    public const string CargoSuggestions = "cargo_suggestions";
    public const string SafetyReviews = "safety_reviews";
    public const string LocationSuggestions = "location_suggestions";
}

/// <summary>
/// Publishes lightweight queue-change signals after database commit.
/// Transport implementation can be swapped from in-memory Channel to PostgreSQL LISTEN/NOTIFY or Redis Pub/Sub.
/// </summary>
public interface IAdminOperationsRealtimeNotifier
{
    void Notify(string topic, string reason = "QUEUE_UPDATED");
}

/// <summary>
/// Subscription surface consumed exclusively by the Admin operations SSE endpoint.
/// </summary>
public interface IAdminOperationsRealtimeStream
{
    bool TrySubscribe(
        Guid staffId,
        out Guid subscriptionId,
        [NotNullWhen(true)] out ChannelReader<AdminQueueChangedEvent>? reader);

    void Unsubscribe(Guid subscriptionId);
}
