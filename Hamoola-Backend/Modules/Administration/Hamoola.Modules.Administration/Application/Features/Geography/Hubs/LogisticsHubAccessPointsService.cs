using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Hubs;

/// <summary>Manages physical access points / gates (1:N) for shared public Logistics Hubs.</summary>
internal sealed class LogisticsHubAccessPointsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public const string CatalogKey = "LOGISTICS_HUB_ACCESS_POINTS";

    public static readonly string[] AllowedKinds =
        ["MainGate", "CargoGate", "CustomsGate", "ReceivingDock", "Other"];

    public async Task<Result<IReadOnlyList<LogisticsHubAccessPointDto>>> ListByHubAsync(
        Guid hubId,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<LogisticsHubAccessPointDto>>.Failure(accessErr);
        }

        var hubExists = await db.LogisticsHubs.AsNoTracking().AnyAsync(h => h.HubId == hubId, ct);
        if (!hubExists)
        {
            return Result<IReadOnlyList<LogisticsHubAccessPointDto>>.Failure(
                new DomainError("Administration.Geography.Hubs.NotFound", ErrorKind.NotFound));
        }

        var items = await db.LogisticsHubAccessPoints
            .AsNoTracking()
            .Where(a => a.HubId == hubId)
            .OrderByDescending(a => a.IsPrimary && a.IsActive)
            .ThenBy(a => a.SortOrder)
            .ThenBy(a => a.NameAr)
            .Select(a => ToDto(a))
            .ToListAsync(ct);

        return Result<IReadOnlyList<LogisticsHubAccessPointDto>>.Success(items);
    }

    public async Task<Result<LogisticsHubAccessPointDto>> CreateAsync(
        Guid hubId,
        LogisticsHubAccessPointUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(validationErr);
        }

        var hubExists = await db.LogisticsHubs.AsNoTracking().AnyAsync(h => h.HubId == hubId, ct);
        if (!hubExists)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(
                new DomainError("Administration.Geography.Hubs.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var verificationStatus = string.IsNullOrWhiteSpace(request.VerificationStatus)
            ? "NeedsReview"
            : request.VerificationStatus.Trim();

        if (request.IsPrimary)
        {
            var existingPrimaries = await db.LogisticsHubAccessPoints
                .Where(a => a.HubId == hubId && a.IsPrimary && a.IsActive)
                .ToListAsync(ct);
            foreach (var oldPrimary in existingPrimaries)
            {
                oldPrimary.SetPrimary(false, nowUtc);
            }
        }

        var entity = LogisticsHubAccessPoint.Create(
            hubId,
            request.AccessPointKind,
            request.NameAr,
            request.NameEn,
            request.Latitude,
            request.Longitude,
            request.IsPrimary,
            request.TruckAccessNotes,
            request.SortOrder,
            nowUtc,
            verificationStatus,
            request.VerificationNotes);

        db.LogisticsHubAccessPoints.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "LogisticsHubAccessPoint",
            entity.AccessPointId,
            "LOGISTICS_HUB_ACCESS_POINT_CREATED",
            $"Created access point {entity.NameEn} ({entity.AccessPointKind}) for hub {hubId}",
            previousState: null,
            newState: new
            {
                entity.HubId,
                entity.AccessPointKind,
                entity.NameAr,
                entity.NameEn,
                entity.Latitude,
                entity.Longitude,
                entity.IsPrimary,
                entity.VerificationStatus,
            },
            nowUtc,
            ct);

        await db.SaveChangesAsync(ct);
        return Result<LogisticsHubAccessPointDto>.Success(ToDto(entity));
    }

    public async Task<Result<LogisticsHubAccessPointDto>> UpdateAsync(
        Guid hubId,
        Guid accessPointId,
        LogisticsHubAccessPointUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(validationErr);
        }

        var entity = await db.LogisticsHubAccessPoints
            .FirstOrDefaultAsync(a => a.AccessPointId == accessPointId && a.HubId == hubId, ct);
        if (entity is null)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(
                new DomainError("Administration.Geography.AccessPoints.NotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        if (request.IsPrimary && entity.IsActive)
        {
            var otherPrimaries = await db.LogisticsHubAccessPoints
                .Where(a => a.HubId == hubId && a.AccessPointId != accessPointId && a.IsPrimary && a.IsActive)
                .ToListAsync(ct);
            foreach (var oldPrimary in otherPrimaries)
            {
                oldPrimary.SetPrimary(false, nowUtc);
            }
        }

        var previous = new
        {
            entity.AccessPointKind,
            entity.NameAr,
            entity.NameEn,
            entity.Latitude,
            entity.Longitude,
            entity.IsPrimary,
            entity.VerificationStatus,
        };

        entity.Update(
            request.AccessPointKind,
            request.NameAr,
            request.NameEn,
            request.Latitude,
            request.Longitude,
            request.IsPrimary && entity.IsActive,
            request.TruckAccessNotes,
            request.SortOrder,
            nowUtc,
            request.VerificationStatus,
            request.VerificationNotes);

        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "LogisticsHubAccessPoint",
            entity.AccessPointId,
            "LOGISTICS_HUB_ACCESS_POINT_UPDATED",
            $"Updated access point {entity.NameEn}",
            previous,
            new
            {
                entity.AccessPointKind,
                entity.NameAr,
                entity.NameEn,
                entity.Latitude,
                entity.Longitude,
                entity.IsPrimary,
                entity.VerificationStatus,
            },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<LogisticsHubAccessPointDto>.Success(ToDto(entity));
    }

    public async Task<Result<LogisticsHubAccessPointDto>> SetPrimaryAsync(
        Guid hubId,
        Guid accessPointId,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(accessErr);
        }

        var entity = await db.LogisticsHubAccessPoints
            .FirstOrDefaultAsync(a => a.AccessPointId == accessPointId && a.HubId == hubId, ct);
        if (entity is null)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(
                new DomainError("Administration.Geography.AccessPoints.NotFound", ErrorKind.NotFound));
        }

        if (!entity.IsActive)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(
                new DomainError("Administration.Geography.AccessPoints.InactiveCannotBePrimary", ErrorKind.Unprocessable));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var others = await db.LogisticsHubAccessPoints
            .Where(a => a.HubId == hubId && a.AccessPointId != accessPointId && a.IsPrimary && a.IsActive)
            .ToListAsync(ct);
        foreach (var other in others)
        {
            other.SetPrimary(false, nowUtc);
        }

        entity.SetPrimary(true, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "LogisticsHubAccessPoint",
            entity.AccessPointId,
            "LOGISTICS_HUB_ACCESS_POINT_SET_PRIMARY",
            $"Set {entity.NameEn} as primary access point for hub {hubId}",
            previousState: null,
            newState: new { entity.IsPrimary },
            nowUtc,
            ct);

        await db.SaveChangesAsync(ct);
        return Result<LogisticsHubAccessPointDto>.Success(ToDto(entity));
    }

    public async Task<Result<LogisticsHubAccessPointDto>> SetActiveAsync(
        Guid hubId,
        Guid accessPointId,
        ToggleGeographyActiveRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(accessErr);
        }

        var entity = await db.LogisticsHubAccessPoints
            .FirstOrDefaultAsync(a => a.AccessPointId == accessPointId && a.HubId == hubId, ct);
        if (entity is null)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(
                new DomainError("Administration.Geography.AccessPoints.NotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var prev = entity.IsActive;
        entity.SetActive(request.IsActive, nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "LogisticsHubAccessPoint",
            entity.AccessPointId,
            request.IsActive ? "LOGISTICS_HUB_ACCESS_POINT_ACTIVATED" : "LOGISTICS_HUB_ACCESS_POINT_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} access point {entity.NameEn}",
            new { IsActive = prev },
            new { entity.IsActive, entity.IsPrimary },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<LogisticsHubAccessPointDto>.Success(ToDto(entity));
    }

    public async Task<Result<LogisticsHubAccessPointDto>> VerifyAsync(
        Guid hubId,
        Guid accessPointId,
        VerifyGeographyEntityRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(accessErr);
        }

        var status = request.VerificationStatus?.Trim() ?? string.Empty;
        if (status is not ("Verified" or "NeedsReview" or "Draft"))
        {
            return Result<LogisticsHubAccessPointDto>.Failure(
                new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation));
        }

        var entity = await db.LogisticsHubAccessPoints
            .FirstOrDefaultAsync(a => a.AccessPointId == accessPointId && a.HubId == hubId, ct);
        if (entity is null)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(
                new DomainError("Administration.Geography.AccessPoints.NotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var prev = entity.VerificationStatus;
        entity.SetVerification(status, request.VerificationNotes, nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "LogisticsHubAccessPoint",
            entity.AccessPointId,
            "LOGISTICS_HUB_ACCESS_POINT_VERIFIED",
            $"Set verification status of access point {entity.NameEn} to {status}",
            new { VerificationStatus = prev },
            new { entity.VerificationStatus, entity.VerificationNotes },
            nowUtc,
            ct,
            request.VerificationNotes);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<LogisticsHubAccessPointDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<LogisticsHubAccessPointDto>.Success(ToDto(entity));
    }

    private static DomainError? ValidateInput(LogisticsHubAccessPointUpsertRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.NameAr) || string.IsNullOrWhiteSpace(request.NameEn))
        {
            return new DomainError("Administration.Geography.Cities.RequiredNames", ErrorKind.Unprocessable);
        }

        if (string.IsNullOrWhiteSpace(request.AccessPointKind) || !AllowedKinds.Contains(request.AccessPointKind.Trim()))
        {
            return new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation);
        }

        if (request.Latitude is < -90m or > 90m || request.Longitude is < -180m or > 180m)
        {
            return new DomainError("Administration.Geography.Cities.InvalidCoordinates", ErrorKind.Unprocessable);
        }

        if (!string.IsNullOrWhiteSpace(request.VerificationStatus)
            && request.VerificationStatus.Trim() is not ("Draft" or "NeedsReview" or "Verified"))
        {
            return new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation);
        }

        return null;
    }

    private static LogisticsHubAccessPointDto ToDto(LogisticsHubAccessPoint a) => new(
        a.AccessPointId,
        a.HubId,
        a.AccessPointKind,
        a.NameAr,
        a.NameEn,
        a.Latitude,
        a.Longitude,
        a.IsPrimary,
        a.TruckAccessNotes,
        a.SortOrder,
        a.IsActive,
        a.VerificationStatus,
        a.VerificationNotes,
        a.RowVersion.ToString());
}
