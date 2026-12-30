using Hamoola.BuildingBlocks.Results;

namespace Hamoola.BuildingBlocks.Marketplace;

/// <summary>
/// Immutable funded-award execution context returned from <c>Marketplace</c> to <c>Execution</c>.
/// </summary>
public sealed record AwardExecutionContextDto(
    Guid AwardId,
    Guid LoadId,
    Guid PublishingCycleId,
    string PublicLoadNumber,
    Guid OwnerAccountId,
    Guid WinningProviderAccountId,
    string WinningProviderType,
    Guid? WinningVehicleId,
    string AwardStatus,
    Guid EscrowOperationId,
    decimal AgreedFreightAmount,
    decimal OwnerFeeAmount,
    decimal TotalOwnerEscrowAmount,
    decimal ProviderCommissionAmount,
    decimal EstimatedNetPayoutAmount,
    string CurrencyCode,
    DateTimeOffset? PickupWindowStartUtc,
    DateTimeOffset? DeliveryDeadlineUtc,
    DateTimeOffset AwardedAtUtc,
    bool HasOpenDispute,
    bool HasActiveReversal,
    string LoadSource = "ShipperLoad",
    string? OriginDisplayAr = null,
    string? OriginDisplayEn = null,
    string? DestinationDisplayAr = null,
    string? DestinationDisplayEn = null,
    string? CargoCategoryAr = null,
    string? CargoCategoryEn = null,
    decimal? EstimatedTotalWeightKg = null,
    string? TruckSpecAr = null,
    string? TruckSpecEn = null);

/// <summary>
/// Cross-module contract allowing <c>Hamoola.Modules.Execution</c> to inspect funded awards,
/// guard delivery payout against open disputes/reversals, and close awards upon settlement.
/// </summary>
public interface IMarketplaceExecutionGateway
{
    Task<AwardExecutionContextDto?> GetAwardContextByLoadAsync(
        Guid loadId,
        CancellationToken ct = default);

    Task<AwardExecutionContextDto?> GetAwardContextByAwardIdAsync(
        Guid awardId,
        CancellationToken ct = default);

    Task<IReadOnlyList<AwardExecutionContextDto>> ListActiveFundedAwardsForProviderAsync(
        Guid providerAccountId,
        CancellationToken ct = default);

    Task<Result> MarkAwardCompletedAsync(
        Guid awardId,
        DateTimeOffset completedAtUtc,
        CancellationToken ct = default);
}
