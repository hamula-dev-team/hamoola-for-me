using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Governance;

/// <summary>Public read-only sync of active publishing policies and operational limits for ShipperWeb and PartnerWeb.</summary>
internal sealed class PublicGovernanceSyncService(IAdministrationDbContext db)
{
    private static readonly string[] GovernanceKeys =
    [
        "PUBLISHING_AUDIENCE_POLICIES",
        "PUBLISHING_DISTRIBUTION_POLICIES",
        "PRICING_MODE_POLICIES",
        "ACTOR_OPERATION_POLICIES",
        "SYSTEM_SETTINGS",
    ];

    public async Task<Result<PublicGovernanceSyncDto>> GetSyncAsync(CancellationToken ct = default)
    {
        var versions = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => GovernanceKeys.Contains(v.CatalogKey))
            .ToDictionaryAsync(v => v.CatalogKey, v => v.CurrentVersion, ct);

        var audiences = (await db.PublishingAudiencePolicies
                .AsNoTracking()
                .Where(x => x.IsActive)
                .OrderBy(x => x.SortOrder)
                .ToListAsync(ct))
            .Select(GovernancePoliciesService.MapMatrix)
            .ToList();

        var distributions = (await db.PublishingDistributionPolicies
                .AsNoTracking()
                .Where(x => x.IsActive)
                .OrderBy(x => x.SortOrder)
                .ToListAsync(ct))
            .Select(GovernancePoliciesService.MapMatrix)
            .ToList();

        var pricings = (await db.PricingModePolicies
                .AsNoTracking()
                .Where(x => x.IsActive)
                .OrderBy(x => x.SortOrder)
                .ToListAsync(ct))
            .Select(GovernancePoliciesService.MapMatrix)
            .ToList();

        var current = await db.SystemSettings
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.IsCurrent, ct);

        var limits = current is not null
            ? new PublicGovernanceLimitsDto(
                current.MinPickupLeadMinutes,
                current.DefaultIndividualPickupWindowMinutes,
                current.MaxPickupAdvanceDays,
                current.PrePickupCutoffMinutes,
                current.MaxActiveDraftsPerOwner,
                current.MaxActivePublishedLoadsPerOwner,
                current.MaxStopsPerLoad,
                current.AllowMultistopForIndividual,
                current.MaxItemsPerLoad,
                current.MaxCargoPhotosPerLoad,
                current.MaxSupportingDocsPerLoad,
                current.MaxCargoPhotoSizeMb,
                current.MaxSupportingDocSizeMb,
                current.MinNetworkPhaseMinutes,
                current.MaxNetworkPhaseMinutes,
                current.DefaultNetworkPhaseMinutes,
                current.MinBiddingWindowMinutes,
                current.MaxBiddingWindowMinutes,
                current.MaxPublishingCyclesPerLoad,
                current.DefaultDriverSearchRadiusKm,
                current.MaxDriverSearchRadiusKm,
                current.RequirePreHoldOnInstantBookPublish,
                current.AllowOpenBiddingWithZeroBalance,
                current.MaxBulkLoadsPerBatch)
            : new PublicGovernanceLimitsDto(30, 120, 30, 60, 20, 15, 10, false, 30, 6, 5, 10, 25, 15, 1440, 60, 30, 10080, 10, 50, 300, false, true, 30);

        var actorRates = await db.ActorOperationPolicies
            .AsNoTracking()
            .Where(x => x.IsActive)
            .OrderBy(x => x.ActorRoleCode)
            .Select(x => new PublicCommissionRateDto(
                x.ActorRoleCode,
                x.OwnerCommissionRate,
                x.ProviderCommissionRate))
            .ToListAsync(ct);

        return Result<PublicGovernanceSyncDto>.Success(new PublicGovernanceSyncDto(
            current?.SettingsVersion ?? 1,
            versions,
            audiences,
            distributions,
            pricings,
            limits,
            actorRates));
    }
}
