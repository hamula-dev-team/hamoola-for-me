using System.Threading.Channels;
using Hamoola.BuildingBlocks.Realtime;

namespace Hamoola.API.Realtime;

internal sealed class OutboxWakeupChannel : IOutboxWakeupChannel
{
    private readonly Channel<string> _channel = Channel.CreateBounded<string>(
        new BoundedChannelOptions(1024)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false
        });

    public ValueTask SignalAsync(string moduleName, CancellationToken cancellationToken = default)
        => _channel.Writer.WriteAsync(moduleName, cancellationToken);

    public bool TrySignal(string moduleName)
        => _channel.Writer.TryWrite(moduleName);

    public IAsyncEnumerable<string> ReadAllAsync(CancellationToken cancellationToken = default)
        => _channel.Reader.ReadAllAsync(cancellationToken);
}
