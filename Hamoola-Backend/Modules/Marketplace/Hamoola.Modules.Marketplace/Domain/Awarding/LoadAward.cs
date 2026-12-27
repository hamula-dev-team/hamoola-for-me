using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Marketplace.Domain.Awarding;

/// <summary>
/// Instant-funded load award aggregate mapped to <c>marketplace.load_awards</c>.
/// Links either a winning <c>BidAcceptance</c> or an <c>InstantBook</c> to a confirmed <c>EscrowOperationId</c>.
/// </summary>
public sealed class LoadAward
{
    private LoadAward() { }

    public Guid AwardId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid PublishingCycleId { get; private set; }
    public string AwardSource { get; private set; } = null!;
    public Guid? WinningBidId { get; private set; }

    public Guid OwnerAccountId { get; private set; }
    public Guid AwardedByActorUserId { get; private set; }
    public Guid WinningProviderAccountId { get; private set; }
    public string WinningProviderType { get; private set; } = null!;
    public Guid? WinningVehicleId { get; private set; }

    public string AwardStatus { get; private set; } = "ActiveEscrowFunded";
    public decimal AgreedFreightAmount { get; private set; }
    public string LoadCurrency { get; private set; } = null!;
    public int SettingsVersionSnapshot { get; private set; } = 1;
    public decimal OwnerCommissionRateSnapshot { get; private set; }
    public decimal OwnerFeeAmount { get; private set; }
    public decimal TotalOwnerEscrowAmount { get; private set; }
    public decimal ProviderCommissionRateSnapshot { get; private set; }
    public decimal EstimatedProviderCommissionAmount { get; private set; }
    public decimal EstimatedNetPayoutAmount { get; private set; }

    public Guid EscrowOperationId { get; private set; }
    public DateTimeOffset EscrowFundedAtUtc { get; private set; }

    public string OperationalCommitmentSnapshotJson { get; private set; } = "{}";
    public DateTimeOffset AwardedAtUtc { get; private set; }
    public DateTimeOffset? ExpiredOrCancelledAtUtc { get; private set; }
    public Guid? CancelledByAdminUserId { get; private set; }
    public string? CancellationReason { get; private set; }
    public Guid? ReversalRequestId { get; private set; }
    public DateTimeOffset? CompletedAtUtc { get; private set; }
    public string? IdempotencyKey { get; private set; }
    public bool DisclosureAcknowledged { get; private set; }
    public DateTimeOffset? DisclosureAcknowledgedAtUtc { get; private set; }
    public string? DisclosureSnapshotHash { get; private set; }
    public int AwardVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<LoadAward> CreateActiveFunded(
        Guid awardId,
        Guid loadId,
        Guid publishingCycleId,
        string awardSource,
        Guid? winningBidId,
        Guid ownerAccountId,
        Guid awardedByActorUserId,
        Guid winningProviderAccountId,
        string winningProviderType,
        Guid? winningVehicleId,
        decimal agreedFreightAmount,
        string loadCurrency,
        int settingsVersionSnapshot,
        decimal ownerCommissionRateSnapshot,
        decimal providerCommissionRateSnapshot,
        Guid escrowOperationId,
        DateTimeOffset escrowFundedAtUtc,
        string operationalCommitmentSnapshotJson,
        string? idempotencyKey,
        DateTimeOffset nowUtc,
        bool disclosureAcknowledged = false,
        string? disclosureSnapshotHash = null)
    {
        var source = awardSource.Trim();
        if (source is not ("BidAcceptance" or "InstantBook"))
        {
            return Result<LoadAward>.Failure(new DomainError("Marketplace.Awards.InvalidSource", ErrorKind.Validation));
        }

        if ((source == "BidAcceptance" && !winningBidId.HasValue) || (source == "InstantBook" && winningBidId.HasValue))
        {
            return Result<LoadAward>.Failure(new DomainError("Marketplace.Awards.BidSourceMismatch", ErrorKind.Validation));
        }

        var providerType = winningProviderType.Trim();
        if (providerType is not ("IndependentDriver" or "TransportPartner"))
        {
            return Result<LoadAward>.Failure(new DomainError("Marketplace.Awards.InvalidProviderType", ErrorKind.Validation));
        }

        if ((providerType == "IndependentDriver" && !winningVehicleId.HasValue)
            || (providerType == "TransportPartner" && winningVehicleId.HasValue))
        {
            return Result<LoadAward>.Failure(new DomainError("Marketplace.Awards.VehicleRuleViolation", ErrorKind.Unprocessable));
        }

        var freight = decimal.Round(agreedFreightAmount, 2, MidpointRounding.AwayFromZero);
        if (freight <= 0m)
        {
            return Result<LoadAward>.Failure(new DomainError("Marketplace.Awards.InvalidFreightAmount", ErrorKind.Validation));
        }

        var ownerRate = decimal.Round(ownerCommissionRateSnapshot, 4, MidpointRounding.AwayFromZero);
        var providerRate = decimal.Round(providerCommissionRateSnapshot, 4, MidpointRounding.AwayFromZero);
        var ownerFee = decimal.Round(freight * ownerRate, 2, MidpointRounding.AwayFromZero);
        var providerCommission = decimal.Round(freight * providerRate, 2, MidpointRounding.AwayFromZero);
        var netPayout = freight - providerCommission;
        if (netPayout <= 0m)
        {
            return Result<LoadAward>.Failure(new DomainError("Marketplace.Awards.NetPayoutMustBePositive", ErrorKind.Unprocessable));
        }

        return Result<LoadAward>.Success(new LoadAward
        {
            AwardId = awardId == Guid.Empty ? Guid.CreateVersion7() : awardId,
            LoadId = loadId,
            PublishingCycleId = publishingCycleId,
            AwardSource = source,
            WinningBidId = winningBidId,
            OwnerAccountId = ownerAccountId,
            AwardedByActorUserId = awardedByActorUserId,
            WinningProviderAccountId = winningProviderAccountId,
            WinningProviderType = providerType,
            WinningVehicleId = winningVehicleId,
            AwardStatus = "ActiveEscrowFunded",
            AgreedFreightAmount = freight,
            LoadCurrency = loadCurrency.Trim().ToUpperInvariant(),
            SettingsVersionSnapshot = Math.Max(1, settingsVersionSnapshot),
            OwnerCommissionRateSnapshot = ownerRate,
            OwnerFeeAmount = ownerFee,
            TotalOwnerEscrowAmount = freight + ownerFee,
            ProviderCommissionRateSnapshot = providerRate,
            EstimatedProviderCommissionAmount = providerCommission,
            EstimatedNetPayoutAmount = netPayout,
            EscrowOperationId = escrowOperationId,
            EscrowFundedAtUtc = escrowFundedAtUtc,
            OperationalCommitmentSnapshotJson = string.IsNullOrWhiteSpace(operationalCommitmentSnapshotJson) ? "{}" : operationalCommitmentSnapshotJson,
            AwardedAtUtc = nowUtc,
            IdempotencyKey = string.IsNullOrWhiteSpace(idempotencyKey) ? null : idempotencyKey.Trim(),
            DisclosureAcknowledged = disclosureAcknowledged,
            DisclosureAcknowledgedAtUtc = disclosureAcknowledged ? nowUtc : null,
            DisclosureSnapshotHash = disclosureAcknowledged && !string.IsNullOrWhiteSpace(disclosureSnapshotHash)
                ? disclosureSnapshotHash.Trim()
                : null,
            AwardVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public Result CancelBySuperAdminReversal(
        Guid superAdminUserId,
        Guid reversalRequestId,
        string reason,
        DateTimeOffset nowUtc)
    {
        if (AwardStatus != "ActiveEscrowFunded")
        {
            return Result.Failure(new DomainError("Marketplace.Awards.NotActive", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reason))
        {
            return Result.Failure(new DomainError("Marketplace.Awards.CancellationReasonRequired", ErrorKind.Validation));
        }

        AwardStatus = "CancelledByReversal";
        ExpiredOrCancelledAtUtc = nowUtc;
        CancelledByAdminUserId = superAdminUserId;
        CancellationReason = reason.Trim();
        ReversalRequestId = reversalRequestId;
        AwardVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result MarkCompleted(DateTimeOffset nowUtc)
    {
        if (AwardStatus != "ActiveEscrowFunded")
        {
            return Result.Failure(new DomainError("Marketplace.Awards.NotActive", ErrorKind.Conflict));
        }

        AwardStatus = "Completed";
        CompletedAtUtc = nowUtc;
        AwardVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }
}
