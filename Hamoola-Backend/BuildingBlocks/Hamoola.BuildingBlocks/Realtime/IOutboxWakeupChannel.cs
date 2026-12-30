namespace Hamoola.BuildingBlocks.Realtime;

/// <summary>
/// In-process wakeup channel used to notify the outbox dispatcher immediately after a module commits.
/// </summary>
public interface IOutboxWakeupChannel
{
    ValueTask SignalAsync(string moduleName, CancellationToken cancellationToken = default);

    bool TrySignal(string moduleName);

    IAsyncEnumerable<string> ReadAllAsync(CancellationToken cancellationToken = default);
}

/// <summary>
/// Module-owned outbox batch processor invoked by <c>OutboxChannelListenerWorker</c>.
/// </summary>
public interface IOutboxModuleProcessor
{
    string ModuleName { get; }

    Task<int> ProcessPendingBatchAsync(CancellationToken cancellationToken = default);
}
