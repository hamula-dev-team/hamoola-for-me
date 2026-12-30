using System.Collections.Concurrent;
using System.Diagnostics.CodeAnalysis;
using System.Threading.Channels;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.Modules.Verification.Application.Abstractions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Verification.Infrastructure.Services;

/// <summary>
/// In-memory fan-out broker pushing real-time queue change signals to active AdminWeb SSE connections
/// and bridging <c>verification.queue.changed</c> events to <c>AdminEventsHub</c>.
/// </summary>
internal sealed class VerificationQueueRealtimeBroker(
    IOptions<RateLimitingOptions>? rateLimitingOptions = null,
    IRealtimeEventPublisher? realtimePublisher = null,
    TimeProvider? timeProvider = null,
    ILogger<VerificationQueueRealtimeBroker>? logger = null)
    : IVerificationQueueRealtimeNotifier, IVerificationQueueRealtimeStream
{
    private readonly ConcurrentDictionary<Guid, (Guid StaffId, Channel<string> Channel)> _subscribers = new();
    private readonly Dictionary<Guid, int> _staffConnectionCounts = new();
    private readonly Lock _gate = new();
    private readonly int _maxConcurrentPerStaff = Math.Max(1, rateLimitingOptions?.Value.SseMaxConcurrentPerStaff ?? 5);

    public bool TrySubscribe(
        Guid staffId,
        out Guid subscriptionId,
        [NotNullWhen(true)] out ChannelReader<string>? reader)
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

        var channel = Channel.CreateBounded<string>(new BoundedChannelOptions(16)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false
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

    public void NotifyQueueChanged(string reason = "QUEUE_UPDATED")
    {
        var safeReason = string.IsNullOrWhiteSpace(reason) ? "QUEUE_UPDATED" : reason.Trim();
        foreach (var kvp in _subscribers)
        {
            kvp.Value.Channel.Writer.TryWrite(safeReason);
        }

        if (realtimePublisher is null)
        {
            return;
        }

        var nowUtc = (timeProvider ?? TimeProvider.System).GetUtcNow();
        var envelope = SystemEventEnvelope.Create(
            "verification.queue.changed",
            "verification_queue",
            "queue",
            nowUtc,
            payload: new { reason = safeReason });

        _ = PublishSignalRBridgeAsync(envelope);
    }

    private async Task PublishSignalRBridgeAsync(SystemEventEnvelope envelope)
    {
        try
        {
            await realtimePublisher!.PublishToAdminPermissionAsync(
                "verification.view",
                envelope,
                CancellationToken.None);
        }
        catch (Exception ex)
        {
            logger?.LogWarning(ex, "Failed to bridge verification.queue.changed to AdminEventsHub.");
        }
    }
}
