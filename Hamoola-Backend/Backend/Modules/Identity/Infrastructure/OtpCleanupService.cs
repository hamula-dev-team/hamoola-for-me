using Hamoola.Identity.Application;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Identity.Infrastructure;

public sealed class OtpCleanupService(
    IOtpStore otpStore,
    IVerificationProofStore proofStore,
    TimeProvider timeProvider) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await CleanupExpiredChallengesAsync(stoppingToken);
            await CleanupExpiredProofsAsync(stoppingToken);
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
        }
    }

    public async Task CleanupExpiredChallengesAsync(CancellationToken cancellationToken)
    {
        await using var lease = await otpStore.AcquireLockAsync(cancellationToken);
        await otpStore.RemoveExpiredAsync(timeProvider.GetUtcNow(), cancellationToken);
    }

    public async Task CleanupExpiredProofsAsync(CancellationToken cancellationToken)
    {
        await using var lease = await proofStore.AcquireLockAsync(cancellationToken);
        await proofStore.RemoveExpiredAsync(timeProvider.GetUtcNow(), cancellationToken);
    }
}
