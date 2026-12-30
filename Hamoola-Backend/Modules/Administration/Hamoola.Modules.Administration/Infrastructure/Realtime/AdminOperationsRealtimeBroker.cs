using System.Collections.Concurrent;
using System.Diagnostics.CodeAnalysis;
using System.Threading.Channels;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Administration.Application.Abstractions;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Administration.Infrastructure.Realtime;

/// <summary>
/// Single-instance in-memory fan-out broker pushing invalidation-only queue events
/// to the unified AdminWeb operations SSE stream (Rule 19).
/// </summary>
internal sealed class AdminOperationsRealtimeBroker(
    TimeProvider timeProvider,
    IOptions<RateLimitingOptions>? rateLimitingOptions = null)
    : IAdminOperationsRealtimeNotifier, IAdminOperationsRealtimeStream
{
    private readonly ConcurrentDictionary<Guid, (Guid StaffId, Channel<AdminQueueChangedEvent> Channel)> _subscribers = new();
    private readonly Dictionary<Guid, int> _staffConnectionCounts = new();
    private readonly Lock _gate = new();
    private readonly int _maxConcurrentPerStaff = Math.Max(1, rateLimitingOptions?.Value.SseMaxConcurrentPerStaff ?? 5);

    public bool TrySubscribe(
        Guid staffId,
        out Guid subscriptionId,
        [NotNullWhen(true)] out ChannelReader<AdminQueueChangedEvent>? reader)
    {
        if (staffId == Guid.Empty)
        {
            subscriptionId = Guid.Empty;
            reader = null;
            return false;
        }

        lock (_gate)
        {
            var currentCount = _staffConnectionCounts.GetValueOrDefault(staffId, 0);
            if (currentCount >= _maxConcurrentPerStaff)
            {
                subscriptionId = Guid.Empty;
                reader = null;
                return false;
            }

            _staffConnectionCounts[staffId] = currentCount + 1;
            subscriptionId = Guid.NewGuid();
        }

        var channel = Channel.CreateBounded<AdminQueueChangedEvent>(new BoundedChannelOptions(32)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false,
        });

        _subscribers[subscriptionId] = (staffId, channel);
        reader = channel.Reader;
        return true;
    }

    public void Unsubscribe(Guid subscriptionId)
    {
        if (!_subscribers.TryRemove(subscriptionId, out var entry))
        {
            return;
        }

        entry.Channel.Writer.TryComplete();

        lock (_gate)
        {
            if (_staffConnectionCounts.TryGetValue(entry.StaffId, out var count))
            {
                if (count <= 1)
                {
                    _staffConnectionCounts.Remove(entry.StaffId);
                }
                else
                {
                    _staffConnectionCounts[entry.StaffId] = count - 1;
                }
            }
        }
    }

    public void Notify(string topic, string reason = "QUEUE_UPDATED")
    {
        if (string.IsNullOrWhiteSpace(topic))
        {
            return;
        }

        var safeReason = string.IsNullOrWhiteSpace(reason) ? "QUEUE_UPDATED" : reason.Trim();
        var evt = new AdminQueueChangedEvent(topic.Trim(), safeReason, timeProvider.GetUtcNow());
        foreach (var kvp in _subscribers)
        {
            kvp.Value.Channel.Writer.TryWrite(evt);
        }
    }
}
