using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs;

/// <summary>Manages Cargo Categories CRUD, safety flags, visibility guards, and version synchronization.</summary>
internal sealed class CargoCategoriesService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result<CargoCatalogVersionsDto>> GetVersionsAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CargoCatalogVersionsDto>.Failure(accessErr);
        }

        var map = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => v.CatalogKey == CargoCatalogSupport.CargoKey
                     || v.CatalogKey == CargoCatalogSupport.ItemTypesKey
                     || v.CatalogKey == CargoCatalogSupport.UnitsKey
                     || v.CatalogKey == CargoCatalogSupport.PackagingKey
                     || v.CatalogKey == CargoCatalogSupport.DocumentsKey)
            .ToDictionaryAsync(v => v.CatalogKey, v => v.CurrentVersion, ct);

        return Result<CargoCatalogVersionsDto>.Success(new CargoCatalogVersionsDto(
            CargoCategories: map.GetValueOrDefault(CargoCatalogSupport.CargoKey, 1),
            MeasurementUnits: map.GetValueOrDefault(CargoCatalogSupport.UnitsKey, 1),
            PackagingUnits: map.GetValueOrDefault(CargoCatalogSupport.PackagingKey, 1),
            DocumentTypes: map.GetValueOrDefault(CargoCatalogSupport.DocumentsKey, 1),
            CargoItemTypes: map.GetValueOrDefault(CargoCatalogSupport.ItemTypesKey, 1)));
    }

    public async Task<Result<IReadOnlyList<CargoCategoryDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<CargoCategoryDto>>.Failure(accessErr);
        }

        var items = await db.CargoCategories
            .AsNoTracking()
            .OrderBy(c => c.SortOrder)
            .ThenBy(c => c.NameAr)
            .Select(c => ToDto(c))
            .ToListAsync(ct);

        return Result<IReadOnlyList<CargoCategoryDto>>.Success(items);
    }

    public async Task<Result<CargoCategoryDto>> CreateAsync(
        CargoCategoryUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CargoCategoryDto>.Failure(accessErr);
        }

        var (code, codeErr) = CargoCatalogSupport.ValidateCode(request.Code);
        if (codeErr is not null) return Result<CargoCategoryDto>.Failure(codeErr);

        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.NameAr, request.NameEn, request.SortOrder, request.IconKey, requireIcon: true) is { } err)
        {
            return Result<CargoCategoryDto>.Failure(err);
        }

        if (await db.CargoCategories.AsNoTracking().AnyAsync(c => c.Code == code, ct))
        {
            return Result<CargoCategoryDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = CargoCategory.Create(
            code,
            request.NameAr,
            request.NameEn,
            request.IconKey,
            request.VisibleToIndividualShipper,
            request.IsRestrictedOrHazardous,
            request.IsPhotoRequired,
            request.SortOrder,
            nowUtc,
            request.VisibleToCommercialShipper ?? true,
            request.VisibleToTransportPartner ?? true);

        db.CargoCategories.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.CargoKey,
            nameof(CargoCategory),
            entity.CargoCategoryId,
            "CARGO_CATEGORY_CREATED",
            $"Created cargo category {entity.Code}",
            previousState: null,
            newState: new { entity.Code, entity.NameAr, entity.NameEn, entity.IconKey },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<CargoCategoryDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        return Result<CargoCategoryDto>.Success(ToDto(entity));
    }

    public async Task<Result<CargoCategoryDto>> UpdateAsync(
        Guid id,
        CargoCategoryUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CargoCategoryDto>.Failure(accessErr);
        }

        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.NameAr, request.NameEn, request.SortOrder, request.IconKey, requireIcon: true) is { } err)
        {
            return Result<CargoCategoryDto>.Failure(err);
        }

        var entity = await db.CargoCategories.FirstOrDefaultAsync(c => c.CargoCategoryId == id, ct);
        if (entity is null)
        {
            return Result<CargoCategoryDto>.Failure(
                new DomainError("Administration.CargoCatalogs.CargoNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<CargoCategoryDto>.Failure(versionErr);
        }

        if (!entity.RequiresCustomDescription && entity.VisibleToIndividualShipper && !request.VisibleToIndividualShipper && entity.IsActive)
        {
            var otherIndividualCount = await db.CargoCategories
                .AsNoTracking()
                .CountAsync(c => c.CargoCategoryId != id && c.IsActive && c.VisibleToIndividualShipper, ct);
            if (otherIndividualCount == 0)
            {
                return Result<CargoCategoryDto>.Failure(
                    new DomainError("Administration.CargoCatalogs.LastIndividualProtected", ErrorKind.Unprocessable));
            }
        }

        var previous = new { entity.NameAr, entity.NameEn, entity.IconKey, entity.VisibleToIndividualShipper, entity.IsPhotoRequired, entity.IsRestrictedOrHazardous };
        var nowUtc = timeProvider.GetUtcNow();

        entity.Update(
            request.NameAr,
            request.NameEn,
            request.IconKey,
            request.VisibleToIndividualShipper,
            request.IsRestrictedOrHazardous,
            request.IsPhotoRequired,
            entity.RequiresCustomDescription ? 999 : request.SortOrder,
            nowUtc,
            request.VisibleToCommercialShipper,
            request.VisibleToTransportPartner);

        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.CargoKey,
            nameof(CargoCategory),
            entity.CargoCategoryId,
            "CARGO_CATEGORY_UPDATED",
            $"Updated cargo category {entity.Code}",
            previous,
            new { entity.NameAr, entity.NameEn, entity.IconKey, entity.VisibleToIndividualShipper },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<CargoCategoryDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<CargoCategoryDto>.Success(ToDto(entity));
    }

    public async Task<Result<bool>> ToggleActiveAsync(Guid id, CatalogToggleActiveRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.CargoCategories.FirstOrDefaultAsync(c => c.CargoCategoryId == id, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.CargoNotFound", ErrorKind.NotFound));
        }

        if (!request.IsActive && entity.RequiresCustomDescription)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.ProtectedOtherLocked", ErrorKind.Unprocessable));
        }

        if (!request.IsActive && entity.VisibleToIndividualShipper)
        {
            var otherIndividualCount = await db.CargoCategories
                .AsNoTracking()
                .CountAsync(c => c.CargoCategoryId != id && c.IsActive && c.VisibleToIndividualShipper, ct);
            if (otherIndividualCount == 0)
            {
                return Result<bool>.Failure(
                    new DomainError("Administration.CargoCatalogs.LastIndividualProtected", ErrorKind.Unprocessable));
            }
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<bool>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        entity.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.CargoKey,
            nameof(CargoCategory),
            entity.CargoCategoryId,
            request.IsActive ? "CARGO_CATEGORY_ACTIVATED" : "CARGO_CATEGORY_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} cargo category {entity.Code}",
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

        var rows = await db.CargoCategories.ToListAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();
        if (CargoCatalogSupport.ApplySequentialSortOrder(
                rows,
                request.OrderedIds,
                x => x.CargoCategoryId,
                x => x.RequiresCustomDescription,
                (x, order, ts) => x.SetSortOrder(order, ts),
                nowUtc) is { } reorderErr)
        {
            return Result<bool>.Failure(reorderErr);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(CargoCatalogSupport.CargoKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    internal static CargoCategoryDto ToDto(CargoCategory c) => new(
        c.CargoCategoryId,
        c.Code,
        c.NameAr,
        c.NameEn,
        c.VisibleToIndividualShipper,
        c.RequiresCustomDescription,
        c.IsRestrictedOrHazardous,
        c.IsPhotoRequired,
        c.IconKey,
        c.SortOrder,
        c.IsActive,
        c.RowVersion.ToString(),
        c.VisibleToCommercialShipper,
        c.VisibleToTransportPartner);
}
