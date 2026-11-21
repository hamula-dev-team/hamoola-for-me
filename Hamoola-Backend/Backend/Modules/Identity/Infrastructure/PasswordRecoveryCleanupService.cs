using Hamoola.Identity.Application;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Identity.Infrastructure;

public sealed class PasswordRecoveryCleanupService(
    IPasswordRecoveryStore recoveryStore,
    TimeProvider timeProvider) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await using (var lease = await recoveryStore.AcquireLockAsync(stoppingToken))
            {
                await recoveryStore.RemoveExpiredAsync(timeProvider.GetUtcNow(), stoppingToken);
            }

            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
        }
    }
}
