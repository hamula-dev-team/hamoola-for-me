using Hamoola.BuildingBlocks.Governance;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain.Governance;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Governance;

/// <summary>Implements <see cref="IGovernancePolicyReader"/> for cross-module policy &amp; settings enforcement.</summary>
internal sealed class GovernancePolicyReader(IAdministrationDbContext db) : IGovernancePolicyReader
{
    public async Task<GovernancePublishingContextDto> GetPublishingContextAsync(CancellationToken ct = default)
    {
        var currentSettings = await db.SystemSettings
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.IsCurrent, ct);

        var settingsDto = currentSettings is not null
            ? new GovernanceSystemSettingsDto(
                currentSettings.SettingsVersion,
                currentSettings.MinPickupLeadMinutes,
                currentSettings.DefaultIndividualPickupWindowMinutes,
                currentSettings.MaxPickupAdvanceDays,
                currentSettings.PrePickupCutoffMinutes,
                currentSettings.MaxActiveDraftsPerOwner,
                currentSettings.MaxActivePublishedLoadsPerOwner,
                currentSettings.MaxStopsPerLoad,
                currentSettings.AllowMultistopForIndividual,
                currentSettings.MaxItemsPerLoad,
                currentSettings.MaxCargoPhotosPerLoad,
                currentSettings.MaxSupportingDocsPerLoad,
                currentSettings.MaxCargoPhotoSizeMb,
                currentSettings.MaxSupportingDocSizeMb,
                currentSettings.MinNetworkPhaseMinutes,
                currentSettings.MaxNetworkPhaseMinutes,
                currentSettings.DefaultNetworkPhaseMinutes,
                currentSettings.MinBiddingWindowMinutes,
                currentSettings.MaxBiddingWindowMinutes,
                currentSettings.MaxPublishingCyclesPerLoad,
                currentSettings.RequirePreHoldOnInstantBookPublish,
                currentSettings.AllowOpenBiddingWithZeroBalance,
                currentSettings.MaxBidRevisionsPerBid,
                currentSettings.BidWithdrawCutoffMinutes,
                currentSettings.MaxPendingBidsPerIndependentDriver,
                currentSettings.BiddingAntiSnipingThresholdMinutes,
                currentSettings.BiddingAntiSnipingExtendMinutes,
                currentSettings.BiddingAntiSnipingMaxExtensions,
                currentSettings.MaxPendingBidsPerTransportPartner,
                currentSettings.MaxBulkLoadsPerBatch,
                currentSettings.NoShowGraceMinutes,
                currentSettings.SettlementAutoConfirmHours,
                currentSettings.DisputeClaimWindowHours)
            : new GovernanceSystemSettingsDto(
                SettingsVersion: 1,
                MinPickupLeadMinutes: 30,
                DefaultIndividualPickupWindowMinutes: 120,
                MaxPickupAdvanceDays: 30,
                PrePickupCutoffMinutes: 60,
                MaxActiveDraftsPerOwner: 20,
                MaxActivePublishedLoadsPerOwner: 15,
                MaxStopsPerLoad: 10,
                AllowMultistopForIndividual: false,
                MaxItemsPerLoad: 30,
                MaxCargoPhotosPerLoad: 6,
                MaxSupportingDocsPerLoad: 5,
                MaxCargoPhotoSizeMb: 10,
                MaxSupportingDocSizeMb: 25,
                MinNetworkPhaseMinutes: 15,
                MaxNetworkPhaseMinutes: 1440,
                DefaultNetworkPhaseMinutes: 60,
                MinBiddingWindowMinutes: 30,
                MaxBiddingWindowMinutes: 10080,
                MaxPublishingCyclesPerLoad: 10,
                RequirePreHoldOnInstantBookPublish: false,
                AllowOpenBiddingWithZeroBalance: true,
                MaxBidRevisionsPerBid: 5,
                BidWithdrawCutoffMinutes: 0,
                MaxPendingBidsPerIndependentDriver: 5,
                BiddingAntiSnipingThresholdMinutes: 0,
                BiddingAntiSnipingExtendMinutes: 0,
                BiddingAntiSnipingMaxExtensions: 0,
                MaxPendingBidsPerTransportPartner: 50,
                MaxBulkLoadsPerBatch: 30,
                NoShowGraceMinutes: 60,
                SettlementAutoConfirmHours: 24,
                DisputeClaimWindowHours: 72);

        var audiences = (await db.PublishingAudiencePolicies.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct))
            .Select(MapMatrix)
            .ToList();
        var distributions = (await db.PublishingDistributionPolicies.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct))
            .Select(MapMatrix)
            .ToList();
        var pricings = (await db.PricingModePolicies.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct))
            .Select(MapMatrix)
            .ToList();
        var actors = (await db.ActorOperationPolicies.AsNoTracking().OrderBy(x => x.ActorRoleCode).ToListAsync(ct))
            .Select(a => new GovernanceActorPolicyDto(
                a.ActorRoleCode,
                a.OwnerCommissionRate,
                a.ProviderCommissionRate,
                a.CanCreateAndPublishLoads,
                a.CanUsePrivateNetwork,
                a.CanPlaceBids,
                a.CanInstantBook,
                a.MaxPublishedLoadsOverride,
                a.MaxPendingBidsOverride,
                a.IsActive,
                a.CanRequestReversal,
                a.CanTopupWallet,
                a.CanWithdrawPayout,
                a.MaxPendingBidsMode))
            .ToList();

        return new GovernancePublishingContextDto(settingsDto, audiences, distributions, pricings, actors);
    }

    private static GovernanceMatrixPolicyDto MapMatrix(PublishingMatrixPolicyBase m) => new(
        m.Code,
        m.AllowedForIndividualShipper,
        m.IsDefaultForIndividualShipper,
        m.AllowedForCommercialShipper,
        m.IsDefaultForCommercialShipper,
        m.AllowedForOutboundPartner,
        m.IsDefaultForOutboundPartner,
        m.IsActive);
}
