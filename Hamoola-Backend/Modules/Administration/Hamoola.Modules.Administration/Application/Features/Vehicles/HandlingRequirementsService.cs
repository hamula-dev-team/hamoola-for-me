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

        var map = links
            .GroupBy(x => x.RequirementId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<Guid>)g.Select(x => x.BodyTypeId).ToList());

        return Result<IReadOnlyList<HandlingRequirementDto>>.Success(
            rows.Select(r => ToDto(r, map.GetValueOrDefault(r.RequirementId, []))).ToList());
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
            : request.CompatibleBodyTypeIds.Distinct().ToList();

        if (await ValidateBodyLinksAsync(bodyIds, ct) is { } bodyErr)
        {
            return Result<HandlingRequirementDto>.Failure(bodyErr);
        }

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
                HandlingRequirementBodyType.Create(entity.RequirementId, bodyId, nowUtc));
        }

        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.HandlingKey,
            nameof(HandlingRequirement),
            entity.RequirementId,
            "HANDLING_REQUIREMENT_CREATED",
            $"Created handling requirement {entity.Code}",
            null,
            new { entity.Code, entity.AppliesToAllVehicles, BodyLinksCount = bodyIds.Count },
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

        return Result<HandlingRequirementDto>.Success(ToDto(entity, bodyIds));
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

        var bodyIds = request.AppliesToAllVehicles
            ? []
            : request.CompatibleBodyTypeIds.Distinct().ToList();

        if (await ValidateBodyLinksAsync(bodyIds, ct) is { } bodyErr)
        {
            return Result<HandlingRequirementDto>.Failure(bodyErr);
        }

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
        foreach (var addId in desiredSet.Where(x => !existingSet.Contains(x)))
        {
            db.HandlingRequirementBodyTypes.Add(
                HandlingRequirementBodyType.Create(id, addId, nowUtc));
        }

        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.HandlingKey,
            nameof(HandlingRequirement),
            entity.RequirementId,
            "HANDLING_REQUIREMENT_UPDATED",
            $"Updated handling requirement {entity.Code}",
            previous,
            new { entity.NameAr, entity.NameEn, entity.AppliesToAllVehicles, BodyLinksCount = bodyIds.Count },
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

        return Result<HandlingRequirementDto>.Success(ToDto(entity, bodyIds));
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

    internal static HandlingRequirementDto ToDto(HandlingRequirement r, IReadOnlyList<Guid> bodyIds) => new(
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
        r.RowVersion.ToString());
}
