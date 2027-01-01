using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Common;
using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Suggestions;

/// <summary>
/// Implements <see cref="ICustomLocationSuggestionIngestion"/> to reliably deduplicate and aggregate
/// custom location suggestions dispatched by <c>TransportRequests</c> Outbox workers.
/// </summary>
internal sealed class CustomLocationSuggestionIngestionService(
    IAdministrationDbContext db,
    ISpatialValidationQuery spatialQuery,
    IAdminOperationsRealtimeNotifier? realtime = null,
    INotificationPublisher? notifications = null) : ICustomLocationSuggestionIngestion
{
    private const double GeoDedupRadiusMeters = 10_000.0;

    public async Task<Result<CustomLocationSuggestionIngestionResult>> IngestAsync(
        CustomLocationSuggestedEvent payload,
        CancellationToken ct = default)
    {
        if (payload.SourceLoadLocationId == Guid.Empty
            || payload.CountryId == Guid.Empty
            || payload.ParentRegionId == Guid.Empty
            || string.IsNullOrWhiteSpace(payload.EnteredName)
            || !GeographyGovernanceConstants.SuggestionTargetLevels.Contains(payload.TargetLevel))
        {
            return Result<CustomLocationSuggestionIngestionResult>.Failure(
                new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation));
        }

        var cleanPendingParentCity = string.IsNullOrWhiteSpace(payload.PendingParentCityName)
            ? null
            : payload.PendingParentCityName.Trim();
        var normalizedPendingParentCity = cleanPendingParentCity is null
            ? null
            : SearchTextNormalizer.Normalize(cleanPendingParentCity, string.Empty);

        if (payload.SampleLatitude.HasValue ^ payload.SampleLongitude.HasValue)
        {
            return Result<CustomLocationSuggestionIngestionResult>.Failure(
                new DomainError("Administration.Geography.Cities.InvalidCoordinates", ErrorKind.Validation));
        }

        if (payload.SampleLatitude.HasValue
            && (payload.SampleLatitude.Value is < -90m or > 90m
                || payload.SampleLongitude!.Value is < -180m or > 180m))
        {
            return Result<CustomLocationSuggestionIngestionResult>.Failure(
                new DomainError("Administration.Geography.Cities.InvalidCoordinates", ErrorKind.Validation));
        }

        var parentRegion = await db.Regions
            .AsNoTracking()
            .Where(r => r.RegionId == payload.ParentRegionId)
            .Select(r => new { r.RegionId, r.CountryId })
            .FirstOrDefaultAsync(ct);
        if (parentRegion is null || parentRegion.CountryId != payload.CountryId)
        {
            return Result<CustomLocationSuggestionIngestionResult>.Failure(
                new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation));
        }

        if (payload.TargetLevel == "City" && payload.ParentCityId.HasValue)
        {
            return Result<CustomLocationSuggestionIngestionResult>.Failure(
                new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation));
        }

        if (payload.TargetLevel == "District"
            && !payload.ParentCityId.HasValue
            && cleanPendingParentCity is null)
        {
            return Result<CustomLocationSuggestionIngestionResult>.Failure(
                new DomainError("Administration.Geography.Suggestions.ParentCityRequired", ErrorKind.Validation));
        }

        if (payload.ParentCityId.HasValue)
        {
            var parentCity = await db.Cities
                .AsNoTracking()
                .Where(c => c.CityId == payload.ParentCityId.Value)
                .Select(c => new { c.CityId, c.IsOtherOption, c.RegionId })
                .FirstOrDefaultAsync(ct);

            // Must match DB composite FK fk_cls_city_region (parent_city_id, parent_region_id) -> cities(city_id, region_id).
            if (parentCity is null || parentCity.RegionId != payload.ParentRegionId || parentCity.IsOtherOption)
            {
                return Result<CustomLocationSuggestionIngestionResult>.Failure(
                    new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation));
            }
        }

        var normalizedName = SearchTextNormalizer.Normalize(payload.EnteredName, string.Empty);
        var lockKey = $"{payload.CountryId:N}|{payload.ParentRegionId:N}|{payload.ParentCityId?.ToString("N") ?? "none"}|{normalizedPendingParentCity ?? "none"}|{payload.TargetLevel}|{normalizedName}";

        CustomLocationSuggestionIngestionResult? outcome = null;
        CustomLocationSuggestion? newlyCreatedSuggestion = null;

        await spatialQuery.ExecuteInTransactionAsync(lockKey, async innerCt =>
        {
            // 1. Source idempotency check: same (SourceLoadLocationId, TargetLevel) counted at most once
            var existingSource = await db.CustomLocationSuggestionSources
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    src => src.SourceLoadLocationId == payload.SourceLoadLocationId
                        && src.TargetLevel == payload.TargetLevel,
                    innerCt);

            if (existingSource is not null)
            {
                var tracked = await db.CustomLocationSuggestions
                    .AsNoTracking()
                    .FirstAsync(s => s.SuggestionId == existingSource.SuggestionId, innerCt);

                outcome = new CustomLocationSuggestionIngestionResult(
                    tracked.SuggestionId,
                    DeduplicatedExisting: true,
                    AlreadyResolved: tracked.Status != "Pending",
                    OccurrenceCount: tracked.OccurrenceCount);
                return;
            }

            var hasCoords = payload.SampleLatitude.HasValue && payload.SampleLongitude.HasValue;

            // 2. Check if already resolved (Promoted/Merged/Archived) in same scope to avoid re-opening resolved items
            var alreadyResolved = await db.CustomLocationSuggestions
                .AsNoTracking()
                .Where(s => s.CountryId == payload.CountryId
                         && s.ParentRegionId == payload.ParentRegionId
                         && s.ParentCityId == payload.ParentCityId
                         && s.NormalizedPendingParentCityName == normalizedPendingParentCity
                         && s.TargetLevel == payload.TargetLevel
                         && s.NormalizedEnteredName == normalizedName
                         && (s.Status == "Promoted" || s.Status == "Merged" || s.Status == "Archived"))
                .FirstOrDefaultAsync(innerCt);

            if (alreadyResolved is not null)
            {
                outcome = new CustomLocationSuggestionIngestionResult(
                    alreadyResolved.SuggestionId,
                    DeduplicatedExisting: true,
                    AlreadyResolved: true,
                    OccurrenceCount: alreadyResolved.OccurrenceCount);
                return;
            }

            // 3. Find matching Pending suggestion (GEO proximity OR NONE normalized match; District merges across buckets)
            CustomLocationSuggestion? targetSuggestion = null;
            if (hasCoords)
            {
                var matchId = await spatialQuery.FindMatchingGeoSuggestionAsync(
                    payload.CountryId,
                    payload.ParentRegionId,
                    payload.ParentCityId,
                    payload.TargetLevel,
                    normalizedName,
                    payload.SampleLatitude!.Value,
                    payload.SampleLongitude!.Value,
                    GeoDedupRadiusMeters,
                    innerCt,
                    normalizedPendingParentCity);

                if (matchId.HasValue)
                {
                    targetSuggestion = await db.CustomLocationSuggestions
                        .FirstOrDefaultAsync(s => s.SuggestionId == matchId.Value, innerCt);
                }

                if (targetSuggestion is null)
                {
                    targetSuggestion = await db.CustomLocationSuggestions
                        .FirstOrDefaultAsync(s =>
                            s.CountryId == payload.CountryId
                            && s.ParentRegionId == payload.ParentRegionId
                            && s.ParentCityId == payload.ParentCityId
                            && s.NormalizedPendingParentCityName == normalizedPendingParentCity
                            && s.TargetLevel == payload.TargetLevel
                            && s.NormalizedEnteredName == normalizedName
                            && s.Status == "Pending",
                            innerCt);
                }
            }
            else
            {
                targetSuggestion = await db.CustomLocationSuggestions
                    .FirstOrDefaultAsync(s =>
                        s.CountryId == payload.CountryId
                        && s.ParentRegionId == payload.ParentRegionId
                        && s.ParentCityId == payload.ParentCityId
                        && s.NormalizedPendingParentCityName == normalizedPendingParentCity
                        && s.TargetLevel == payload.TargetLevel
                        && s.NormalizedEnteredName == normalizedName
                        && s.Status == "Pending",
                        innerCt);
            }

            if (targetSuggestion is not null)
            {
                targetSuggestion.RecordOccurrence(
                    payload.SampleLatitude,
                    payload.SampleLongitude,
                    payload.OccurredAtUtc,
                    payload.SampleLandmark);
            }
            else
            {
                targetSuggestion = CustomLocationSuggestion.CreatePending(
                    payload.CountryId,
                    payload.ParentRegionId,
                    payload.ParentCityId,
                    payload.TargetLevel,
                    payload.EnteredName,
                    payload.SampleLatitude,
                    payload.SampleLongitude,
                    payload.OccurredAtUtc,
                    cleanPendingParentCity,
                    payload.SampleLandmark);
                db.CustomLocationSuggestions.Add(targetSuggestion);
                newlyCreatedSuggestion = targetSuggestion;
            }

            db.CustomLocationSuggestionSources.Add(CustomLocationSuggestionSource.Create(
                payload.SourceLoadLocationId,
                payload.TargetLevel,
                targetSuggestion.SuggestionId,
                payload.OccurredAtUtc));

            await db.SaveChangesAsync(innerCt);

            outcome = new CustomLocationSuggestionIngestionResult(
                targetSuggestion.SuggestionId,
                DeduplicatedExisting: targetSuggestion.OccurrenceCount > 1,
                AlreadyResolved: false,
                OccurrenceCount: targetSuggestion.OccurrenceCount);
        }, ct);

        if (newlyCreatedSuggestion is not null)
        {
            realtime?.Notify(AdminOperationsTopics.LocationSuggestions, "LOCATION_SUGGESTION_CREATED");
            if (notifications is not null)
            {
                await notifications.PublishAsync(new NotificationPublishRequest(
                    PortalScope: NotificationPortalScopes.AdminWeb,
                    RecipientAccountId: null,
                    RecipientStaffId: null,
                    TargetStaffRole: NotificationStaffRoles.Admin,
                    Category: NotificationCategories.System,
                    Severity: NotificationSeverities.Info,
                    EventCode: "LocationSuggestion.Submitted",
                    TitleAr: "مقترح موقع جغرافي جديد",
                    TitleEn: "New custom location suggestion",
                    BodyAr: $"ورد مقترح موقع جديد «{newlyCreatedSuggestion.EnteredName}» بانتظار المراجعة الإدارية.",
                    BodyEn: $"A new custom location suggestion \"{newlyCreatedSuggestion.EnteredName}\" is awaiting admin review.",
                    ActionRoute: "/catalogs/geography/suggestions",
                    EntityType: nameof(CustomLocationSuggestion),
                    EntityId: newlyCreatedSuggestion.SuggestionId,
                    DedupeKey: $"cls:{newlyCreatedSuggestion.SuggestionId}:submitted"), ct);
            }
        }
        else if (outcome is { AlreadyResolved: false })
        {
            realtime?.Notify(AdminOperationsTopics.LocationSuggestions, "LOCATION_SUGGESTION_OCCURRED");
        }

        return Result<CustomLocationSuggestionIngestionResult>.Success(outcome!);
    }
}
