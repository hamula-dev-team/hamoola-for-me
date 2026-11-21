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
                sessionStore.RemoveExpired(timeProvider.GetUtcNow());
            }

            await Task.Delay(TimeSpan.FromHours(1), stoppingToken);
        }
    }
}
