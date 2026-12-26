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

/// <summary>Manages Semi-Trailer / Heavy Trailer Types CRUD, capacity validation, and equivalent body linking.</summary>
internal sealed class TrailerTypesService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<TrailerTypeDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<TrailerTypeDto>>.Failure(accessErr);
        }

        var items = await db.TrailerTypes
            .AsNoTracking()
            .OrderBy(t => t.SortOrder)
            .ThenBy(t => t.NameAr)
            .Select(t => ToDto(t))
            .ToListAsync(ct);

        return Result<IReadOnlyList<TrailerTypeDto>>.Success(items);
    }

    public async Task<Result<TrailerTypeDto>> CreateAsync(TrailerTypeUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<TrailerTypeDto>.Failure(accessErr);
        }

        var (code, codeErr) = CargoCatalogSupport.ValidateCode(request.Code);
        if (codeErr is not null) return Result<TrailerTypeDto>.Failure(codeErr);

        if (await ValidateFieldsAsync(request, ct) is { } err)
        {
            return Result<TrailerTypeDto>.Failure(err);
        }

        if (await db.TrailerTypes.AsNoTracking().AnyAsync(t => t.Code == code, ct))
        {
            return Result<TrailerTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = TrailerType.Create(
            code,
            request.NameAr,
            request.NameEn,
            request.EquivalentBodyTypeId,
            request.StandardLengthFeet,
            request.MaxPayloadTons,
            request.IconKey,
            request.ImageUrl,
            request.SortOrder,
            nowUtc,
            request.RequiresTemperatureControl);

        db.TrailerTypes.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.TrailersKey,
            nameof(TrailerType),
            entity.TrailerTypeId,
            "TRAILER_TYPE_CREATED",
            $"Created trailer type {entity.Code}",
            null,
            new { entity.Code, entity.MaxPayloadTons, entity.StandardLengthFeet, entity.RequiresTemperatureControl, entity.ImageUrl },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<TrailerTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        return Result<TrailerTypeDto>.Success(ToDto(entity));
    }

    public async Task<Result<TrailerTypeDto>> UpdateAsync(Guid id, TrailerTypeUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<TrailerTypeDto>.Failure(accessErr);
        }

        if (await ValidateFieldsAsync(request, ct) is { } err)
        {
            return Result<TrailerTypeDto>.Failure(err);
        }

        var entity = await db.TrailerTypes.FirstOrDefaultAsync(t => t.TrailerTypeId == id, ct);
        if (entity is null)
        {
            return Result<TrailerTypeDto>.Failure(
                new DomainError("Administration.Vehicles.TrailerNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<TrailerTypeDto>.Failure(versionErr);
        }

        var previous = new { entity.NameAr, entity.NameEn, entity.MaxPayloadTons, entity.StandardLengthFeet, entity.RequiresTemperatureControl, entity.ImageUrl };
        var nowUtc = timeProvider.GetUtcNow();

        entity.Update(
            request.NameAr,
            request.NameEn,
            request.EquivalentBodyTypeId,
            request.StandardLengthFeet,
            request.MaxPayloadTons,
            request.IconKey,
            request.ImageUrl,
            request.SortOrder,
            nowUtc,
            request.RequiresTemperatureControl);

        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.TrailersKey,
            nameof(TrailerType),
            entity.TrailerTypeId,
            "TRAILER_TYPE_UPDATED",
            $"Updated trailer type {entity.Code}",
            previous,
            new { entity.NameAr, entity.NameEn, entity.MaxPayloadTons, entity.StandardLengthFeet, entity.RequiresTemperatureControl, entity.ImageUrl },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<TrailerTypeDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<TrailerTypeDto>.Success(ToDto(entity));
    }

    public async Task<Result<bool>> ToggleActiveAsync(Guid id, CatalogToggleActiveRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.TrailerTypes.FirstOrDefaultAsync(t => t.TrailerTypeId == id, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.Vehicles.TrailerNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<bool>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        entity.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.TrailersKey,
            nameof(TrailerType),
            entity.TrailerTypeId,
            request.IsActive ? "TRAILER_TYPE_ACTIVATED" : "TRAILER_TYPE_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} trailer type {entity.Code}",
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

        var rows = await db.TrailerTypes.ToListAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();
        if (CargoCatalogSupport.ApplySequentialSortOrder(
                rows,
                request.OrderedIds,
                x => x.TrailerTypeId,
                _ => false,
                (x, order, ts) => x.SetSortOrder(order, ts),
                nowUtc) is { } reorderErr)
        {
            return Result<bool>.Failure(reorderErr);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(VehicleCatalogSupport.TrailersKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    private async Task<DomainError?> ValidateFieldsAsync(TrailerTypeUpsertRequest request, CancellationToken ct)
    {
        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.NameAr, request.NameEn, request.SortOrder, request.IconKey, requireIcon: true) is { } commonErr)
        {
            return commonErr;
        }
        if (request.MaxPayloadTons <= 0)
        {
            return new DomainError("Administration.Vehicles.InvalidMaxPayload", ErrorKind.Validation);
        }
        if (request.StandardLengthFeet is <= 0)
        {
            return new DomainError("Administration.Vehicles.InvalidTrailerLength", ErrorKind.Validation);
        }
        if (request.EquivalentBodyTypeId is { } eqId &&
            !await db.BodyTypes.AsNoTracking().AnyAsync(b => b.BodyTypeId == eqId, ct))
        {
            return new DomainError("Administration.Vehicles.BodyNotFound", ErrorKind.NotFound);
        }
        return VehicleCatalogSupport.ValidateOptionalAssetUrl(request.ImageUrl);
    }

    internal static TrailerTypeDto ToDto(TrailerType t) => new(
        t.TrailerTypeId,
        t.Code,
        t.NameAr,
        t.NameEn,
        t.EquivalentBodyTypeId,
        t.StandardLengthFeet,
        t.MaxPayloadTons,
        t.IconKey,
        t.ImageUrl,
        t.SortOrder,
        t.IsActive,
        t.RowVersion.ToString(),
        t.RequiresTemperatureControl);
}
