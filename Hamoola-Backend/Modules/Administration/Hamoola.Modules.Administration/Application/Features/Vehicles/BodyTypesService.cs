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

/// <summary>Manages Body Types CRUD (Flatbed, Reefer, Tipper, Tanker, etc.) and temperature flags.</summary>
internal sealed class BodyTypesService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<BodyTypeDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<BodyTypeDto>>.Failure(accessErr);
        }

        var items = await db.BodyTypes
            .AsNoTracking()
            .OrderBy(b => b.SortOrder)
            .ThenBy(b => b.NameAr)
            .Select(b => ToDto(b))
            .ToListAsync(ct);

        return Result<IReadOnlyList<BodyTypeDto>>.Success(items);
    }

    public async Task<Result<BodyTypeDto>> CreateAsync(BodyTypeUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<BodyTypeDto>.Failure(accessErr);
        }

        var (code, codeErr) = CargoCatalogSupport.ValidateCode(request.Code);
        if (codeErr is not null) return Result<BodyTypeDto>.Failure(codeErr);

        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.NameAr, request.NameEn, request.SortOrder, request.IconKey, requireIcon: true) is { } commonErr)
        {
            return Result<BodyTypeDto>.Failure(commonErr);
        }
        if (VehicleCatalogSupport.ValidateOptionalAssetUrl(request.ImageUrl) is { } imgErr)
        {
            return Result<BodyTypeDto>.Failure(imgErr);
        }

        if (await db.BodyTypes.AsNoTracking().AnyAsync(b => b.Code == code, ct))
        {
            return Result<BodyTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = BodyType.Create(
            code,
            request.NameAr,
            request.NameEn,
            request.RequiresTemperatureControl,
            request.IconKey,
            request.ImageUrl,
            request.SortOrder,
            nowUtc);

        db.BodyTypes.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.BodiesKey,
            nameof(BodyType),
            entity.BodyTypeId,
            "BODY_TYPE_CREATED",
            $"Created body type {entity.Code}",
            null,
            new { entity.Code, entity.RequiresTemperatureControl, entity.ImageUrl },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<BodyTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        return Result<BodyTypeDto>.Success(ToDto(entity));
    }

    public async Task<Result<BodyTypeDto>> UpdateAsync(Guid id, BodyTypeUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<BodyTypeDto>.Failure(accessErr);
        }

        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.NameAr, request.NameEn, request.SortOrder, request.IconKey, requireIcon: true) is { } commonErr)
        {
            return Result<BodyTypeDto>.Failure(commonErr);
        }
        if (VehicleCatalogSupport.ValidateOptionalAssetUrl(request.ImageUrl) is { } imgErr)
        {
            return Result<BodyTypeDto>.Failure(imgErr);
        }

        var entity = await db.BodyTypes.FirstOrDefaultAsync(b => b.BodyTypeId == id, ct);
        if (entity is null)
        {
            return Result<BodyTypeDto>.Failure(
                new DomainError("Administration.Vehicles.BodyNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<BodyTypeDto>.Failure(versionErr);
        }

        var previous = new { entity.NameAr, entity.NameEn, entity.RequiresTemperatureControl, entity.ImageUrl };
        var nowUtc = timeProvider.GetUtcNow();

        entity.Update(
            request.NameAr,
            request.NameEn,
            request.RequiresTemperatureControl,
            request.IconKey,
            request.ImageUrl,
            request.SortOrder,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.BodiesKey,
            nameof(BodyType),
            entity.BodyTypeId,
            "BODY_TYPE_UPDATED",
            $"Updated body type {entity.Code}",
            previous,
            new { entity.NameAr, entity.NameEn, entity.RequiresTemperatureControl, entity.ImageUrl },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<BodyTypeDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<BodyTypeDto>.Success(ToDto(entity));
    }

    public async Task<Result<bool>> ToggleActiveAsync(Guid id, CatalogToggleActiveRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.BodyTypes.FirstOrDefaultAsync(b => b.BodyTypeId == id, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.Vehicles.BodyNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<bool>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        entity.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.BodiesKey,
            nameof(BodyType),
            entity.BodyTypeId,
            request.IsActive ? "BODY_TYPE_ACTIVATED" : "BODY_TYPE_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} body type {entity.Code}",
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

        var rows = await db.BodyTypes.ToListAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();
        if (CargoCatalogSupport.ApplySequentialSortOrder(
                rows,
                request.OrderedIds,
                x => x.BodyTypeId,
                _ => false,
                (x, order, ts) => x.SetSortOrder(order, ts),
                nowUtc) is { } reorderErr)
        {
            return Result<bool>.Failure(reorderErr);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(VehicleCatalogSupport.BodiesKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    internal static BodyTypeDto ToDto(BodyType b) => new(
        b.BodyTypeId,
        b.Code,
        b.NameAr,
        b.NameEn,
        b.RequiresTemperatureControl,
        b.IconKey,
        b.ImageUrl,
        b.SortOrder,
        b.IsActive,
        b.RowVersion.ToString());
}
