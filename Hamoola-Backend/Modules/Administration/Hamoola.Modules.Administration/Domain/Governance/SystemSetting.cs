namespace Hamoola.Modules.Administration.Domain.Governance;

/// <summary>Versioned governance snapshot in <c>administration.system_settings</c>.</summary>
public sealed class SystemSetting
{
    private SystemSetting() { }

    public Guid SettingsId { get; private set; }
    public int SettingsVersion { get; private set; }
    public bool IsCurrent { get; private set; }
    public DateTimeOffset EffectiveFromUtc { get; private set; }

    public int MinPickupLeadMinutes { get; private set; }
    public int DefaultIndividualPickupWindowMinutes { get; private set; }
    public int MaxPickupAdvanceDays { get; private set; }
    public int PrePickupCutoffMinutes { get; private set; }
    public int NoShowGraceMinutes { get; private set; }
    public int MaxActiveDraftsPerOwner { get; private set; }
    public int MaxActivePublishedLoadsPerOwner { get; private set; }

    public int MaxStopsPerLoad { get; private set; }
    public bool AllowMultistopForIndividual { get; private set; }
    public int MaxItemsPerLoad { get; private set; }
    public int MaxCargoPhotosPerLoad { get; private set; }
    public int MaxSupportingDocsPerLoad { get; private set; }
    public int MaxCargoPhotoSizeMb { get; private set; }
    public int MaxSupportingDocSizeMb { get; private set; }

    public int MinNetworkPhaseMinutes { get; private set; }
    public int MaxNetworkPhaseMinutes { get; private set; }
    public int DefaultNetworkPhaseMinutes { get; private set; }
    public int MinBiddingWindowMinutes { get; private set; }
    public int MaxBiddingWindowMinutes { get; private set; }
    public int MaxPublishingCyclesPerLoad { get; private set; }
    public int DefaultDriverSearchRadiusKm { get; private set; }
    public int MaxDriverSearchRadiusKm { get; private set; }
    public int BiddingAntiSnipingThresholdMinutes { get; private set; }
    public int BiddingAntiSnipingExtendMinutes { get; private set; }
    public int BiddingAntiSnipingMaxExtensions { get; private set; }
    public bool RequirePreHoldOnInstantBookPublish { get; private set; }
    public bool AllowOpenBiddingWithZeroBalance { get; private set; }

    public int MaxBidRevisionsPerBid { get; private set; }
    public int BidWithdrawCutoffMinutes { get; private set; }
    public int MaxPendingBidsPerIndependentDriver { get; private set; }
    public int MaxPendingBidsPerTransportPartner { get; private set; }
    public int MaxBulkLoadsPerBatch { get; private set; } = 30;
    public int ReversalResponseWindowMinutes { get; private set; }
    public int FreeReversalHoursBeforePickup { get; private set; }
    public decimal LateReversalCompensationRate { get; private set; }
    public int TopupReceiptReviewSlaMinutes { get; private set; }
    public int PayoutReviewSlaMinutes { get; private set; }
    public int SettlementAutoConfirmHours { get; private set; }
    public int DisputeClaimWindowHours { get; private set; }
    public int SagaMaxAutoRetries { get; private set; }

    public string ChangeReason { get; private set; } = string.Empty;
    public Guid CreatedByActorUserId { get; private set; }
    public string CreatedByRole { get; private set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public void MarkSuperseded()
    {
        IsCurrent = false;
    }

    public static SystemSetting CreateNewVersion(
        int settingsVersion,
        int minPickupLeadMinutes,
        int defaultIndividualPickupWindowMinutes,
        int maxPickupAdvanceDays,
        int prePickupCutoffMinutes,
        int noShowGraceMinutes,
        int maxActiveDraftsPerOwner,
        int maxActivePublishedLoadsPerOwner,
        int maxStopsPerLoad,
        bool allowMultistopForIndividual,
        int maxItemsPerLoad,
        int maxCargoPhotosPerLoad,
        int maxSupportingDocsPerLoad,
        int maxCargoPhotoSizeMb,
        int maxSupportingDocSizeMb,
        int minNetworkPhaseMinutes,
        int maxNetworkPhaseMinutes,
        int defaultNetworkPhaseMinutes,
        int minBiddingWindowMinutes,
        int maxBiddingWindowMinutes,
        int maxPublishingCyclesPerLoad,
        int defaultDriverSearchRadiusKm,
        int maxDriverSearchRadiusKm,
        int biddingAntiSnipingThresholdMinutes,
        int biddingAntiSnipingExtendMinutes,
        int biddingAntiSnipingMaxExtensions,
        bool requirePreHoldOnInstantBookPublish,
        bool allowOpenBiddingWithZeroBalance,
        int maxBidRevisionsPerBid,
        int bidWithdrawCutoffMinutes,
        int maxPendingBidsPerIndependentDriver,
        int reversalResponseWindowMinutes,
        int freeReversalHoursBeforePickup,
        decimal lateReversalCompensationRate,
        int topupReceiptReviewSlaMinutes,
        int payoutReviewSlaMinutes,
        int settlementAutoConfirmHours,
        int disputeClaimWindowHours,
        int sagaMaxAutoRetries,
        string changeReason,
        Guid actorUserId,
        string actorRole,
        DateTimeOffset nowUtc,
        int maxPendingBidsPerTransportPartner = 50,
        int maxBulkLoadsPerBatch = 30)
    {
        return new SystemSetting
        {
            SettingsId = Guid.CreateVersion7(),
            SettingsVersion = settingsVersion,
            IsCurrent = true,
            EffectiveFromUtc = nowUtc,
            MinPickupLeadMinutes = minPickupLeadMinutes,
            DefaultIndividualPickupWindowMinutes = defaultIndividualPickupWindowMinutes,
            MaxPickupAdvanceDays = maxPickupAdvanceDays,
            PrePickupCutoffMinutes = prePickupCutoffMinutes,
            NoShowGraceMinutes = noShowGraceMinutes,
            MaxActiveDraftsPerOwner = maxActiveDraftsPerOwner,
            MaxActivePublishedLoadsPerOwner = maxActivePublishedLoadsPerOwner,
            MaxStopsPerLoad = maxStopsPerLoad,
            AllowMultistopForIndividual = allowMultistopForIndividual,
            MaxItemsPerLoad = maxItemsPerLoad,
            MaxCargoPhotosPerLoad = maxCargoPhotosPerLoad,
            MaxSupportingDocsPerLoad = maxSupportingDocsPerLoad,
            MaxCargoPhotoSizeMb = maxCargoPhotoSizeMb,
            MaxSupportingDocSizeMb = maxSupportingDocSizeMb,
            MinNetworkPhaseMinutes = minNetworkPhaseMinutes,
            MaxNetworkPhaseMinutes = maxNetworkPhaseMinutes,
            DefaultNetworkPhaseMinutes = defaultNetworkPhaseMinutes,
            MinBiddingWindowMinutes = minBiddingWindowMinutes,
            MaxBiddingWindowMinutes = maxBiddingWindowMinutes,
            MaxPublishingCyclesPerLoad = maxPublishingCyclesPerLoad,
            DefaultDriverSearchRadiusKm = defaultDriverSearchRadiusKm,
            MaxDriverSearchRadiusKm = maxDriverSearchRadiusKm,
            BiddingAntiSnipingThresholdMinutes = biddingAntiSnipingThresholdMinutes,
            BiddingAntiSnipingExtendMinutes = biddingAntiSnipingExtendMinutes,
            BiddingAntiSnipingMaxExtensions = biddingAntiSnipingMaxExtensions,
            RequirePreHoldOnInstantBookPublish = requirePreHoldOnInstantBookPublish,
            AllowOpenBiddingWithZeroBalance = allowOpenBiddingWithZeroBalance,
            MaxBidRevisionsPerBid = maxBidRevisionsPerBid,
            BidWithdrawCutoffMinutes = bidWithdrawCutoffMinutes,
            MaxPendingBidsPerIndependentDriver = maxPendingBidsPerIndependentDriver,
            MaxPendingBidsPerTransportPartner = maxPendingBidsPerTransportPartner,
            MaxBulkLoadsPerBatch = maxBulkLoadsPerBatch,
            ReversalResponseWindowMinutes = reversalResponseWindowMinutes,
            FreeReversalHoursBeforePickup = freeReversalHoursBeforePickup,
            LateReversalCompensationRate = decimal.Round(lateReversalCompensationRate, 4, MidpointRounding.AwayFromZero),
            TopupReceiptReviewSlaMinutes = topupReceiptReviewSlaMinutes,
            PayoutReviewSlaMinutes = payoutReviewSlaMinutes,
            SettlementAutoConfirmHours = settlementAutoConfirmHours,
            DisputeClaimWindowHours = disputeClaimWindowHours,
            SagaMaxAutoRetries = sagaMaxAutoRetries,
            ChangeReason = changeReason.Trim(),
            CreatedByActorUserId = actorUserId,
            CreatedByRole = actorRole.Trim(),
            CreatedAtUtc = nowUtc,
        };
    }
}
