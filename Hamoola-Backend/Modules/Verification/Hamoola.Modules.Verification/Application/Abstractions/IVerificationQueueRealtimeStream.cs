using System.Diagnostics.CodeAnalysis;
using System.Threading.Channels;

namespace Hamoola.Modules.Verification.Application.Abstractions;

/// <summary>
/// Read-side subscription contract for live verification queue SSE change streams.
/// </summary>
public interface IVerificationQueueRealtimeStream
{
    bool TrySubscribe(
        Guid staffId,
        out Guid subscriptionId,
        [NotNullWhen(true)] out ChannelReader<string>? reader);

    void Unsubscribe(Guid subscriptionId);
}
