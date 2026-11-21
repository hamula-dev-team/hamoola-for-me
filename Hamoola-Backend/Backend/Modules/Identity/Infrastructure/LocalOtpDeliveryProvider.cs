using Hamoola.Identity.Application;

namespace Hamoola.Identity.Infrastructure;

public sealed class LocalOtpDeliveryProvider : IOtpDeliveryProvider
{
    public ValueTask DeliverAsync(DeliveredOtp message, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        throw new InvalidOperationException("No SMS delivery provider is configured for this environment.");
    }
}
