using Hamoola.UserManagement.Application.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Workers;

public sealed class DocumentUploadRecoveryWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<DocumentUploadRecoveryWorker> logger) : BackgroundService
{
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(10);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("DocumentUploadRecoveryWorker started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var recoveryService = scope.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
                await recoveryService.ProcessPendingOperationsAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unhandled error inside DocumentUploadRecoveryWorker cycle.");
            }

            try
            {
                await Task.Delay(PollInterval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }

        logger.LogInformation("DocumentUploadRecoveryWorker stopped.");
    }
}

