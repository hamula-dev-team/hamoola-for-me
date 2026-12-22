using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs;

/// <summary>Manages Packaging Units CRUD, visibility guards, OTHER protection, and version bumps.</summary>
internal sealed class PackagingUnitsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<PackagingUnitDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<PackagingUnitDto>>.Failure(accessErr);
        }

        var items = await db.PackagingUnits
            .AsNoTracking()
            .OrderBy(p => p.SortOrder)
            .ThenBy(p => p.NameAr)
            .Select(p => ToDto(p))
            .ToListAsync(ct);

        return Result<IReadOnlyList<PackagingUnitDto>>.Success(items);
    }

    public async Task<Result<PackagingUnitDto>> CreateAsync(
        PackagingUnitUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<PackagingUnitDto>.Failure(accessErr);
        }

        var (code, codeErr) = CargoCatalogSupport.ValidateCode(request.Code);
        if (codeErr is not null) return Result<PackagingUnitDto>.Failure(codeErr);

        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.NameAr, request.NameEn, request.SortOrder, request.IconKey, requireIcon: true) is { } err)
        {
            return Result<PackagingUnitDto>.Failure(err);
        }

        if (await db.PackagingUnits.AsNoTracking().AnyAsync(p => p.Code == code, ct))
        {
            return Result<PackagingUnitDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = PackagingUnit.Create(
            code,
            request.NameAr,
            request.NameEn,
            request.IconKey,
            request.VisibleToIndividualShipper,
            request.SortOrder,
            nowUtc);

        db.PackagingUnits.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.PackagingKey,
            nameof(PackagingUnit),
            entity.PackagingUnitId,
            "PACKAGING_UNIT_CREATED",
            $"Created packaging unit {entity.Code}",
            null,
            new { entity.Code, entity.NameAr, entity.NameEn, entity.IconKey },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<PackagingUnitDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        return Result<PackagingUnitDto>.Success(ToDto(entity));
    }

    public async Task<Result<PackagingUnitDto>> UpdateAsync(
        Guid id,
        PackagingUnitUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<PackagingUnitDto>.Failure(accessErr);
        }

        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.NameAr, request.NameEn, request.SortOrder, request.IconKey, requireIcon: true) is { } err)
        {
            return Result<PackagingUnitDto>.Failure(err);
        }

        var entity = await db.PackagingUnits.FirstOrDefaultAsync(p => p.PackagingUnitId == id, ct);
        if (entity is null)
        {
            return Result<PackagingUnitDto>.Failure(
                new DomainError("Administration.CargoCatalogs.PackagingNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<PackagingUnitDto>.Failure(versionErr);
        }

        if (!entity.RequiresCustomDescription && entity.VisibleToIndividualShipper && !request.VisibleToIndividualShipper && entity.IsActive)
        {
            var otherIndividualCount = await db.PackagingUnits
                .AsNoTracking()
                .CountAsync(p => p.PackagingUnitId != id && p.IsActive && p.VisibleToIndividualShipper, ct);
            if (otherIndividualCount == 0)
            {
                return Result<PackagingUnitDto>.Failure(
                    new DomainError("Administration.CargoCatalogs.LastIndividualProtected", ErrorKind.Unprocessable));
            }
        }

        var previous = new { entity.NameAr, entity.NameEn, entity.IconKey, entity.VisibleToIndividualShipper };
        var nowUtc = timeProvider.GetUtcNow();

        entity.Update(
            request.NameAr,
            request.NameEn,
            request.IconKey,
            request.VisibleToIndividualShipper,
            entity.RequiresCustomDescription ? 999 : request.SortOrder,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.PackagingKey,
            nameof(PackagingUnit),
            entity.PackagingUnitId,
            "PACKAGING_UNIT_UPDATED",
            $"Updated packaging unit {entity.Code}",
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
            return Result<PackagingUnitDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<PackagingUnitDto>.Success(ToDto(entity));
    }

    public async Task<Result<bool>> ToggleActiveAsync(Guid id, CatalogToggleActiveRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.PackagingUnits.FirstOrDefaultAsync(p => p.PackagingUnitId == id, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.PackagingNotFound", ErrorKind.NotFound));
        }

        if (!request.IsActive && entity.RequiresCustomDescription)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.ProtectedOtherLocked", ErrorKind.Unprocessable));
        }

        if (!request.IsActive && entity.VisibleToIndividualShipper)
        {
            var otherIndividualCount = await db.PackagingUnits
                .AsNoTracking()
                .CountAsync(p => p.PackagingUnitId != id && p.IsActive && p.VisibleToIndividualShipper, ct);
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
            CargoCatalogSupport.PackagingKey,
            nameof(PackagingUnit),
            entity.PackagingUnitId,
            request.IsActive ? "PACKAGING_UNIT_ACTIVATED" : "PACKAGING_UNIT_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} packaging unit {entity.Code}",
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

        var rows = await db.PackagingUnits.ToListAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();
        if (CargoCatalogSupport.ApplySequentialSortOrder(
                rows,
                request.OrderedIds,
                x => x.PackagingUnitId,
                x => x.RequiresCustomDescription,
                (x, order, ts) => x.SetSortOrder(order, ts),
                nowUtc) is { } reorderErr)
        {
            return Result<bool>.Failure(reorderErr);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(CargoCatalogSupport.PackagingKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    internal static PackagingUnitDto ToDto(PackagingUnit p) => new(
        p.PackagingUnitId,
        p.Code,
        p.NameAr,
        p.NameEn,
        p.RequiresCustomDescription,
        p.VisibleToIndividualShipper,
        p.IconKey,
        p.SortOrder,
        p.IsActive,
        p.RowVersion.ToString());
}
