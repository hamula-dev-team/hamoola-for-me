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

/// <summary>Manages Truck Types CRUD, payload constraints, axle limits, and version synchronization.</summary>
internal sealed class TruckTypesService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result<VehicleVersionsDto>> GetVersionsAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<VehicleVersionsDto>.Failure(accessErr);
        }

        var map = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => v.CatalogKey == VehicleCatalogSupport.PresetsKey
                     || v.CatalogKey == VehicleCatalogSupport.TrucksKey
                     || v.CatalogKey == VehicleCatalogSupport.BodiesKey
                     || v.CatalogKey == VehicleCatalogSupport.TrailersKey
                     || v.CatalogKey == VehicleCatalogSupport.HandlingKey)
            .ToDictionaryAsync(v => v.CatalogKey, v => v.CurrentVersion, ct);

        return Result<VehicleVersionsDto>.Success(new VehicleVersionsDto(
            Presets: map.GetValueOrDefault(VehicleCatalogSupport.PresetsKey, 1),
            Trucks: map.GetValueOrDefault(VehicleCatalogSupport.TrucksKey, 1),
            Bodies: map.GetValueOrDefault(VehicleCatalogSupport.BodiesKey, 1),
            Trailers: map.GetValueOrDefault(VehicleCatalogSupport.TrailersKey, 1),
            Handling: map.GetValueOrDefault(VehicleCatalogSupport.HandlingKey, 1)));
    }

    public async Task<Result<IReadOnlyList<TruckTypeDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<TruckTypeDto>>.Failure(accessErr);
        }

        var items = await db.TruckTypes
            .AsNoTracking()
            .OrderBy(t => t.SortOrder)
            .ThenBy(t => t.NameAr)
            .Select(t => ToDto(t))
            .ToListAsync(ct);

        return Result<IReadOnlyList<TruckTypeDto>>.Success(items);
    }

    public async Task<Result<TruckTypeDto>> CreateAsync(
        TruckTypeUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<TruckTypeDto>.Failure(accessErr);
        }

        var (code, codeErr) = CargoCatalogSupport.ValidateCode(request.Code);
        if (codeErr is not null) return Result<TruckTypeDto>.Failure(codeErr);

        if (ValidateFields(request, isProtectedOther: false) is { } err)
        {
            return Result<TruckTypeDto>.Failure(err);
        }

        if (await db.TruckTypes.AsNoTracking().AnyAsync(t => t.Code == code, ct))
        {
            return Result<TruckTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = TruckType.Create(
            code,
            request.NameAr,
            request.NameEn,
            request.StructuralCategory,
            request.DefaultMinPayloadTons,
            request.DefaultMaxPayloadTons,
            request.AxleCount,
            request.IconKey,
            request.ImageUrl,
            request.SortOrder,
            nowUtc);

        db.TruckTypes.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.TrucksKey,
            nameof(TruckType),
            entity.TruckTypeId,
            "TRUCK_TYPE_CREATED",
            $"Created truck type {entity.Code}",
            null,
            new { entity.Code, entity.StructuralCategory, entity.DefaultMinPayloadTons, entity.DefaultMaxPayloadTons },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<TruckTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        return Result<TruckTypeDto>.Success(ToDto(entity));
    }

    public async Task<Result<TruckTypeDto>> UpdateAsync(
        Guid id,
        TruckTypeUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<TruckTypeDto>.Failure(accessErr);
        }

        var entity = await db.TruckTypes.FirstOrDefaultAsync(t => t.TruckTypeId == id, ct);
        if (entity is null)
        {
            return Result<TruckTypeDto>.Failure(
                new DomainError("Administration.Vehicles.TruckNotFound", ErrorKind.NotFound));
        }

        if (ValidateFields(request, entity.IsProtectedOther) is { } err)
        {
            return Result<TruckTypeDto>.Failure(err);
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<TruckTypeDto>.Failure(versionErr);
        }

        var previous = new { entity.NameAr, entity.NameEn, entity.DefaultMinPayloadTons, entity.DefaultMaxPayloadTons, entity.ImageUrl };
        var nowUtc = timeProvider.GetUtcNow();

        entity.Update(
            request.NameAr,
            request.NameEn,
            request.StructuralCategory,
            request.DefaultMinPayloadTons,
            request.DefaultMaxPayloadTons,
            request.AxleCount,
            request.IconKey,
            request.ImageUrl,
            request.SortOrder,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.TrucksKey,
            nameof(TruckType),
            entity.TruckTypeId,
            "TRUCK_TYPE_UPDATED",
            $"Updated truck type {entity.Code}",
            previous,
            new { entity.NameAr, entity.NameEn, entity.DefaultMinPayloadTons, entity.DefaultMaxPayloadTons, entity.ImageUrl },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<TruckTypeDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<TruckTypeDto>.Success(ToDto(entity));
    }

    public async Task<Result<bool>> ToggleActiveAsync(Guid id, CatalogToggleActiveRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.TruckTypes.FirstOrDefaultAsync(t => t.TruckTypeId == id, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.Vehicles.TruckNotFound", ErrorKind.NotFound));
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
            VehicleCatalogSupport.TrucksKey,
            nameof(TruckType),
            entity.TruckTypeId,
            request.IsActive ? "TRUCK_TYPE_ACTIVATED" : "TRUCK_TYPE_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} truck type {entity.Code}",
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

        var rows = await db.TruckTypes.ToListAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();
        if (CargoCatalogSupport.ApplySequentialSortOrder(
                rows,
                request.OrderedIds,
                x => x.TruckTypeId,
                x => x.IsProtectedOther,
                (x, order, ts) => x.SetSortOrder(order, ts),
                nowUtc) is { } reorderErr)
        {
            return Result<bool>.Failure(reorderErr);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(VehicleCatalogSupport.TrucksKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    private static DomainError? ValidateFields(TruckTypeUpsertRequest request, bool isProtectedOther)
    {
        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.NameAr, request.NameEn, request.SortOrder, request.IconKey, requireIcon: true) is { } commonErr)
        {
            return commonErr;
        }
        var category = request.StructuralCategory.Trim();
        if (!isProtectedOther && category is not ("Rigid" or "Articulated"))
        {
            return new DomainError("Administration.Vehicles.InvalidStructuralCategory", ErrorKind.Validation);
        }
        if (request.DefaultMinPayloadTons < 0 || request.DefaultMaxPayloadTons < request.DefaultMinPayloadTons)
        {
            return new DomainError("Administration.Vehicles.InvalidPayloadRange", ErrorKind.Validation);
        }
        if (request.AxleCount is <= 0)
        {
            return new DomainError("Administration.Vehicles.InvalidAxleCount", ErrorKind.Validation);
        }
        return VehicleCatalogSupport.ValidateOptionalAssetUrl(request.ImageUrl);
    }

    internal static TruckTypeDto ToDto(TruckType t) => new(
        t.TruckTypeId,
        t.Code,
        t.NameAr,
        t.NameEn,
        t.StructuralCategory,
        t.RequiresCustomDescription,
        t.DefaultMinPayloadTons,
        t.DefaultMaxPayloadTons,
        t.AxleCount,
        t.IconKey ?? "truck_dyna",
        t.ImageUrl,
        t.SortOrder,
        t.IsActive,
        t.RowVersion.ToString());
}
