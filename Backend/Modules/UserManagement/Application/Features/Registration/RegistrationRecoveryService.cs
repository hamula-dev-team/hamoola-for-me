namespace Hamoola.UserManagement.Application;

public sealed class RegistrationRecoveryService(StartRegistrationService startRegistrationService)
{
    public Task<RegistrationOperationResult<StartRegistrationResponse>> RecoverRegistrationAsync(
        RecoverRegistrationRequest request,
        string clientIpAddress,
        CancellationToken cancellationToken) =>
        startRegistrationService.StartRegistrationAsync(
            request.Registration,
            clientIpAddress,
            cancellationToken);
}
