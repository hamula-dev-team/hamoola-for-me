using System.Data;
using System.Text.Json;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Governance;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Governance;

/// <summary>
/// Manages versioned <c>administration.system_settings</c> snapshots and
/// immutable append-only <c>system_settings_audit_log</c> entries (SuperAdmin Only).
/// </summary>
internal sealed class SystemSettingsService(
    IAdministrationDbContext db,
    ICurrentActorContext actor,
    GovernanceAccessGuard guard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    private const string SystemSettingsCatalogKey = "SYSTEM_SETTINGS";
    private static readonly JsonSerializerOptions CamelJsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<Result<SystemSettingsSnapshotDto>> GetCurrentAsync(CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<SystemSettingsSnapshotDto>.Failure(err);

        var current = await db.SystemSettings
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.IsCurrent, ct);

        if (current is null)
        {
            return Result<SystemSettingsSnapshotDto>.Failure(
                new DomainError("Administration.Governance.SettingsNotInitialized", ErrorKind.NotFound));
        }

        return Result<SystemSettingsSnapshotDto>.Success(MapSnapshot(current));
    }

    public async Task<Result<IReadOnlyList<SystemSettingsAuditLogDto>>> ListAuditLogAsync(CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<IReadOnlyList<SystemSettingsAuditLogDto>>.Failure(err);

        var entries = await db.SystemSettingsAuditLogs
            .AsNoTracking()
            .OrderByDescending(x => x.SettingsVersion)
            .ThenByDescending(x => x.ChangedAtUtc)
            .Take(100)
            .ToListAsync(ct);

        return Result<IReadOnlyList<SystemSettingsAuditLogDto>>.Success(
            entries.Select(MapAuditEntry).ToList());
    }

    public async Task<Result<SystemSettingsSnapshotDto>> PublishNewVersionAsync(
        PublishSystemSettingsRequest req,
        CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<SystemSettingsSnapshotDto>.Failure(err);

        if (ValidateRequest(req) is { } validationErr)
        {
            return Result<SystemSettingsSnapshotDto>.Failure(validationErr);
        }

        return await db.ExecuteInTransactionAsync(IsolationLevel.Serializable, async token =>
        {
            var current = await db.SystemSettings.FirstOrDefaultAsync(x => x.IsCurrent, token);
            if (current is null)
            {
                return Result<SystemSettingsSnapshotDto>.Failure(
                    new DomainError("Administration.Governance.SettingsNotInitialized", ErrorKind.NotFound));
            }

            var prevMap = BuildValueMap(MapSnapshot(current));
            var nextMap = BuildValueMap(req);
            var changedFields = prevMap
                .Where(kv => !Equals(kv.Value, nextMap[kv.Key]))
                .Select(kv => kv.Key)
                .ToArray();

            if (changedFields.Length == 0)
            {
                return Result<SystemSettingsSnapshotDto>.Failure(
                    new DomainError("Administration.Governance.NoSettingsChanged", ErrorKind.Unprocessable));
            }

            var nowUtc = timeProvider.GetUtcNow();
            var nextVersion = current.SettingsVersion + 1;
            var actorId = actor.ActorUserId ?? Guid.Empty;
            var actorRole = actor.ActorRole ?? string.Empty;

            // Release partial unique index uq_system_settings_single_current before inserting the new active row.
            current.MarkSuperseded();
            await db.SaveChangesAsync(token);

            var nextEntity = SystemSetting.CreateNewVersion(
                settingsVersion: nextVersion,
                minPickupLeadMinutes: req.MinPickupLeadMinutes,
                defaultIndividualPickupWindowMinutes: req.DefaultIndividualPickupWindowMinutes,
                maxPickupAdvanceDays: req.MaxPickupAdvanceDays,
                prePickupCutoffMinutes: req.PrePickupCutoffMinutes,
                noShowGraceMinutes: req.NoShowGraceMinutes,
                maxActiveDraftsPerOwner: req.MaxActiveDraftsPerOwner,
                maxActivePublishedLoadsPerOwner: req.MaxActivePublishedLoadsPerOwner,
                maxStopsPerLoad: req.MaxStopsPerLoad,
                allowMultistopForIndividual: req.AllowMultistopForIndividual,
                maxItemsPerLoad: req.MaxItemsPerLoad,
                maxCargoPhotosPerLoad: req.MaxCargoPhotosPerLoad,
                maxSupportingDocsPerLoad: req.MaxSupportingDocsPerLoad,
                maxCargoPhotoSizeMb: req.MaxCargoPhotoSizeMb,
                maxSupportingDocSizeMb: req.MaxSupportingDocSizeMb,
                minNetworkPhaseMinutes: req.MinNetworkPhaseMinutes,
                maxNetworkPhaseMinutes: req.MaxNetworkPhaseMinutes,
                defaultNetworkPhaseMinutes: req.DefaultNetworkPhaseMinutes,
                minBiddingWindowMinutes: req.MinBiddingWindowMinutes,
                maxBiddingWindowMinutes: req.MaxBiddingWindowMinutes,
                maxPublishingCyclesPerLoad: req.MaxPublishingCyclesPerLoad,
                defaultDriverSearchRadiusKm: req.DefaultDriverSearchRadiusKm,
                maxDriverSearchRadiusKm: req.MaxDriverSearchRadiusKm,
                biddingAntiSnipingThresholdMinutes: req.BiddingAntiSnipingThresholdMinutes,
                biddingAntiSnipingExtendMinutes: req.BiddingAntiSnipingExtendMinutes,
                biddingAntiSnipingMaxExtensions: req.BiddingAntiSnipingMaxExtensions,
                requirePreHoldOnInstantBookPublish: req.RequirePreHoldOnInstantBookPublish,
                allowOpenBiddingWithZeroBalance: req.AllowOpenBiddingWithZeroBalance,
                maxBidRevisionsPerBid: req.MaxBidRevisionsPerBid,
                bidWithdrawCutoffMinutes: req.BidWithdrawCutoffMinutes,
                maxPendingBidsPerIndependentDriver: req.MaxPendingBidsPerIndependentDriver,
                reversalResponseWindowMinutes: req.ReversalResponseWindowMinutes,
                freeReversalHoursBeforePickup: req.FreeReversalHoursBeforePickup,
                lateReversalCompensationRate: req.LateReversalCompensationRate,
                topupReceiptReviewSlaMinutes: req.TopupReceiptReviewSlaMinutes,
                payoutReviewSlaMinutes: req.PayoutReviewSlaMinutes,
                settlementAutoConfirmHours: req.SettlementAutoConfirmHours,
                disputeClaimWindowHours: req.DisputeClaimWindowHours,
                sagaMaxAutoRetries: req.SagaMaxAutoRetries,
                changeReason: req.ChangeReason,
                actorUserId: actorId,
                actorRole: actorRole,
                nowUtc: nowUtc,
                maxPendingBidsPerTransportPartner: req.MaxPendingBidsPerTransportPartner,
                maxBulkLoadsPerBatch: req.MaxBulkLoadsPerBatch);

            db.SystemSettings.Add(nextEntity);

            var auditEntry = SystemSettingsAuditLog.Create(
                settingsVersion: nextVersion,
                previousSettingsVersion: current.SettingsVersion,
                changedFields: changedFields,
                previousSnapshotJson: JsonSerializer.Serialize(prevMap, CamelJsonOptions),
                newSnapshotJson: JsonSerializer.Serialize(nextMap, CamelJsonOptions),
                changeReason: req.ChangeReason,
                changedByActorUserId: actorId,
                changedByRole: actorRole,
                changedAtUtc: nowUtc);

            db.SystemSettingsAuditLogs.Add(auditEntry);
            await mutationSupport.BumpCatalogVersionOnlyAsync(SystemSettingsCatalogKey, nowUtc, token);
            await db.SaveChangesAsync(token);

            return Result<SystemSettingsSnapshotDto>.Success(MapSnapshot(nextEntity));
        }, ct);
    }

    private static DomainError? ValidateRequest(PublishSystemSettingsRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.ChangeReason) || req.ChangeReason.Trim().Length < 5)
        {
            return new DomainError("Administration.Governance.AuditReasonRequired", ErrorKind.Validation);
        }

        var invalidRange = req.MinPickupLeadMinutes < 0
            || req.DefaultIndividualPickupWindowMinutes < 15
            || req.MaxPickupAdvanceDays < 1
            || req.PrePickupCutoffMinutes < 0
            || req.NoShowGraceMinutes < 0
            || req.MaxActiveDraftsPerOwner < 1
            || req.MaxActivePublishedLoadsPerOwner < 1
            || req.MaxStopsPerLoad < 2
            || req.MaxItemsPerLoad < 1
            || req.MaxCargoPhotosPerLoad < 1
            || req.MaxSupportingDocsPerLoad < 0
            || req.MaxCargoPhotoSizeMb is < 1 or > 25
            || req.MaxSupportingDocSizeMb is < 1 or > 25
            || req.MinNetworkPhaseMinutes < 1
            || req.MaxNetworkPhaseMinutes < req.MinNetworkPhaseMinutes
            || req.DefaultNetworkPhaseMinutes < req.MinNetworkPhaseMinutes
            || req.DefaultNetworkPhaseMinutes > req.MaxNetworkPhaseMinutes
            || req.MinBiddingWindowMinutes < 5
            || req.MaxBiddingWindowMinutes < req.MinBiddingWindowMinutes
            || req.MaxPublishingCyclesPerLoad < 1
            || req.DefaultDriverSearchRadiusKm < 1
            || req.MaxDriverSearchRadiusKm < req.DefaultDriverSearchRadiusKm
            || req.BiddingAntiSnipingThresholdMinutes < 0
            || req.BiddingAntiSnipingExtendMinutes < 0
            || req.BiddingAntiSnipingMaxExtensions < 0
            || req.MaxBidRevisionsPerBid < 0
            || req.BidWithdrawCutoffMinutes < 0
            || req.MaxPendingBidsPerIndependentDriver < 1
            || req.MaxPendingBidsPerTransportPartner < 1
            || req.MaxBulkLoadsPerBatch is < 1 or > 200
            || req.ReversalResponseWindowMinutes < 5
            || req.FreeReversalHoursBeforePickup < 0
            || req.LateReversalCompensationRate is < 0m or > 1m
            || req.TopupReceiptReviewSlaMinutes < 5
            || req.PayoutReviewSlaMinutes < 5
            || req.SettlementAutoConfirmHours < 1
            || req.DisputeClaimWindowHours < 1
            || req.SagaMaxAutoRetries < 1;

        return invalidRange
            ? new DomainError("Administration.Governance.InvalidSettingsRange", ErrorKind.Validation)
            : null;
    }

    private static Dictionary<string, object> BuildValueMap(SystemSettingsSnapshotDto s) => new()
    {
        ["minPickupLeadMinutes"] = s.MinPickupLeadMinutes,
        ["defaultIndividualPickupWindowMinutes"] = s.DefaultIndividualPickupWindowMinutes,
        ["maxPickupAdvanceDays"] = s.MaxPickupAdvanceDays,
        ["prePickupCutoffMinutes"] = s.PrePickupCutoffMinutes,
        ["noShowGraceMinutes"] = s.NoShowGraceMinutes,
        ["maxActiveDraftsPerOwner"] = s.MaxActiveDraftsPerOwner,
        ["maxActivePublishedLoadsPerOwner"] = s.MaxActivePublishedLoadsPerOwner,
        ["maxStopsPerLoad"] = s.MaxStopsPerLoad,
        ["allowMultistopForIndividual"] = s.AllowMultistopForIndividual,
        ["maxItemsPerLoad"] = s.MaxItemsPerLoad,
        ["maxCargoPhotosPerLoad"] = s.MaxCargoPhotosPerLoad,
        ["maxSupportingDocsPerLoad"] = s.MaxSupportingDocsPerLoad,
        ["maxCargoPhotoSizeMb"] = s.MaxCargoPhotoSizeMb,
        ["maxSupportingDocSizeMb"] = s.MaxSupportingDocSizeMb,
        ["minNetworkPhaseMinutes"] = s.MinNetworkPhaseMinutes,
        ["maxNetworkPhaseMinutes"] = s.MaxNetworkPhaseMinutes,
        ["defaultNetworkPhaseMinutes"] = s.DefaultNetworkPhaseMinutes,
        ["minBiddingWindowMinutes"] = s.MinBiddingWindowMinutes,
        ["maxBiddingWindowMinutes"] = s.MaxBiddingWindowMinutes,
        ["maxPublishingCyclesPerLoad"] = s.MaxPublishingCyclesPerLoad,
        ["defaultDriverSearchRadiusKm"] = s.DefaultDriverSearchRadiusKm,
        ["maxDriverSearchRadiusKm"] = s.MaxDriverSearchRadiusKm,
        ["biddingAntiSnipingThresholdMinutes"] = s.BiddingAntiSnipingThresholdMinutes,
        ["biddingAntiSnipingExtendMinutes"] = s.BiddingAntiSnipingExtendMinutes,
        ["biddingAntiSnipingMaxExtensions"] = s.BiddingAntiSnipingMaxExtensions,
        ["requirePreHoldOnInstantBookPublish"] = s.RequirePreHoldOnInstantBookPublish,
        ["allowOpenBiddingWithZeroBalance"] = s.AllowOpenBiddingWithZeroBalance,
        ["maxBidRevisionsPerBid"] = s.MaxBidRevisionsPerBid,
        ["bidWithdrawCutoffMinutes"] = s.BidWithdrawCutoffMinutes,
        ["maxPendingBidsPerIndependentDriver"] = s.MaxPendingBidsPerIndependentDriver,
        ["maxPendingBidsPerTransportPartner"] = s.MaxPendingBidsPerTransportPartner,
        ["maxBulkLoadsPerBatch"] = s.MaxBulkLoadsPerBatch,
        ["reversalResponseWindowMinutes"] = s.ReversalResponseWindowMinutes,
        ["freeReversalHoursBeforePickup"] = s.FreeReversalHoursBeforePickup,
        ["lateReversalCompensationRate"] = s.LateReversalCompensationRate,
        ["topupReceiptReviewSlaMinutes"] = s.TopupReceiptReviewSlaMinutes,
        ["payoutReviewSlaMinutes"] = s.PayoutReviewSlaMinutes,
        ["settlementAutoConfirmHours"] = s.SettlementAutoConfirmHours,
        ["disputeClaimWindowHours"] = s.DisputeClaimWindowHours,
        ["sagaMaxAutoRetries"] = s.SagaMaxAutoRetries,
    };

    private static Dictionary<string, object> BuildValueMap(PublishSystemSettingsRequest r) => new()
    {
        ["minPickupLeadMinutes"] = r.MinPickupLeadMinutes,
        ["defaultIndividualPickupWindowMinutes"] = r.DefaultIndividualPickupWindowMinutes,
        ["maxPickupAdvanceDays"] = r.MaxPickupAdvanceDays,
        ["prePickupCutoffMinutes"] = r.PrePickupCutoffMinutes,
        ["noShowGraceMinutes"] = r.NoShowGraceMinutes,
        ["maxActiveDraftsPerOwner"] = r.MaxActiveDraftsPerOwner,
        ["maxActivePublishedLoadsPerOwner"] = r.MaxActivePublishedLoadsPerOwner,
        ["maxStopsPerLoad"] = r.MaxStopsPerLoad,
        ["allowMultistopForIndividual"] = r.AllowMultistopForIndividual,
        ["maxItemsPerLoad"] = r.MaxItemsPerLoad,
        ["maxCargoPhotosPerLoad"] = r.MaxCargoPhotosPerLoad,
        ["maxSupportingDocsPerLoad"] = r.MaxSupportingDocsPerLoad,
        ["maxCargoPhotoSizeMb"] = r.MaxCargoPhotoSizeMb,
        ["maxSupportingDocSizeMb"] = r.MaxSupportingDocSizeMb,
        ["minNetworkPhaseMinutes"] = r.MinNetworkPhaseMinutes,
        ["maxNetworkPhaseMinutes"] = r.MaxNetworkPhaseMinutes,
        ["defaultNetworkPhaseMinutes"] = r.DefaultNetworkPhaseMinutes,
        ["minBiddingWindowMinutes"] = r.MinBiddingWindowMinutes,
        ["maxBiddingWindowMinutes"] = r.MaxBiddingWindowMinutes,
        ["maxPublishingCyclesPerLoad"] = r.MaxPublishingCyclesPerLoad,
        ["defaultDriverSearchRadiusKm"] = r.DefaultDriverSearchRadiusKm,
        ["maxDriverSearchRadiusKm"] = r.MaxDriverSearchRadiusKm,
        ["biddingAntiSnipingThresholdMinutes"] = r.BiddingAntiSnipingThresholdMinutes,
        ["biddingAntiSnipingExtendMinutes"] = r.BiddingAntiSnipingExtendMinutes,
        ["biddingAntiSnipingMaxExtensions"] = r.BiddingAntiSnipingMaxExtensions,
        ["requirePreHoldOnInstantBookPublish"] = r.RequirePreHoldOnInstantBookPublish,
        ["allowOpenBiddingWithZeroBalance"] = r.AllowOpenBiddingWithZeroBalance,
        ["maxBidRevisionsPerBid"] = r.MaxBidRevisionsPerBid,
        ["bidWithdrawCutoffMinutes"] = r.BidWithdrawCutoffMinutes,
        ["maxPendingBidsPerIndependentDriver"] = r.MaxPendingBidsPerIndependentDriver,
        ["maxPendingBidsPerTransportPartner"] = r.MaxPendingBidsPerTransportPartner,
        ["maxBulkLoadsPerBatch"] = r.MaxBulkLoadsPerBatch,
        ["reversalResponseWindowMinutes"] = r.ReversalResponseWindowMinutes,
        ["freeReversalHoursBeforePickup"] = r.FreeReversalHoursBeforePickup,
        ["lateReversalCompensationRate"] = decimal.Round(r.LateReversalCompensationRate, 4, MidpointRounding.AwayFromZero),
        ["topupReceiptReviewSlaMinutes"] = r.TopupReceiptReviewSlaMinutes,
        ["payoutReviewSlaMinutes"] = r.PayoutReviewSlaMinutes,
        ["settlementAutoConfirmHours"] = r.SettlementAutoConfirmHours,
        ["disputeClaimWindowHours"] = r.DisputeClaimWindowHours,
        ["sagaMaxAutoRetries"] = r.SagaMaxAutoRetries,
    };

    private static SystemSettingsSnapshotDto MapSnapshot(SystemSetting s) => new(
        s.SettingsId,
        s.SettingsVersion,
        s.IsCurrent,
        s.EffectiveFromUtc,
        s.MinPickupLeadMinutes,
        s.DefaultIndividualPickupWindowMinutes,
        s.MaxPickupAdvanceDays,
        s.PrePickupCutoffMinutes,
        s.NoShowGraceMinutes,
        s.MaxActiveDraftsPerOwner,
        s.MaxActivePublishedLoadsPerOwner,
        s.MaxStopsPerLoad,
        s.AllowMultistopForIndividual,
        s.MaxItemsPerLoad,
        s.MaxCargoPhotosPerLoad,
        s.MaxSupportingDocsPerLoad,
        s.MaxCargoPhotoSizeMb,
        s.MaxSupportingDocSizeMb,
        s.MinNetworkPhaseMinutes,
        s.MaxNetworkPhaseMinutes,
        s.DefaultNetworkPhaseMinutes,
        s.MinBiddingWindowMinutes,
        s.MaxBiddingWindowMinutes,
        s.MaxPublishingCyclesPerLoad,
        s.DefaultDriverSearchRadiusKm,
        s.MaxDriverSearchRadiusKm,
        s.BiddingAntiSnipingThresholdMinutes,
        s.BiddingAntiSnipingExtendMinutes,
        s.BiddingAntiSnipingMaxExtensions,
        s.RequirePreHoldOnInstantBookPublish,
        s.AllowOpenBiddingWithZeroBalance,
        s.MaxBidRevisionsPerBid,
        s.BidWithdrawCutoffMinutes,
        s.MaxPendingBidsPerIndependentDriver,
        s.ReversalResponseWindowMinutes,
        s.FreeReversalHoursBeforePickup,
        s.LateReversalCompensationRate,
        s.TopupReceiptReviewSlaMinutes,
        s.PayoutReviewSlaMinutes,
        s.SettlementAutoConfirmHours,
        s.DisputeClaimWindowHours,
        s.SagaMaxAutoRetries,
        s.ChangeReason,
        s.CreatedByActorUserId,
        s.CreatedByRole,
        s.CreatedAtUtc,
        s.MaxPendingBidsPerTransportPartner,
        s.MaxBulkLoadsPerBatch);

    private static SystemSettingsAuditLogDto MapAuditEntry(SystemSettingsAuditLog entry)
    {
        using var prevDoc = JsonDocument.Parse(string.IsNullOrWhiteSpace(entry.PreviousSnapshotJson) ? "{}" : entry.PreviousSnapshotJson);
        using var newDoc = JsonDocument.Parse(string.IsNullOrWhiteSpace(entry.NewSnapshotJson) ? "{}" : entry.NewSnapshotJson);

        return new SystemSettingsAuditLogDto(
            entry.AuditId,
            entry.SettingsVersion,
            entry.PreviousSettingsVersion,
            entry.ChangedFields,
            prevDoc.RootElement.Clone(),
            newDoc.RootElement.Clone(),
            entry.ChangeReason,
            entry.ChangedByActorUserId,
            entry.ChangedByRole,
            entry.ChangedAtUtc);
    }
}
