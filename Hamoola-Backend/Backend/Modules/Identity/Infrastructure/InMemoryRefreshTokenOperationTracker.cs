using System.Collections.Concurrent;
using Hamoola.Identity.Application;

namespace Hamoola.Identity.Infrastructure;

public sealed class InMemoryRefreshTokenOperationTracker : IRefreshTokenOperationTracker
{
    private readonly ConcurrentDictionary<string, byte> _inProgress = new(StringComparer.Ordinal);

    public bool TryBegin(string tokenHashKey) => _inProgress.TryAdd(tokenHashKey, 0);

    public void Complete(string tokenHashKey) => _inProgress.TryRemove(tokenHashKey, out _);
}
