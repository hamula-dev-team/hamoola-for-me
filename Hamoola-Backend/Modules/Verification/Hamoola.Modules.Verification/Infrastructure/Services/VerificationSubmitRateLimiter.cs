using System.Collections.Concurrent;
using Hamoola.Modules.Verification.Application.Abstractions;

namespace Hamoola.Modules.Verification.Infrastructure.Services;

/// <summary>
/// Thread-safe sliding-window rate limiter protecting verification <c>/submit</c> endpoints against abuse.
/// </summary>
internal sealed class VerificationSubmitRateLimiter(TimeProvider timeProvider) : IVerificationSubmitRateLimiter
{
    private const int MaxAttemptsPerWindow = 5;
    private static readonly TimeSpan Window = TimeSpan.FromMinutes(15);
    private readonly ConcurrentDictionary<Guid, Queue<DateTimeOffset>> _buckets = new();

    public bool TryAcquire(Guid key, out int retryAfterSeconds)
    {
        if (key == Guid.Empty)
        {
            retryAfterSeconds = 0;
            return true;
        }

        var now = timeProvider.GetUtcNow();
        var cutoff = now - Window;
        var queue = _buckets.GetOrAdd(key, _ => new Queue<DateTimeOffset>());

        lock (queue)
        {
            while (queue.Count > 0 && queue.Peek() <= cutoff)
            {
                queue.Dequeue();
            }

            if (queue.Count >= MaxAttemptsPerWindow)
            {
                var oldest = queue.Peek();
                var wait = oldest + Window - now;
                retryAfterSeconds = Math.Max(1, (int)Math.Ceiling(wait.TotalSeconds));
                return false;
            }

            queue.Enqueue(now);
            retryAfterSeconds = 0;
            return true;
        }
    }
}
