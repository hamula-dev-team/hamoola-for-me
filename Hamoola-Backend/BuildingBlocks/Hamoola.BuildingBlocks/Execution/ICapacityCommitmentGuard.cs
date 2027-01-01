using Hamoola.BuildingBlocks.Results;

namespace Hamoola.BuildingBlocks.Execution;

/// <summary>
/// Request payload to atomically verify C-Lite capacity and commit a reservation
/// when a load award is funded (DEC-PROD-008).
/// </summary>
public sealed record CapacityCommitOnAwardRequest(
    Guid AwardId,
    Guid LoadId,
    Guid EscrowOperationId,
    Guid OwnerAccountId,
    Guid ProviderAccountId,
    string ProviderType,
    string PublicLoadNumber,
    Guid? VehicleId,
    DateTimeOffset? PickupWindowStartUtc,
    DateTimeOffset? DeliveryDeadlineUtc,
    DateTimeOffset AwardedAtUtc,
    bool IsShipperFacingAction);

/// <summary>
/// Narrow BuildingBlocks contract allowing <c>Marketplace</c> to coordinate
/// C-Lite operational capacity checks, commitments, and reversal releases
/// owned by <c>Hamoola.Modules.Execution</c> without cross-module coupling.
/// </summary>
public interface ICapacityCommitmentGuard
{
    /// <summary>
    /// Pre-checks whether the provider (or specified vehicle for multi-vehicle independent drivers)
    /// can accept an award in the requested time window without locking funds first.
    /// </summary>
    Task<Result> CheckAvailabilityForAwardAsync(
        Guid providerAccountId,
        string providerType,
        Guid? vehicleId,
        DateTimeOffset windowStartUtc,
        DateTimeOffset? windowEndUtc,
        bool isShipperFacingAction,
        Guid? excludeAwardId = null,
        CancellationToken ct = default);

    /// <summary>
    /// Under a transactional advisory lock, verifies capacity availability and persists/reuses
    /// the assignment and C-Lite capacity commitment for a funded award.
    /// </summary>
    Task<Result> CommitForFundedAwardAsync(
        CapacityCommitOnAwardRequest request,
        CancellationToken ct = default);

    /// <summary>
    /// Idempotently releases an active capacity commitment and cancels the assignment when an
    /// award is reversed or terminated by admin.
    /// </summary>
    Task ReleaseForAwardAsync(
        Guid awardId,
        string releaseStatus,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken ct = default);
}

/// <summary>
/// Safe default no-op implementation used when the Execution module is absent (e.g. isolated unit tests).
/// </summary>
public sealed class NullCapacityCommitmentGuard : ICapacityCommitmentGuard
{
    public Task<Result> CheckAvailabilityForAwardAsync(
        Guid providerAccountId,
        string providerType,
        Guid? vehicleId,
        DateTimeOffset windowStartUtc,
        DateTimeOffset? windowEndUtc,
        bool isShipperFacingAction,
        Guid? excludeAwardId = null,
        CancellationToken ct = default) => Task.FromResult(Result.Success());

    public Task<Result> CommitForFundedAwardAsync(
        CapacityCommitOnAwardRequest request,
        CancellationToken ct = default) => Task.FromResult(Result.Success());

    public Task ReleaseForAwardAsync(
        Guid awardId,
        string releaseStatus,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken ct = default) => Task.CompletedTask;
}
