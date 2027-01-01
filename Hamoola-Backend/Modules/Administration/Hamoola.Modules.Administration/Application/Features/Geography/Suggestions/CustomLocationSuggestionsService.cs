using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Cities;
using Hamoola.Modules.Administration.Application.Features.Geography.Districts;
using Hamoola.Modules.Administration.Application.Features.Geography.Hubs;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Suggestions;

/// <summary>Supervisor curation workflow for custom location suggestions (List, Promote, Merge, Archive).</summary>
internal sealed class CustomLocationSuggestionsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    ISpatialValidationQuery spatialQuery,
    ICurrentActorContext actorContext,
    TimeProvider timeProvider,
    IAdminOperationsRealtimeNotifier? realtime = null)
{
    public async Task<Result<IReadOnlyList<CustomLocationSuggestionDto>>> ListAsync(
        string? status,
        Guid? countryId,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<CustomLocationSuggestionDto>>.Failure(accessErr);
        }

        var query = db.CustomLocationSuggestions.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmed = status.Trim();
            query = query.Where(s => s.Status == trimmed);
        }
        if (countryId.HasValue)
        {
            query = query.Where(s => s.CountryId == countryId.Value);
        }

        var items = await query
            .OrderByDescending(s => s.Status == "Pending")
            .ThenByDescending(s => s.OccurrenceCount)
            .ThenByDescending(s => s.LastSeenAtUtc)
            .Select(s => ToDto(s))
            .ToListAsync(ct);

        return Result<IReadOnlyList<CustomLocationSuggestionDto>>.Success(items);
    }

    public async Task<Result<CustomLocationSuggestionDto>> PromoteAsync(
        Guid suggestionId,
        PromoteCustomSuggestionRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CustomLocationSuggestionDto>.Failure(accessErr);
        }

        var suggestion = await db.CustomLocationSuggestions
            .FirstOrDefaultAsync(s => s.SuggestionId == suggestionId, ct);
        if (suggestion is null)
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Suggestions.NotFound", ErrorKind.NotFound));
        }

        if (suggestion.Status != "Pending")
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Suggestions.AlreadyResolved", ErrorKind.Conflict));
        }

        if (mutationSupport.ApplyExpectedRowVersion(suggestion, request.RowVersion) is { } versionErr)
        {
            return Result<CustomLocationSuggestionDto>.Failure(versionErr);
        }

        if (string.IsNullOrWhiteSpace(request.NameAr) || string.IsNullOrWhiteSpace(request.NameEn))
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Cities.RequiredNames", ErrorKind.Unprocessable));
        }

        var targetLevel = request.TargetLevel?.Trim() ?? string.Empty;
        var region = await db.Regions.AsNoTracking().FirstOrDefaultAsync(r => r.RegionId == request.RegionId, ct);
        if (region is null)
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Regions.NotFound", ErrorKind.NotFound));
        }

        if (region.CountryId != suggestion.CountryId)
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Suggestions.CountryMismatch", ErrorKind.Unprocessable));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var actorId = actorContext.ActorUserId ?? Guid.Empty;
        Guid? resolvedCityId = null;
        Guid? resolvedDistrictId = null;
        Guid? resolvedHubId = null;
        string catalogKey;

        switch (targetLevel)
        {
            case "City":
            {
                if (!request.CenterLatitude.HasValue || !request.CenterLongitude.HasValue || (request.GeofenceRadiusKm ?? 0) <= 0)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Cities.InvalidCoordinates", ErrorKind.Unprocessable));
                }

                var spatial = await spatialQuery.ValidateCoordinatesAsync(
                    region.CountryId, region.RegionId, request.CenterLatitude.Value, request.CenterLongitude.Value, "City", ct);
                if (spatial.IsHardBlocked)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError(spatial.ErrorCode!, ErrorKind.Unprocessable));
                }

                var kind = string.IsNullOrWhiteSpace(request.SettlementKind) ? "City" : request.SettlementKind.Trim();
                var city = City.Create(
                    request.RegionId,
                    request.NameAr,
                    request.NameEn,
                    request.CenterLatitude.Value,
                    request.CenterLongitude.Value,
                    request.GeofenceRadiusKm!.Value,
                    sortOrder: 100,
                    nowUtc,
                    settlementKind: kind,
                    dataSource: "ShipperSuggestion",
                    verificationStatus: "Verified");

                db.Cities.Add(city);
                resolvedCityId = city.CityId;
                catalogKey = CitiesService.CatalogKey;
                break;
            }
            case "District":
            {
                if (!request.CityId.HasValue)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Districts.CityRequired", ErrorKind.Unprocessable));
                }

                var city = await db.Cities.AsNoTracking().FirstOrDefaultAsync(c => c.CityId == request.CityId.Value, ct);
                if (city is null || city.IsOtherOption)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Cities.NotFound", ErrorKind.NotFound));
                }

                var cityMatchesScope =
                    city.RegionId == region.RegionId
                    || (region.ParentRegionId.HasValue && city.RegionId == region.ParentRegionId.Value);
                if (!cityMatchesScope)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Suggestions.ParentMismatch", ErrorKind.Unprocessable));
                }

                if (request.CenterLatitude.HasValue ^ request.CenterLongitude.HasValue)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Cities.InvalidCoordinates", ErrorKind.Unprocessable));
                }
                if (request.CenterLatitude.HasValue && request.CenterLongitude.HasValue)
                {
                    if (request.CenterLatitude.Value is < -90m or > 90m || request.CenterLongitude.Value is < -180m or > 180m)
                    {
                        return Result<CustomLocationSuggestionDto>.Failure(
                            new DomainError("Administration.Geography.Cities.InvalidCoordinates", ErrorKind.Unprocessable));
                    }
                    var districtSpatial = await spatialQuery.ValidateCoordinatesAsync(
                        region.CountryId, city.RegionId, request.CenterLatitude.Value, request.CenterLongitude.Value, "District", ct);
                    if (districtSpatial.IsHardBlocked)
                    {
                        return Result<CustomLocationSuggestionDto>.Failure(
                            new DomainError(districtSpatial.ErrorCode!, ErrorKind.Unprocessable));
                    }
                }

                var kind = string.IsNullOrWhiteSpace(request.LocalUnitKind) ? "Neighborhood" : request.LocalUnitKind.Trim();
                var district = District.Create(
                    request.CityId.Value,
                    request.NameAr,
                    request.NameEn,
                    request.CenterLatitude,
                    request.CenterLongitude,
                    request.GeofenceRadiusKm,
                    sortOrder: 100,
                    nowUtc,
                    localUnitKind: kind,
                    dataSource: "ShipperSuggestion",
                    verificationStatus: "Verified");

                db.Districts.Add(district);
                resolvedDistrictId = district.DistrictId;
                catalogKey = DistrictsService.CatalogKey;
                break;
            }
            case "LogisticsHub":
            {
                if (!request.CenterLatitude.HasValue || !request.CenterLongitude.HasValue || (request.GeofenceRadiusKm ?? 0) <= 0)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Cities.InvalidCoordinates", ErrorKind.Unprocessable));
                }

                var hubKind = string.IsNullOrWhiteSpace(request.HubKind) ? "IndustrialZone" : request.HubKind.Trim();
                if (!GeographyGovernanceConstants.HubKinds.Contains(hubKind))
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Hubs.InvalidKind", ErrorKind.Validation));
                }

                if (request.CityId.HasValue)
                {
                    var hubCity = await db.Cities.AsNoTracking().FirstOrDefaultAsync(c => c.CityId == request.CityId.Value, ct);
                    if (hubCity is null || hubCity.IsOtherOption)
                    {
                        return Result<CustomLocationSuggestionDto>.Failure(
                            new DomainError("Administration.Geography.Cities.NotFound", ErrorKind.NotFound));
                    }
                    var hubCityMatchesScope =
                        hubCity.RegionId == region.RegionId
                        || (region.ParentRegionId.HasValue && hubCity.RegionId == region.ParentRegionId.Value);
                    if (!hubCityMatchesScope)
                    {
                        return Result<CustomLocationSuggestionDto>.Failure(
                            new DomainError("Administration.Geography.Suggestions.ParentMismatch", ErrorKind.Unprocessable));
                    }
                }

                var spatial = await spatialQuery.ValidateCoordinatesAsync(
                    region.CountryId, region.RegionId, request.CenterLatitude.Value, request.CenterLongitude.Value, hubKind, ct);
                if (spatial.IsHardBlocked)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError(spatial.ErrorCode!, ErrorKind.Unprocessable));
                }

                var hub = LogisticsHub.Create(
                    request.RegionId,
                    request.CityId,
                    hubKind,
                    request.NameAr,
                    request.NameEn,
                    request.CenterLatitude.Value,
                    request.CenterLongitude.Value,
                    request.GeofenceRadiusKm!.Value,
                    sortOrder: 100,
                    nowUtc,
                    dataSource: "ShipperSuggestion",
                    verificationStatus: "Verified");

                db.LogisticsHubs.Add(hub);
                resolvedHubId = hub.HubId;
                catalogKey = LogisticsHubsService.CatalogKey;
                break;
            }
            default:
                return Result<CustomLocationSuggestionDto>.Failure(
                    new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation));
        }

        try
        {
            // Persist the new City/District/LogisticsHub FIRST inside one transaction so PostgreSQL FKs
            // (fk_cls_resolved_city / fk_cls_resolved_district / fk_cls_resolved_hub) are always satisfied
            // before custom_location_suggestions is updated (EF Core may otherwise order UPDATE before INSERT).
            await spatialQuery.ExecuteInTransactionAsync(
                $"promote:{suggestion.SuggestionId:N}",
                async innerCt =>
                {
                    await db.SaveChangesAsync(innerCt);

                    suggestion.MarkResolved(
                        "Promoted",
                        resolvedCityId,
                        resolvedDistrictId,
                        resolvedHubId,
                        request.ResolutionReason,
                        actorId,
                        nowUtc);

                    await mutationSupport.BumpVersionAndAuditAsync(
                        catalogKey,
                        "CustomLocationSuggestion",
                        suggestion.SuggestionId,
                        "CUSTOM_LOCATION_PROMOTED",
                        $"Promoted custom location '{suggestion.EnteredName}' as {targetLevel}",
                        new { Status = "Pending" },
                        new { suggestion.Status, resolvedCityId, resolvedDistrictId, resolvedHubId },
                        nowUtc,
                        innerCt,
                        request.ResolutionReason);

                    await db.SaveChangesAsync(innerCt);
                },
                ct);

            realtime?.Notify(AdminOperationsTopics.LocationSuggestions, "LOCATION_SUGGESTION_PROMOTED");
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<CustomLocationSuggestionDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<CustomLocationSuggestionDto>.Success(ToDto(suggestion));
    }

    public async Task<Result<CustomLocationSuggestionDto>> MergeAsync(
        Guid suggestionId,
        MergeCustomSuggestionRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CustomLocationSuggestionDto>.Failure(accessErr);
        }

        var suggestion = await db.CustomLocationSuggestions
            .FirstOrDefaultAsync(s => s.SuggestionId == suggestionId, ct);
        if (suggestion is null)
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Suggestions.NotFound", ErrorKind.NotFound));
        }

        if (suggestion.Status != "Pending")
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Suggestions.AlreadyResolved", ErrorKind.Conflict));
        }

        if (mutationSupport.ApplyExpectedRowVersion(suggestion, request.RowVersion) is { } versionErr)
        {
            return Result<CustomLocationSuggestionDto>.Failure(versionErr);
        }

        Guid? resolvedCityId = null;
        Guid? resolvedDistrictId = null;
        Guid? resolvedHubId = null;

        switch (request.TargetLevel?.Trim())
        {
            case "City":
                var targetCity = await db.Cities.AsNoTracking()
                    .FirstOrDefaultAsync(c => c.CityId == request.TargetEntityId && !c.IsOtherOption, ct);
                if (targetCity is null) return Result<CustomLocationSuggestionDto>.Failure(new DomainError("Administration.Geography.Cities.NotFound", ErrorKind.NotFound));
                var cityRegionCountry = await db.Regions.AsNoTracking()
                    .Where(r => r.RegionId == targetCity.RegionId)
                    .Select(r => (Guid?)r.CountryId)
                    .FirstOrDefaultAsync(ct);
                if (cityRegionCountry != suggestion.CountryId)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Suggestions.CountryMismatch", ErrorKind.Unprocessable));
                }
                resolvedCityId = request.TargetEntityId;
                break;
            case "District":
                var targetDistrict = await db.Districts.AsNoTracking()
                    .FirstOrDefaultAsync(d => d.DistrictId == request.TargetEntityId && !d.IsOtherOption, ct);
                if (targetDistrict is null) return Result<CustomLocationSuggestionDto>.Failure(new DomainError("Administration.Geography.Districts.NotFound", ErrorKind.NotFound));
                if (suggestion.ParentCityId.HasValue && targetDistrict.CityId != suggestion.ParentCityId.Value)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Suggestions.ParentMismatch", ErrorKind.Unprocessable));
                }
                var distCountry = await (
                    from c in db.Cities.AsNoTracking()
                    join r in db.Regions.AsNoTracking() on c.RegionId equals r.RegionId
                    where c.CityId == targetDistrict.CityId
                    select (Guid?)r.CountryId).FirstOrDefaultAsync(ct);
                if (distCountry != suggestion.CountryId)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Suggestions.CountryMismatch", ErrorKind.Unprocessable));
                }
                resolvedDistrictId = request.TargetEntityId;
                break;
            case "LogisticsHub":
                var targetHub = await db.LogisticsHubs.AsNoTracking()
                    .FirstOrDefaultAsync(h => h.HubId == request.TargetEntityId, ct);
                if (targetHub is null) return Result<CustomLocationSuggestionDto>.Failure(new DomainError("Administration.Geography.Hubs.NotFound", ErrorKind.NotFound));
                var hubCountry = await db.Regions.AsNoTracking()
                    .Where(r => r.RegionId == targetHub.RegionId)
                    .Select(r => (Guid?)r.CountryId)
                    .FirstOrDefaultAsync(ct);
                if (hubCountry != suggestion.CountryId)
                {
                    return Result<CustomLocationSuggestionDto>.Failure(
                        new DomainError("Administration.Geography.Suggestions.CountryMismatch", ErrorKind.Unprocessable));
                }
                resolvedHubId = request.TargetEntityId;
                break;
            default:
                return Result<CustomLocationSuggestionDto>.Failure(new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var actorId = actorContext.ActorUserId ?? Guid.Empty;
        suggestion.MarkResolved(
            "Merged",
            resolvedCityId,
            resolvedDistrictId,
            resolvedHubId,
            request.ResolutionReason,
            actorId,
            nowUtc);

        mutationSupport.AuditOnly(
            "CustomLocationSuggestion",
            suggestion.SuggestionId,
            "CUSTOM_LOCATION_MERGED",
            $"Merged custom location '{suggestion.EnteredName}' into {request.TargetLevel} ({request.TargetEntityId})",
            new { Status = "Pending" },
            new { suggestion.Status, resolvedCityId, resolvedDistrictId, resolvedHubId },
            nowUtc,
            request.ResolutionReason);

        try
        {
            await db.SaveChangesAsync(ct);
            realtime?.Notify(AdminOperationsTopics.LocationSuggestions, "LOCATION_SUGGESTION_MERGED");
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<CustomLocationSuggestionDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<CustomLocationSuggestionDto>.Success(ToDto(suggestion));
    }

    public async Task<Result<CustomLocationSuggestionDto>> ArchiveAsync(
        Guid suggestionId,
        ArchiveCustomSuggestionRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CustomLocationSuggestionDto>.Failure(accessErr);
        }

        if (string.IsNullOrWhiteSpace(request.ResolutionReason))
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Suggestions.ReasonRequired", ErrorKind.Validation));
        }

        var suggestion = await db.CustomLocationSuggestions
            .FirstOrDefaultAsync(s => s.SuggestionId == suggestionId, ct);
        if (suggestion is null)
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Suggestions.NotFound", ErrorKind.NotFound));
        }

        if (suggestion.Status != "Pending")
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Suggestions.AlreadyResolved", ErrorKind.Conflict));
        }

        if (mutationSupport.ApplyExpectedRowVersion(suggestion, request.RowVersion) is { } versionErr)
        {
            return Result<CustomLocationSuggestionDto>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var actorId = actorContext.ActorUserId ?? Guid.Empty;
        suggestion.MarkArchived(request.ResolutionReason, actorId, nowUtc);

        mutationSupport.AuditOnly(
            "CustomLocationSuggestion",
            suggestion.SuggestionId,
            "CUSTOM_LOCATION_ARCHIVED",
            $"Archived custom location '{suggestion.EnteredName}'",
            new { Status = "Pending" },
            new { suggestion.Status },
            nowUtc,
            request.ResolutionReason);

        try
        {
            await db.SaveChangesAsync(ct);
            realtime?.Notify(AdminOperationsTopics.LocationSuggestions, "LOCATION_SUGGESTION_ARCHIVED");
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<CustomLocationSuggestionDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<CustomLocationSuggestionDto>.Success(ToDto(suggestion));
    }

    public async Task<Result<CustomLocationSuggestionDto>> ReopenAsync(
        Guid suggestionId,
        ReopenCustomSuggestionRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CustomLocationSuggestionDto>.Failure(accessErr);
        }

        var suggestion = await db.CustomLocationSuggestions
            .FirstOrDefaultAsync(s => s.SuggestionId == suggestionId, ct);
        if (suggestion is null)
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Suggestions.NotFound", ErrorKind.NotFound));
        }

        if (suggestion.Status != "Archived")
        {
            return Result<CustomLocationSuggestionDto>.Failure(
                new DomainError("Administration.Geography.Suggestions.AlreadyResolved", ErrorKind.Conflict));
        }

        if (mutationSupport.ApplyExpectedRowVersion(suggestion, request.RowVersion) is { } versionErr)
        {
            return Result<CustomLocationSuggestionDto>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        suggestion.Reopen(nowUtc);

        mutationSupport.AuditOnly(
            "CustomLocationSuggestion",
            suggestion.SuggestionId,
            "CUSTOM_LOCATION_REOPENED",
            $"Reopened archived custom location '{suggestion.EnteredName}'",
            new { Status = "Archived" },
            new { suggestion.Status },
            nowUtc);

        try
        {
            await db.SaveChangesAsync(ct);
            realtime?.Notify(AdminOperationsTopics.LocationSuggestions, "LOCATION_SUGGESTION_REOPENED");
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<CustomLocationSuggestionDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<CustomLocationSuggestionDto>.Success(ToDto(suggestion));
    }

    private static CustomLocationSuggestionDto ToDto(CustomLocationSuggestion s) => new(
        s.SuggestionId,
        s.CountryId,
        s.ParentRegionId,
        s.ParentCityId,
        s.TargetLevel,
        s.EnteredName,
        s.CoordBucket,
        s.SampleLatitude,
        s.SampleLongitude,
        s.OccurrenceCount,
        s.Status,
        s.ResolutionReason,
        s.ResolvedCityId,
        s.ResolvedDistrictId,
        s.ResolvedHubId,
        s.HasMixedCoordAvailability,
        s.LastSeenAtUtc,
        s.CreatedAtUtc,
        s.RowVersion.ToString(),
        s.PendingParentCityName,
        s.SampleLandmark);
}
