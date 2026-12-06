using Hamoola.Identity.Application;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Identity.Infrastructure;

public sealed class IdentitySessionCleanupService(
    IIdentitySessionStore sessionStore,
    TimeProvider timeProvider) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await using (var lease = await sessionStore.AcquireLockAsync(stoppingToken))
            {
                await sessionStore.RemoveExpiredAsync(timeProvider.GetUtcNow(), stoppingToken);
            }

            await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
        }
    }
}
