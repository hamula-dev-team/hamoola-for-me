using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Vehicles.Contracts;
using Hamoola.Modules.Administration.Application.Features.Vehicles.Shared;
using Hamoola.Modules.Administration.Domain.Vehicles;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Vehicles;

/// <summary>Manages Handling Requirements CRUD, OTHER/last-individual guards, and BodyType compatibility links.</summary>
internal sealed class HandlingRequirementsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<HandlingRequirementDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<HandlingRequirementDto>>.Failure(accessErr);
        }

        var rows = await db.HandlingRequirements
            .AsNoTracking()
            .OrderBy(r => r.SortOrder)
            .ThenBy(r => r.NameAr)
            .ToListAsync(ct);

        var links = await db.HandlingRequirementBodyTypes
            .AsNoTracking()
            .ToListAsync(ct);

        var trailerLinks = await db.HandlingRequirementTrailerTypes
            .AsNoTracking()
            .ToListAsync(ct);

        var bodyMap = links
            .GroupBy(x => x.RequirementId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var trailerMap = trailerLinks
            .GroupBy(x => x.RequirementId)
            .ToDictionary(g => g.Key, g => g.ToList());

        return Result<IReadOnlyList<HandlingRequirementDto>>.Success(
            rows.Select(r =>
            {
                var bList = bodyMap.GetValueOrDefault(r.RequirementId, []);
                var tList = trailerMap.GetValueOrDefault(r.RequirementId, []);
                return ToDto(
                    r,
                    bList.Select(x => x.BodyTypeId).ToList(),
                    tList.Select(x => x.TrailerTypeId).ToList(),
                    bList.Where(x => x.IsMandatoryDefault).Select(x => x.BodyTypeId).ToList(),
                    tList.Where(x => x.IsMandatoryDefault).Select(x => x.TrailerTypeId).ToList());
            }).ToList());
    }

    public async Task<Result<HandlingRequirementDto>> CreateAsync(
        HandlingRequirementUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<HandlingRequirementDto>.Failure(accessErr);
        }

        var (code, codeErr) = CargoCatalogSupport.ValidateCode(request.Code);
        if (codeErr is not null) return Result<HandlingRequirementDto>.Failure(codeErr);

        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.NameAr, request.NameEn, request.SortOrder, request.IconKey, requireIcon: true) is { } err)
        {
            return Result<HandlingRequirementDto>.Failure(err);
        }

        if (await db.HandlingRequirements.AsNoTracking().AnyAsync(r => r.Code == code, ct))
        {
            return Result<HandlingRequirementDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        var bodyIds = request.AppliesToAllVehicles
            ? []
            : (request.CompatibleBodyTypeIds ?? []).Distinct().ToList();
        var trailerIds = request.AppliesToAllVehicles
            ? []
            : (request.CompatibleTrailerTypeIds ?? []).Distinct().ToList();
        var mandatoryBodyIds = request.AppliesToAllVehicles
            ? []
            : (request.MandatoryBodyTypeIds ?? []).Distinct().Intersect(bodyIds).ToList();
        var mandatoryTrailerIds = request.AppliesToAllVehicles
            ? []
            : (request.MandatoryTrailerTypeIds ?? []).Distinct().Intersect(trailerIds).ToList();

        if (!request.AppliesToAllVehicles && bodyIds.Count == 0 && trailerIds.Count == 0)
        {
            return Result<HandlingRequirementDto>.Failure(
                new DomainError("Administration.Vehicles.HandlingTargetRequired", ErrorKind.Validation));
        }

        if (await ValidateBodyLinksAsync(bodyIds, ct) is { } bodyErr)
        {
            return Result<HandlingRequirementDto>.Failure(bodyErr);
        }

        if (await ValidateTrailerLinksAsync(trailerIds, ct) is { } trailerErr)
        {
            return Result<HandlingRequirementDto>.Failure(trailerErr);
        }

        var mandatoryBodySet = mandatoryBodyIds.ToHashSet();
        var mandatoryTrailerSet = mandatoryTrailerIds.ToHashSet();

        var nowUtc = timeProvider.GetUtcNow();
        var entity = HandlingRequirement.Create(
            code,
            request.NameAr,
            request.NameEn,
            request.AppliesToAllVehicles,
            request.VisibleToIndividualShipper,
            request.IconKey,
            request.SortOrder,
            nowUtc);

        db.HandlingRequirements.Add(entity);
        foreach (var bodyId in bodyIds)
        {
            db.HandlingRequirementBodyTypes.Add(
                HandlingRequirementBodyType.Create(entity.RequirementId, bodyId, nowUtc, mandatoryBodySet.Contains(bodyId)));
        }
        foreach (var trailerId in trailerIds)
        {
            db.HandlingRequirementTrailerTypes.Add(
                HandlingRequirementTrailerType.Create(entity.RequirementId, trailerId, nowUtc, mandatoryTrailerSet.Contains(trailerId)));
        }

        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.HandlingKey,
            nameof(HandlingRequirement),
            entity.RequirementId,
            "HANDLING_REQUIREMENT_CREATED",
            $"Created handling requirement {entity.Code}",
            null,
            new { entity.Code, entity.AppliesToAllVehicles, BodyLinksCount = bodyIds.Count, TrailerLinksCount = trailerIds.Count },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<HandlingRequirementDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        return Result<HandlingRequirementDto>.Success(ToDto(entity, bodyIds, trailerIds, mandatoryBodyIds, mandatoryTrailerIds));
    }

    public async Task<Result<HandlingRequirementDto>> UpdateAsync(
        Guid id,
        HandlingRequirementUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<HandlingRequirementDto>.Failure(accessErr);
        }

        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.NameAr, request.NameEn, request.SortOrder, request.IconKey, requireIcon: true) is { } err)
        {
            return Result<HandlingRequirementDto>.Failure(err);
        }

        var entity = await db.HandlingRequirements.FirstOrDefaultAsync(r => r.RequirementId == id, ct);
        if (entity is null)
        {
            return Result<HandlingRequirementDto>.Failure(
                new DomainError("Administration.Vehicles.HandlingNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<HandlingRequirementDto>.Failure(versionErr);
        }

        var bodyIds = (request.AppliesToAllVehicles || entity.IsProtectedOther)
            ? []
            : (request.CompatibleBodyTypeIds ?? []).Distinct().ToList();
        var trailerIds = (request.AppliesToAllVehicles || entity.IsProtectedOther)
            ? []
            : (request.CompatibleTrailerTypeIds ?? []).Distinct().ToList();
        var mandatoryBodyIds = (request.AppliesToAllVehicles || entity.IsProtectedOther)
            ? []
            : (request.MandatoryBodyTypeIds ?? []).Distinct().Intersect(bodyIds).ToList();
        var mandatoryTrailerIds = (request.AppliesToAllVehicles || entity.IsProtectedOther)
            ? []
            : (request.MandatoryTrailerTypeIds ?? []).Distinct().Intersect(trailerIds).ToList();

        if (!entity.IsProtectedOther && !request.AppliesToAllVehicles && bodyIds.Count == 0 && trailerIds.Count == 0)
        {
            return Result<HandlingRequirementDto>.Failure(
                new DomainError("Administration.Vehicles.HandlingTargetRequired", ErrorKind.Validation));
        }

        if (await ValidateBodyLinksAsync(bodyIds, ct) is { } bodyErr)
        {
            return Result<HandlingRequirementDto>.Failure(bodyErr);
        }

        if (await ValidateTrailerLinksAsync(trailerIds, ct) is { } trailerErr)
        {
            return Result<HandlingRequirementDto>.Failure(trailerErr);
        }

        var mandatoryBodySet = mandatoryBodyIds.ToHashSet();
        var mandatoryTrailerSet = mandatoryTrailerIds.ToHashSet();

        var nowUtc = timeProvider.GetUtcNow();
        var previous = new { entity.NameAr, entity.NameEn, entity.AppliesToAllVehicles, entity.VisibleToIndividualShipper };

        entity.Update(
            request.NameAr,
            request.NameEn,
            request.AppliesToAllVehicles,
            request.VisibleToIndividualShipper,
            request.IconKey,
            request.SortOrder,
            nowUtc);

        var existingLinks = await db.HandlingRequirementBodyTypes
            .Where(x => x.RequirementId == id)
            .ToListAsync(ct);

        var existingSet = existingLinks.Select(x => x.BodyTypeId).ToHashSet();
        var desiredSet = bodyIds.ToHashSet();

        foreach (var stale in existingLinks.Where(x => !desiredSet.Contains(x.BodyTypeId)))
        {
            db.HandlingRequirementBodyTypes.Remove(stale);
        }
        foreach (var existing in existingLinks.Where(x => desiredSet.Contains(x.BodyTypeId)))
        {
            existing.SetMandatoryDefault(mandatoryBodySet.Contains(existing.BodyTypeId));
        }
        foreach (var addId in desiredSet.Where(x => !existingSet.Contains(x)))
        {
            db.HandlingRequirementBodyTypes.Add(
                HandlingRequirementBodyType.Create(id, addId, nowUtc, mandatoryBodySet.Contains(addId)));
        }

        var existingTrailerLinks = await db.HandlingRequirementTrailerTypes
            .Where(x => x.RequirementId == id)
            .ToListAsync(ct);

        var existingTrailerSet = existingTrailerLinks.Select(x => x.TrailerTypeId).ToHashSet();
        var desiredTrailerSet = trailerIds.ToHashSet();

        foreach (var stale in existingTrailerLinks.Where(x => !desiredTrailerSet.Contains(x.TrailerTypeId)))
        {
            db.HandlingRequirementTrailerTypes.Remove(stale);
        }
        foreach (var existing in existingTrailerLinks.Where(x => desiredTrailerSet.Contains(x.TrailerTypeId)))
        {
            existing.SetMandatoryDefault(mandatoryTrailerSet.Contains(existing.TrailerTypeId));
        }
        foreach (var addId in desiredTrailerSet.Where(x => !existingTrailerSet.Contains(x)))
        {
            db.HandlingRequirementTrailerTypes.Add(
                HandlingRequirementTrailerType.Create(id, addId, nowUtc, mandatoryTrailerSet.Contains(addId)));
        }

        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.HandlingKey,
            nameof(HandlingRequirement),
            entity.RequirementId,
            "HANDLING_REQUIREMENT_UPDATED",
            $"Updated handling requirement {entity.Code}",
            previous,
            new { entity.NameAr, entity.NameEn, entity.AppliesToAllVehicles, BodyLinksCount = bodyIds.Count, TrailerLinksCount = trailerIds.Count },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<HandlingRequirementDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<HandlingRequirementDto>.Success(ToDto(entity, bodyIds, trailerIds, mandatoryBodyIds, mandatoryTrailerIds));
    }

    public async Task<Result<bool>> ToggleActiveAsync(Guid id, CatalogToggleActiveRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.HandlingRequirements.FirstOrDefaultAsync(r => r.RequirementId == id, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.Vehicles.HandlingNotFound", ErrorKind.NotFound));
        }

        if (!request.IsActive && entity.IsProtectedOther)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.ProtectedOtherLocked", ErrorKind.Unprocessable));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<bool>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        entity.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.HandlingKey,
            nameof(HandlingRequirement),
            entity.RequirementId,
            request.IsActive ? "HANDLING_REQUIREMENT_ACTIVATED" : "HANDLING_REQUIREMENT_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} handling requirement {entity.Code}",
            null,
            new { entity.Code, entity.IsActive },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<bool>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<bool>.Success(true);
    }

    public async Task<Result<bool>> ReorderAsync(CatalogReorderRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var rows = await db.HandlingRequirements.ToListAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();
        if (CargoCatalogSupport.ApplySequentialSortOrder(
                rows,
                request.OrderedIds,
                x => x.RequirementId,
                x => x.IsProtectedOther,
                (x, order, ts) => x.SetSortOrder(order, ts),
                nowUtc) is { } reorderErr)
        {
            return Result<bool>.Failure(reorderErr);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(VehicleCatalogSupport.HandlingKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    private async Task<DomainError?> ValidateBodyLinksAsync(IReadOnlyList<Guid> bodyIds, CancellationToken ct)
    {
        if (bodyIds.Count == 0) return null;

        var count = await db.BodyTypes
            .AsNoTracking()
            .CountAsync(b => bodyIds.Contains(b.BodyTypeId), ct);

        return count == bodyIds.Count
            ? null
            : new DomainError("Administration.Vehicles.BodyNotFound", ErrorKind.NotFound);
    }

    private async Task<DomainError?> ValidateTrailerLinksAsync(IReadOnlyList<Guid> trailerIds, CancellationToken ct)
    {
        if (trailerIds.Count == 0) return null;

        var count = await db.TrailerTypes
            .AsNoTracking()
            .CountAsync(t => trailerIds.Contains(t.TrailerTypeId), ct);

        return count == trailerIds.Count
            ? null
            : new DomainError("Administration.Vehicles.TrailerNotFound", ErrorKind.NotFound);
    }

    internal static HandlingRequirementDto ToDto(
        HandlingRequirement r,
        IReadOnlyList<Guid> bodyIds,
        IReadOnlyList<Guid>? trailerIds = null,
        IReadOnlyList<Guid>? mandatoryBodyIds = null,
        IReadOnlyList<Guid>? mandatoryTrailerIds = null) => new(
        r.RequirementId,
        r.Code,
        r.NameAr,
        r.NameEn,
        r.AppliesToAllVehicles,
        r.RequiresCustomDescription,
        r.VisibleToIndividualShipper,
        bodyIds,
        r.IconKey,
        r.SortOrder,
        r.IsActive,
        r.RowVersion.ToString(),
        trailerIds ?? [],
        mandatoryBodyIds ?? [],
        mandatoryTrailerIds ?? []);
}
