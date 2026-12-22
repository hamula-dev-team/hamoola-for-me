using System.Collections.Concurrent;
using System.Threading.Channels;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;

namespace Hamoola.Modules.Verification.Infrastructure.Services;

/// <summary>
/// In-memory fan-out broker pushing real-time queue change signals to active AdminWeb SSE connections.
/// </summary>
internal sealed class VerificationQueueRealtimeBroker : IVerificationQueueRealtimeNotifier, IVerificationQueueRealtimeStream
{
    private readonly ConcurrentDictionary<Guid, Channel<string>> _subscribers = new();

    public (Guid SubscriptionId, ChannelReader<string> Reader) Subscribe()
    {
        var id = Guid.NewGuid();
        var channel = Channel.CreateBounded<string>(new BoundedChannelOptions(16)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false
        });
        _subscribers[id] = channel;
        return (id, channel.Reader);
    }

    public void Unsubscribe(Guid subscriptionId)
    {
        if (_subscribers.TryRemove(subscriptionId, out var channel))
        {
            channel.Writer.TryComplete();
        }
    }

    public void NotifyQueueChanged(string reason = "QUEUE_UPDATED")
    {
        var safeReason = string.IsNullOrWhiteSpace(reason) ? "QUEUE_UPDATED" : reason.Trim();
        foreach (var kvp in _subscribers)
        {
            kvp.Value.Writer.TryWrite(safeReason);
        }
    }
}
