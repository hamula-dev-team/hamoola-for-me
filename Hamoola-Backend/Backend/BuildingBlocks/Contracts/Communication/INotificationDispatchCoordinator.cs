namespace Hamoola.BuildingBlocks.Contracts.Communication;

public sealed record DispatchInAppNotificationRequest(
    Guid RecipientUserId,
    string EventType,
    string Title,
    string Message,
    string IdempotencyKey,
    Guid? ReferenceId = null,
    string? ReferenceType = null);

public sealed record DispatchInAppNotificationResult(
    bool Succeeded,
    Guid NotificationId,
    bool WasDeduplicated);

/// <summary>
/// Cross-module contract for dispatching in-app notifications without duplicating user profile data.
/// </summary>
public interface INotificationDispatchCoordinator
{
    Task<DispatchInAppNotificationResult> DispatchAsync(
        DispatchInAppNotificationRequest request,
        CancellationToken cancellationToken = default);
}
