using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.Extensions.Hosting;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class RegistrationCleanupService(
    IRegistrationStore registrationStore,
    IRegistrationSessionService registrationSessionService,
    TimeProvider timeProvider) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await CleanupExpiredRegistrationsAsync(stoppingToken);
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
        }
    }

    public async Task CleanupExpiredRegistrationsAsync(CancellationToken cancellationToken)
    {
        var now = timeProvider.GetUtcNow();
        foreach (var operation in registrationStore.GetAllOperations())
        {
            if (operation.Process.Status == RegistrationProcessStatus.PendingVerification &&
                operation.IdempotencyExpiresAtUtc <= now)
            {
                await registrationSessionService.ExpireRegistrationAsync(
                    operation.Process.RegistrationBindingId,
                    cancellationToken);
            }
        }

        await using var lease = await registrationStore.AcquireLockAsync(cancellationToken);
        registrationStore.CleanupExpired(now);
    }
}
