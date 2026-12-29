using Hamoola.BuildingBlocks.Contracts;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Verification.Infrastructure.Services;

/// <summary>
/// Safe default <see cref="IVerificationUserNotifier"/> implementation logging decision/expiry notifications
/// until the Identity <c>notifications</c> / Outbox contract is finalized.
/// </summary>
internal sealed class LoggingVerificationUserNotifier(ILogger<LoggingVerificationUserNotifier> logger)
    : IVerificationUserNotifier
{
    public Task NotifyAsync(VerificationUserNotificationPayload payload, CancellationToken cancellationToken)
    {
        logger.LogInformation(
            "Verification user notification prepared: Event={EventType}, UserId={UserId}, PortalAccountId={PortalAccountId}, RequestId={RequestId}, Section={SectionCode}, RejectionCode={RejectionCode}, RejectType={RejectType}",
            payload.EventType,
            payload.UserId,
            payload.PortalAccountId,
            payload.RequestId,
            payload.SectionCode,
            payload.RejectionCode,
            payload.RejectType);

        return Task.CompletedTask;
    }
}
