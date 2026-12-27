using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs;

/// <summary>Manages official sub-level <see cref="CargoItemType"/> entries under top-level cargo categories.</summary>
internal sealed class CargoItemTypesService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<CargoItemTypeDto>>> ListAsync(
        Guid? cargoCategoryId,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<CargoItemTypeDto>>.Failure(accessErr);
        }

        var query = db.CargoItemTypes.AsNoTracking();
        if (cargoCategoryId.HasValue)
        {
            query = query.Where(x => x.CargoCategoryId == cargoCategoryId.Value);
        }

        var items = await query
            .OrderBy(x => x.CargoCategoryId)
            .ThenBy(x => x.SortOrder)
            .ThenBy(x => x.NameAr)
            .Select(x => ToDto(x))
            .ToListAsync(ct);

        return Result<IReadOnlyList<CargoItemTypeDto>>.Success(items);
    }

    public async Task<Result<CargoItemTypeDto>> CreateAsync(
        CargoItemTypeUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CargoItemTypeDto>.Failure(accessErr);
        }

        return await CreateInternalAsync(request, ct);
    }

    internal async Task<Result<CargoItemTypeDto>> CreateInternalAsync(
        CargoItemTypeUpsertRequest request,
        CancellationToken ct,
        bool saveChanges = true)
    {
        var (code, codeErr) = CargoCatalogSupport.ValidateCode(request.Code);
        if (codeErr is not null) return Result<CargoItemTypeDto>.Failure(codeErr);

        if (CargoCatalogSupport.ValidateCommonUpsertFields(request.NameAr, request.NameEn, request.SortOrder) is { } err)
        {
            return Result<CargoItemTypeDto>.Failure(err);
        }

        var hsCode = string.IsNullOrWhiteSpace(request.HsCodePrefix) ? null : request.HsCodePrefix.Trim();
        if (hsCode is not null && !CargoItemType.HsCodePattern().IsMatch(hsCode))
        {
            return Result<CargoItemTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.InvalidHsCode", ErrorKind.Validation));
        }

        var categoryExists = await db.CargoCategories
            .AsNoTracking()
            .AnyAsync(c => c.CargoCategoryId == request.CargoCategoryId && !c.RequiresCustomDescription, ct);
        if (!categoryExists)
        {
            return Result<CargoItemTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.CargoNotFound", ErrorKind.Unprocessable));
        }

        if (await db.CargoItemTypes.AsNoTracking().AnyAsync(x => x.Code == code, ct))
        {
            return Result<CargoItemTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = CargoItemType.Create(
            request.CargoCategoryId,
            code,
            request.NameAr,
            request.NameEn,
            hsCode,
            request.AdvisoryNotesAr,
            request.AdvisoryNotesEn,
            request.VisibleToIndividualShipper,
            request.VisibleToCommercialShipper,
            request.IsRestrictedOrHazardous,
            request.RequiresSpecialHandlingNotice,
            request.SortOrder,
            nowUtc);

        db.CargoItemTypes.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.ItemTypesKey,
            nameof(CargoItemType),
            entity.CargoItemTypeId,
            "CARGO_ITEM_TYPE_CREATED",
            $"Created cargo item type {entity.Code}",
            previousState: null,
            newState: new
            {
                entity.CargoCategoryId,
                entity.Code,
                entity.NameAr,
                entity.NameEn,
                entity.HsCodePrefix,
                entity.VisibleToIndividualShipper,
                entity.VisibleToCommercialShipper,
                entity.IsRestrictedOrHazardous,
            },
            nowUtc,
            ct);

        if (saveChanges)
        {
            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
            {
                return Result<CargoItemTypeDto>.Failure(
                    new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
            }
        }

        return Result<CargoItemTypeDto>.Success(ToDto(entity));
    }

    public async Task<Result<CargoItemTypeDto>> UpdateAsync(
        Guid id,
        CargoItemTypeUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CargoItemTypeDto>.Failure(accessErr);
        }

        if (CargoCatalogSupport.ValidateCommonUpsertFields(request.NameAr, request.NameEn, request.SortOrder) is { } err)
        {
            return Result<CargoItemTypeDto>.Failure(err);
        }

        var hsCode = string.IsNullOrWhiteSpace(request.HsCodePrefix) ? null : request.HsCodePrefix.Trim();
        if (hsCode is not null && !CargoItemType.HsCodePattern().IsMatch(hsCode))
        {
            return Result<CargoItemTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.InvalidHsCode", ErrorKind.Validation));
        }

        var entity = await db.CargoItemTypes.FirstOrDefaultAsync(x => x.CargoItemTypeId == id, ct);
        if (entity is null)
        {
            return Result<CargoItemTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.ItemTypeNotFound", ErrorKind.NotFound));
        }

        var categoryExists = await db.CargoCategories
            .AsNoTracking()
            .AnyAsync(c => c.CargoCategoryId == request.CargoCategoryId && !c.RequiresCustomDescription, ct);
        if (!categoryExists)
        {
            return Result<CargoItemTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.CargoNotFound", ErrorKind.Unprocessable));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<CargoItemTypeDto>.Failure(versionErr);
        }

        var prev = new
        {
            entity.CargoCategoryId,
            entity.NameAr,
            entity.NameEn,
            entity.HsCodePrefix,
            entity.VisibleToIndividualShipper,
            entity.VisibleToCommercialShipper,
            entity.IsRestrictedOrHazardous,
            entity.RequiresSpecialHandlingNotice,
        };

        var nowUtc = timeProvider.GetUtcNow();
        entity.Update(
            request.CargoCategoryId,
            request.NameAr,
            request.NameEn,
            hsCode,
            request.AdvisoryNotesAr,
            request.AdvisoryNotesEn,
            request.VisibleToIndividualShipper,
            request.VisibleToCommercialShipper,
            request.IsRestrictedOrHazardous,
            request.RequiresSpecialHandlingNotice,
            request.SortOrder,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.ItemTypesKey,
            nameof(CargoItemType),
            entity.CargoItemTypeId,
            "CARGO_ITEM_TYPE_UPDATED",
            $"Updated cargo item type {entity.Code}",
            prev,
            new
            {
                entity.CargoCategoryId,
                entity.NameAr,
                entity.NameEn,
                entity.HsCodePrefix,
                entity.VisibleToIndividualShipper,
                entity.VisibleToCommercialShipper,
                entity.IsRestrictedOrHazardous,
                entity.RequiresSpecialHandlingNotice,
            },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<CargoItemTypeDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<CargoItemTypeDto>.Success(ToDto(entity));
    }

    public async Task<Result<bool>> ToggleActiveAsync(
        Guid id,
        CatalogToggleActiveRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.CargoItemTypes.FirstOrDefaultAsync(x => x.CargoItemTypeId == id, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.ItemTypeNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<bool>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        entity.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.ItemTypesKey,
            nameof(CargoItemType),
            entity.CargoItemTypeId,
            request.IsActive ? "CARGO_ITEM_TYPE_ACTIVATED" : "CARGO_ITEM_TYPE_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} cargo item type {entity.Code}",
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

        var ids = request.OrderedIds.ToHashSet();
        var rows = await db.CargoItemTypes.Where(x => ids.Contains(x.CargoItemTypeId)).ToListAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();
        if (CargoCatalogSupport.ApplySequentialSortOrder(
                rows,
                request.OrderedIds,
                x => x.CargoItemTypeId,
                _ => false,
                (x, order, ts) => x.SetSortOrder(order, ts),
                nowUtc) is { } reorderErr)
        {
            return Result<bool>.Failure(reorderErr);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(CargoCatalogSupport.ItemTypesKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    internal static CargoItemTypeDto ToDto(CargoItemType x) => new(
        x.CargoItemTypeId,
        x.CargoCategoryId,
        x.Code,
        x.NameAr,
        x.NameEn,
        x.HsCodePrefix,
        x.AdvisoryNotesAr,
        x.AdvisoryNotesEn,
        x.VisibleToIndividualShipper,
        x.VisibleToCommercialShipper,
        x.IsRestrictedOrHazardous,
        x.RequiresSpecialHandlingNotice,
        x.SortOrder,
        x.IsActive,
        x.RowVersion.ToString());
}
