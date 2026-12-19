using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs;

/// <summary>Manages Weight &amp; Volume measurement units with protected base-unit (KG / CBM) invariants.</summary>
internal sealed class MeasurementUnitsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<MeasurementUnitDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<MeasurementUnitDto>>.Failure(accessErr);
        }

        var items = await db.MeasurementUnits
            .AsNoTracking()
            .OrderBy(u => u.SortOrder)
            .ThenBy(u => u.NameAr)
            .Select(u => ToDto(u))
            .ToListAsync(ct);

        return Result<IReadOnlyList<MeasurementUnitDto>>.Success(items);
    }

    public async Task<Result<MeasurementUnitDto>> CreateAsync(
        MeasurementUnitUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<MeasurementUnitDto>.Failure(accessErr);
        }

        var (code, codeErr) = CargoCatalogSupport.ValidateCode(request.Code);
        if (codeErr is not null) return Result<MeasurementUnitDto>.Failure(codeErr);

        if (ValidateUnitFields(request) is { } err)
        {
            return Result<MeasurementUnitDto>.Failure(err);
        }

        if (await db.MeasurementUnits.AsNoTracking().AnyAsync(u => u.Code == code, ct))
        {
            return Result<MeasurementUnitDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = MeasurementUnit.Create(
            code,
            request.NameAr,
            request.NameEn,
            request.SymbolAr,
            request.SymbolEn,
            request.UnitCategory,
            request.ConversionFactorToBase,
            request.VisibleToIndividualShipper,
            request.SortOrder,
            nowUtc);

        db.MeasurementUnits.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.UnitsKey,
            nameof(MeasurementUnit),
            entity.UnitId,
            "MEASUREMENT_UNIT_CREATED",
            $"Created measurement unit {entity.Code} ({entity.UnitCategory})",
            null,
            new { entity.Code, entity.UnitCategory, entity.ConversionFactorToBase },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<MeasurementUnitDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        return Result<MeasurementUnitDto>.Success(ToDto(entity));
    }

    public async Task<Result<MeasurementUnitDto>> UpdateAsync(
        Guid id,
        MeasurementUnitUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<MeasurementUnitDto>.Failure(accessErr);
        }

        if (ValidateUnitFields(request) is { } err)
        {
            return Result<MeasurementUnitDto>.Failure(err);
        }

        var entity = await db.MeasurementUnits.FirstOrDefaultAsync(u => u.UnitId == id, ct);
        if (entity is null)
        {
            return Result<MeasurementUnitDto>.Failure(
                new DomainError("Administration.CargoCatalogs.UnitNotFound", ErrorKind.NotFound));
        }

        if (entity.IsProtectedBaseUnit &&
            (!string.Equals(entity.UnitCategory, request.UnitCategory.Trim(), StringComparison.Ordinal) ||
             entity.ConversionFactorToBase != decimal.Round(request.ConversionFactorToBase, 6, MidpointRounding.AwayFromZero)))
        {
            return Result<MeasurementUnitDto>.Failure(
                new DomainError("Administration.CargoCatalogs.ProtectedBaseUnitLocked", ErrorKind.Unprocessable));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<MeasurementUnitDto>.Failure(versionErr);
        }

        if (entity.VisibleToIndividualShipper && !request.VisibleToIndividualShipper && entity.IsActive)
        {
            var otherIndividualCount = await db.MeasurementUnits
                .AsNoTracking()
                .CountAsync(u => u.UnitId != id && u.IsActive && u.VisibleToIndividualShipper, ct);
            if (otherIndividualCount == 0)
            {
                return Result<MeasurementUnitDto>.Failure(
                    new DomainError("Administration.CargoCatalogs.LastIndividualProtected", ErrorKind.Unprocessable));
            }
        }

        var previous = new { entity.NameAr, entity.NameEn, entity.SymbolAr, entity.SymbolEn, entity.ConversionFactorToBase };
        var nowUtc = timeProvider.GetUtcNow();

        entity.Update(
            request.NameAr,
            request.NameEn,
            request.SymbolAr,
            request.SymbolEn,
            request.UnitCategory,
            request.ConversionFactorToBase,
            request.VisibleToIndividualShipper,
            request.SortOrder,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.UnitsKey,
            nameof(MeasurementUnit),
            entity.UnitId,
            "MEASUREMENT_UNIT_UPDATED",
            $"Updated measurement unit {entity.Code}",
            previous,
            new { entity.NameAr, entity.NameEn, entity.SymbolAr, entity.SymbolEn, entity.ConversionFactorToBase },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<MeasurementUnitDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<MeasurementUnitDto>.Success(ToDto(entity));
    }

    public async Task<Result<bool>> ToggleActiveAsync(Guid id, CatalogToggleActiveRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.MeasurementUnits.FirstOrDefaultAsync(u => u.UnitId == id, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.UnitNotFound", ErrorKind.NotFound));
        }

        if (!request.IsActive && entity.IsProtectedBaseUnit)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.ProtectedBaseUnitLocked", ErrorKind.Unprocessable));
        }

        if (!request.IsActive && entity.VisibleToIndividualShipper)
        {
            var otherIndividualCount = await db.MeasurementUnits
                .AsNoTracking()
                .CountAsync(u => u.UnitId != id && u.IsActive && u.VisibleToIndividualShipper, ct);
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
            CargoCatalogSupport.UnitsKey,
            nameof(MeasurementUnit),
            entity.UnitId,
            request.IsActive ? "MEASUREMENT_UNIT_ACTIVATED" : "MEASUREMENT_UNIT_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} unit {entity.Code}",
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

        var rows = await db.MeasurementUnits.ToListAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();
        if (CargoCatalogSupport.ApplySequentialSortOrder(
                rows,
                request.OrderedIds,
                x => x.UnitId,
                _ => false,
                (x, order, ts) => x.SetSortOrder(order, ts),
                nowUtc) is { } reorderErr)
        {
            return Result<bool>.Failure(reorderErr);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(CargoCatalogSupport.UnitsKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    private static DomainError? ValidateUnitFields(MeasurementUnitUpsertRequest request)
    {
        if (CargoCatalogSupport.ValidateCommonUpsertFields(request.NameAr, request.NameEn, request.SortOrder) is { } commonErr)
        {
            return commonErr;
        }
        if (string.IsNullOrWhiteSpace(request.SymbolAr) || string.IsNullOrWhiteSpace(request.SymbolEn))
        {
            return new DomainError("Administration.CargoCatalogs.SymbolsRequired", ErrorKind.Validation);
        }
        if (request.UnitCategory.Trim() is not ("Weight" or "Volume"))
        {
            return new DomainError("Administration.CargoCatalogs.InvalidUnitCategory", ErrorKind.Validation);
        }
        if (request.ConversionFactorToBase <= 0)
        {
            return new DomainError("Administration.CargoCatalogs.ConversionPositive", ErrorKind.Validation);
        }
        return null;
    }

    internal static MeasurementUnitDto ToDto(MeasurementUnit u) => new(
        u.UnitId,
        u.Code,
        u.NameAr,
        u.NameEn,
        u.SymbolAr,
        u.SymbolEn,
        u.UnitCategory,
        u.ConversionFactorToBase,
        u.VisibleToIndividualShipper,
        u.SortOrder,
        u.IsActive,
        u.RowVersion.ToString());
}
