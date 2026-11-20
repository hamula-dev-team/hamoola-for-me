using Hamoola.UserManagement.Application;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class RegistrationProfileRetryService(
    IServiceScopeFactory scopeFactory,
    ILogger<RegistrationProfileRetryService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var completeRegistrationService = scope.ServiceProvider
                    .GetRequiredService<CompleteRegistrationService>();
                await completeRegistrationService.RetryDueProfilesAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Registration profile retry pass failed.");
            }

            await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
        }
    }
}
