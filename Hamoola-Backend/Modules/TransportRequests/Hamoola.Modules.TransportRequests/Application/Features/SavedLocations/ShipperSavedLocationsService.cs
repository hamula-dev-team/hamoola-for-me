using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Domain.SavedLocations;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.TransportRequests.Application.Features.SavedLocations;

public sealed record UpsertSavedLocationRequest(
    string Label,
    string? FacilityName = null,
    string? LocationRole = "Both",
    bool IsFavorite = false,
    bool IsDefaultPickup = false,
    bool IsDefaultDropoff = false,
    Guid? RegionId = null,
    Guid? CityId = null,
    Guid? LogisticsHubId = null,
    Guid? LogisticsHubAccessPointId = null,
    Guid? DistrictId = null,
    string? CustomCityName = null,
    string? CustomDistrictName = null,
    decimal? Latitude = null,
    decimal? Longitude = null,
    string? CoordinatePrecision = null,
    string? AddressLine = null,
    string? LocationLandmarkNotes = null,
    string? ContactName = null,
    string? ContactPhone = null,
    string? OperatingHoursSummary = null,
    bool Is24Hours = false,
    string? AppointmentMode = "FirstComeFirstServed",
    string? GateInstructions = null,
    IReadOnlyList<string>? GateTags = null,
    int? ExpectedVersion = null);

public sealed record UpdateSavedLocationPinsRequest(
    bool? IsFavorite = null,
    bool? IsDefaultPickup = null,
    bool? IsDefaultDropoff = null);

public sealed record SavedLocationDto(
    Guid SavedLocationId,
    string Label,
    string? FacilityName,
    string LocationRole,
    bool IsFavorite,
    bool IsDefaultPickup,
    bool IsDefaultDropoff,
    Guid? RegionId,
    Guid? CityId,
    Guid? LogisticsHubId,
    Guid? LogisticsHubAccessPointId,
    Guid? DistrictId,
    string? CustomCityName,
    string? CustomDistrictName,
    decimal? Latitude,
    decimal? Longitude,
    string? CoordinatePrecision,
    string? AddressLine,
    string? LocationLandmarkNotes,
    string? ContactName,
    string? ContactPhone,
    string? OperatingHoursSummary,
    bool Is24Hours,
    string AppointmentMode,
    string? GateInstructions,
    IReadOnlyList<string> GateTags,
    int UsageCount,
    DateTimeOffset? LastUsedAtUtc,
    int ConcurrencyVersion,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    bool IsArchived = false);

/// <summary>
/// Manages owner-isolated Shipper Saved Locations / Facility Address Book entries
/// (<c>transport_requests.shipper_saved_locations</c>).
/// </summary>
internal sealed class ShipperSavedLocationsService(
    ITransportRequestsDbContext db,
    ICurrentActorContext actor,
    IGeographyReferenceReader geoReader,
    TimeProvider timeProvider)
{
    public const int MaxActiveLocationsPerAccount = 100;

    public async Task<Result<IReadOnlyList<SavedLocationDto>>> ListAsync(
        string? role,
        string? search,
        bool favoritesOnly,
        CancellationToken ct = default,
        bool archivedOnly = false)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue)
        {
            return Result<IReadOnlyList<SavedLocationDto>>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var ownerId = actor.AccountId.Value;
        var query = db.ShipperSavedLocations
            .AsNoTracking()
            .Where(x => x.OwnerAccountId == ownerId && x.IsArchived == archivedOnly);

        if (!archivedOnly && !string.IsNullOrWhiteSpace(role) && !string.Equals(role, "All", StringComparison.OrdinalIgnoreCase))
        {
            var trimmedRole = role.Trim();
            if (trimmedRole is "Pickup" or "Dropoff")
            {
                query = query.Where(x => x.LocationRole == trimmedRole || x.LocationRole == "Both");
            }
            else if (trimmedRole == "Both")
            {
                query = query.Where(x => x.LocationRole == "Both");
            }
        }

        if (!archivedOnly && favoritesOnly)
        {
            query = query.Where(x => x.IsFavorite);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var q = search.Trim();
            query = query.Where(x =>
                EF.Functions.ILike(x.Label, $"%{q}%")
                || (x.FacilityName != null && EF.Functions.ILike(x.FacilityName, $"%{q}%"))
                || (x.AddressLine != null && EF.Functions.ILike(x.AddressLine, $"%{q}%"))
                || (x.ContactName != null && EF.Functions.ILike(x.ContactName, $"%{q}%")));
        }

        var ordered = archivedOnly
            ? query.OrderByDescending(x => x.UpdatedAtUtc)
            : query
                .OrderByDescending(x => x.IsFavorite)
                .ThenByDescending(x => x.UsageCount)
                .ThenByDescending(x => x.UpdatedAtUtc);

        var rows = await ordered
            .Take(MaxActiveLocationsPerAccount)
            .ToListAsync(ct);

        return Result<IReadOnlyList<SavedLocationDto>>.Success(rows.Select(ToDto).ToList());
    }

    public async Task<Result<SavedLocationDto>> CreateAsync(
        UpsertSavedLocationRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var ownerId = actor.AccountId.Value;
        var activeCount = await db.ShipperSavedLocations
            .AsNoTracking()
            .CountAsync(x => x.OwnerAccountId == ownerId && !x.IsArchived, ct);
        if (activeCount >= MaxActiveLocationsPerAccount)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.LimitReached", ErrorKind.Unprocessable));
        }

        var normalizedLabel = (request.Label ?? string.Empty).Trim().ToLowerInvariant();
        var duplicateLabel = await db.ShipperSavedLocations
            .AsNoTracking()
            .AnyAsync(x => x.OwnerAccountId == ownerId
                        && !x.IsArchived
                        && x.Label.ToLower() == normalizedLabel, ct);
        if (duplicateLabel)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.DuplicateLabel", ErrorKind.Conflict));
        }

        var geoValidation = await ValidateGeographyAsync(request, ct);
        if (!geoValidation.IsSuccess)
        {
            return Result<SavedLocationDto>.Failure(geoValidation.Error!);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var createRes = ShipperSavedLocation.Create(
            ownerId,
            actor.ActorUserId.Value,
            request.Label ?? string.Empty,
            request.FacilityName,
            request.LocationRole,
            request.IsFavorite,
            request.IsDefaultPickup,
            request.IsDefaultDropoff,
            request.RegionId,
            request.CityId,
            request.LogisticsHubId,
            request.LogisticsHubAccessPointId,
            request.DistrictId,
            request.CustomCityName,
            request.CustomDistrictName,
            request.Latitude,
            request.Longitude,
            request.CoordinatePrecision,
            request.AddressLine,
            request.LocationLandmarkNotes,
            request.ContactName,
            request.ContactPhone,
            request.OperatingHoursSummary,
            request.Is24Hours,
            request.AppointmentMode,
            request.GateInstructions,
            request.GateTags,
            nowUtc);

        if (!createRes.IsSuccess)
        {
            return Result<SavedLocationDto>.Failure(createRes.Error!);
        }

        var entity = createRes.Value!;
        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            await ClearConflictingDefaultsAsync(ownerId, null, entity.IsDefaultPickup, entity.IsDefaultDropoff, nowUtc, innerCt);
            db.ShipperSavedLocations.Add(entity);
            await db.SaveChangesAsync(innerCt);
        }, ct);

        return Result<SavedLocationDto>.Success(ToDto(entity));
    }

    public async Task<Result<SavedLocationDto>> UpdateAsync(
        Guid savedLocationId,
        UpsertSavedLocationRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var entity = await db.ShipperSavedLocations
            .FirstOrDefaultAsync(x => x.SavedLocationId == savedLocationId && !x.IsArchived, ct);
        if (entity is null)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.NotFound", ErrorKind.NotFound));
        }

        if (entity.OwnerAccountId != actor.AccountId.Value)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.Forbidden", ErrorKind.Forbidden));
        }

        if (request.ExpectedVersion.HasValue && entity.ConcurrencyVersion != request.ExpectedVersion.Value)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var normalizedLabel = (request.Label ?? string.Empty).Trim().ToLowerInvariant();
        var duplicateLabel = await db.ShipperSavedLocations
            .AsNoTracking()
            .AnyAsync(x => x.OwnerAccountId == entity.OwnerAccountId
                        && x.SavedLocationId != savedLocationId
                        && !x.IsArchived
                        && x.Label.ToLower() == normalizedLabel, ct);
        if (duplicateLabel)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.DuplicateLabel", ErrorKind.Conflict));
        }

        var geoValidation = await ValidateGeographyAsync(request, ct);
        if (!geoValidation.IsSuccess)
        {
            return Result<SavedLocationDto>.Failure(geoValidation.Error!);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var updateRes = entity.Update(
            request.Label ?? string.Empty,
            request.FacilityName,
            request.LocationRole,
            request.IsFavorite,
            request.IsDefaultPickup,
            request.IsDefaultDropoff,
            request.RegionId,
            request.CityId,
            request.LogisticsHubId,
            request.LogisticsHubAccessPointId,
            request.DistrictId,
            request.CustomCityName,
            request.CustomDistrictName,
            request.Latitude,
            request.Longitude,
            request.CoordinatePrecision,
            request.AddressLine,
            request.LocationLandmarkNotes,
            request.ContactName,
            request.ContactPhone,
            request.OperatingHoursSummary,
            request.Is24Hours,
            request.AppointmentMode,
            request.GateInstructions,
            request.GateTags,
            nowUtc);

        if (!updateRes.IsSuccess)
        {
            return Result<SavedLocationDto>.Failure(updateRes.Error!);
        }

        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            await ClearConflictingDefaultsAsync(
                entity.OwnerAccountId,
                entity.SavedLocationId,
                entity.IsDefaultPickup,
                entity.IsDefaultDropoff,
                nowUtc,
                innerCt);
            await db.SaveChangesAsync(innerCt);
        }, ct);

        return Result<SavedLocationDto>.Success(ToDto(entity));
    }

    public async Task<Result<SavedLocationDto>> UpdatePinsAsync(
        Guid savedLocationId,
        UpdateSavedLocationPinsRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var entity = await db.ShipperSavedLocations
            .FirstOrDefaultAsync(x => x.SavedLocationId == savedLocationId && !x.IsArchived, ct);
        if (entity is null)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.NotFound", ErrorKind.NotFound));
        }

        if (entity.OwnerAccountId != actor.AccountId.Value)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.Forbidden", ErrorKind.Forbidden));
        }

        var nowUtc = timeProvider.GetUtcNow();
        Result? pinResult = null;
        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            pinResult = entity.UpdatePins(request.IsFavorite, request.IsDefaultPickup, request.IsDefaultDropoff, nowUtc);
            if (!pinResult.IsSuccess) return;

            await ClearConflictingDefaultsAsync(
                entity.OwnerAccountId,
                entity.SavedLocationId,
                request.IsDefaultPickup == true,
                request.IsDefaultDropoff == true,
                nowUtc,
                innerCt);

            await db.SaveChangesAsync(innerCt);
        }, ct);

        if (pinResult is not null && !pinResult.IsSuccess)
        {
            return Result<SavedLocationDto>.Failure(pinResult.Error!);
        }

        return Result<SavedLocationDto>.Success(ToDto(entity));
    }

    public async Task<Result<SavedLocationDto>> RecordUseAsync(
        Guid savedLocationId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var entity = await db.ShipperSavedLocations
            .FirstOrDefaultAsync(x => x.SavedLocationId == savedLocationId && !x.IsArchived, ct);
        if (entity is null)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.NotFound", ErrorKind.NotFound));
        }

        if (entity.OwnerAccountId != actor.AccountId.Value)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.Forbidden", ErrorKind.Forbidden));
        }

        entity.RecordUsage(timeProvider.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return Result<SavedLocationDto>.Success(ToDto(entity));
    }

    public async Task<Result<bool>> ArchiveAsync(
        Guid savedLocationId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue)
        {
            return Result<bool>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var entity = await db.ShipperSavedLocations
            .FirstOrDefaultAsync(x => x.SavedLocationId == savedLocationId && !x.IsArchived, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("TransportRequests.SavedLocations.NotFound", ErrorKind.NotFound));
        }

        if (entity.OwnerAccountId != actor.AccountId.Value)
        {
            return Result<bool>.Failure(
                new DomainError("TransportRequests.SavedLocations.Forbidden", ErrorKind.Forbidden));
        }

        entity.Archive(timeProvider.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    public async Task<Result<SavedLocationDto>> RestoreAsync(
        Guid savedLocationId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var entity = await db.ShipperSavedLocations
            .FirstOrDefaultAsync(x => x.SavedLocationId == savedLocationId && x.IsArchived, ct);
        if (entity is null)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.NotFound", ErrorKind.NotFound));
        }

        if (entity.OwnerAccountId != actor.AccountId.Value)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.Forbidden", ErrorKind.Forbidden));
        }

        var activeCount = await db.ShipperSavedLocations
            .AsNoTracking()
            .CountAsync(x => x.OwnerAccountId == entity.OwnerAccountId && !x.IsArchived, ct);
        if (activeCount >= MaxActiveLocationsPerAccount)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.LimitReached", ErrorKind.Unprocessable));
        }

        var normalizedLabel = entity.Label.Trim().ToLowerInvariant();
        var duplicateLabel = await db.ShipperSavedLocations
            .AsNoTracking()
            .AnyAsync(x => x.OwnerAccountId == entity.OwnerAccountId
                        && !x.IsArchived
                        && x.Label.ToLower() == normalizedLabel, ct);
        if (duplicateLabel)
        {
            return Result<SavedLocationDto>.Failure(
                new DomainError("TransportRequests.SavedLocations.DuplicateLabel", ErrorKind.Conflict));
        }

        entity.Restore(timeProvider.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return Result<SavedLocationDto>.Success(ToDto(entity));
    }

    private async Task ClearConflictingDefaultsAsync(
        Guid ownerId,
        Guid? excludeId,
        bool settingPickup,
        bool settingDropoff,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        if (!settingPickup && !settingDropoff) return;

        var existingDefaults = await db.ShipperSavedLocations
            .Where(x => x.OwnerAccountId == ownerId
                     && !x.IsArchived
                     && (!excludeId.HasValue || x.SavedLocationId != excludeId.Value)
                     && ((settingPickup && x.IsDefaultPickup) || (settingDropoff && x.IsDefaultDropoff)))
            .ToListAsync(ct);

        if (existingDefaults.Count == 0) return;

        foreach (var item in existingDefaults)
        {
            if (settingPickup) item.ClearDefaultPickup(nowUtc);
            if (settingDropoff) item.ClearDefaultDropoff(nowUtc);
        }

        // Persist clearing first so partial unique index never collides with the new default row.
        await db.SaveChangesAsync(ct);
    }

    private async Task<Result> ValidateGeographyAsync(UpsertSavedLocationRequest request, CancellationToken ct)
    {
        GeoRegionSummary? region = null;
        if (request.RegionId.HasValue && request.RegionId.Value != Guid.Empty)
        {
            region = await geoReader.GetVerifiedRegionAsync(request.RegionId.Value, ct);
            if (region is null)
            {
                return Result.Failure(
                    new DomainError("TransportRequests.Locations.RegionNotVerified", ErrorKind.Unprocessable));
            }
        }

        GeoLogisticsHubSummary? hub = null;
        if (request.LogisticsHubId.HasValue && request.LogisticsHubId.Value != Guid.Empty)
        {
            hub = await geoReader.GetVerifiedLogisticsHubAsync(request.LogisticsHubId.Value, ct);
            if (hub is null)
            {
                return Result.Failure(
                    new DomainError("TransportRequests.Locations.HubNotVerified", ErrorKind.Unprocessable));
            }
            if (region is null || hub.RegionId != region.RegionId)
            {
                return Result.Failure(
                    new DomainError("TransportRequests.Locations.HubNotVerifiedOrMismatch", ErrorKind.Unprocessable));
            }
        }

        if (request.LogisticsHubAccessPointId.HasValue && request.LogisticsHubAccessPointId.Value != Guid.Empty)
        {
            if (hub is null)
            {
                return Result.Failure(
                    new DomainError("TransportRequests.Locations.AccessPointRequiresHub", ErrorKind.Unprocessable));
            }

            var accessPoint = await geoReader.GetVerifiedLogisticsHubAccessPointAsync(
                request.LogisticsHubAccessPointId.Value,
                ct);
            if (accessPoint is null || accessPoint.HubId != hub.HubId)
            {
                return Result.Failure(
                    new DomainError("TransportRequests.Locations.AccessPointNotVerifiedOrMismatch", ErrorKind.Unprocessable));
            }
        }

        GeoCitySummary? city = null;
        if (request.CityId.HasValue && request.CityId.Value != Guid.Empty)
        {
            city = await geoReader.GetVerifiedCityAsync(request.CityId.Value, ct);
            if (city is null)
            {
                return Result.Failure(
                    new DomainError("TransportRequests.Locations.CityNotVerified", ErrorKind.Unprocessable));
            }
            if (region is null || city.RegionId != region.RegionId)
            {
                return Result.Failure(
                    new DomainError("TransportRequests.Locations.CityNotVerifiedOrMismatch", ErrorKind.Unprocessable));
            }
            if (hub is not null && hub.CityId.HasValue && hub.CityId.Value != city.CityId)
            {
                return Result.Failure(
                    new DomainError("TransportRequests.Locations.HubNotVerifiedOrMismatch", ErrorKind.Unprocessable));
            }
        }

        if (request.DistrictId.HasValue && request.DistrictId.Value != Guid.Empty)
        {
            if (city is null)
            {
                return Result.Failure(
                    new DomainError("TransportRequests.Locations.DistrictRequiresCity", ErrorKind.Unprocessable));
            }

            var district = await geoReader.GetVerifiedDistrictAsync(request.DistrictId.Value, ct);
            if (district is null || district.CityId != city.CityId)
            {
                return Result.Failure(
                    new DomainError("TransportRequests.Locations.DistrictNotVerifiedOrMismatch", ErrorKind.Unprocessable));
            }
        }

        return Result.Success();
    }

    private static SavedLocationDto ToDto(ShipperSavedLocation x) => new(
        x.SavedLocationId,
        x.Label,
        x.FacilityName,
        x.LocationRole,
        x.IsFavorite,
        x.IsDefaultPickup,
        x.IsDefaultDropoff,
        x.RegionId,
        x.CityId,
        x.LogisticsHubId,
        x.LogisticsHubAccessPointId,
        x.DistrictId,
        x.CustomCityName,
        x.CustomDistrictName,
        x.Latitude,
        x.Longitude,
        x.CoordinatePrecision,
        x.AddressLine,
        x.LocationLandmarkNotes,
        x.ContactName,
        x.ContactPhone,
        x.OperatingHoursSummary,
        x.Is24Hours,
        x.AppointmentMode,
        x.GateInstructions,
        x.GateTags,
        x.UsageCount,
        x.LastUsedAtUtc,
        x.ConcurrencyVersion,
        x.CreatedAtUtc,
        x.UpdatedAtUtc,
        x.IsArchived);
}
