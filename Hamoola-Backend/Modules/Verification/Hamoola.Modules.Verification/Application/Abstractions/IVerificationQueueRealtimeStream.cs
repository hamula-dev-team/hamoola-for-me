using System.Threading.Channels;

namespace Hamoola.Modules.Verification.Application.Abstractions;

/// <summary>
/// Read-side subscription contract for live verification queue SSE change streams.
/// </summary>
public interface IVerificationQueueRealtimeStream
{
    (Guid SubscriptionId, ChannelReader<string> Reader) Subscribe();

    void Unsubscribe(Guid subscriptionId);
}
