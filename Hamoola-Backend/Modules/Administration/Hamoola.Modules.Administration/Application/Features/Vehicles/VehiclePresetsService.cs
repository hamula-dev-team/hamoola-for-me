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

/// <summary>Manages pre-configured Vehicle Presets enforcing Rigid-to-Body vs Articulated-to-Trailer pairing invariants.</summary>
internal sealed class VehiclePresetsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<VehiclePresetDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<VehiclePresetDto>>.Failure(accessErr);
        }

        var presets = await db.VehiclePresets
            .AsNoTracking()
            .OrderBy(p => p.SortOrder)
            .ThenBy(p => p.DisplayNameAr)
            .ToListAsync(ct);

        var trucks = await db.TruckTypes.AsNoTracking().ToDictionaryAsync(x => x.TruckTypeId, ct);
        var bodies = await db.BodyTypes.AsNoTracking().ToDictionaryAsync(x => x.BodyTypeId, ct);
        var trailers = await db.TrailerTypes.AsNoTracking().ToDictionaryAsync(x => x.TrailerTypeId, ct);

        return Result<IReadOnlyList<VehiclePresetDto>>.Success(
            presets.Select(p => ToDto(p, trucks, bodies, trailers)).ToList());
    }

    public async Task<Result<VehiclePresetDto>> CreateAsync(
        VehiclePresetUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<VehiclePresetDto>.Failure(accessErr);
        }

        var (pairingErr, truck, body, trailer) = await ValidateRequestAndPairingAsync(request, ct);
        if (pairingErr is not null)
        {
            return Result<VehiclePresetDto>.Failure(pairingErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = VehiclePreset.Create(
            request.DisplayNameAr,
            request.DisplayNameEn,
            request.TruckTypeId,
            request.BodyTypeId,
            request.TrailerTypeId,
            request.VisibleToIndividualShipper,
            request.SortOrder,
            nowUtc);

        db.VehiclePresets.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.PresetsKey,
            nameof(VehiclePreset),
            entity.PresetId,
            "VEHICLE_PRESET_CREATED",
            $"Created vehicle preset {entity.DisplayNameEn}",
            null,
            new { entity.DisplayNameAr, entity.TruckTypeId, entity.BodyTypeId, entity.TrailerTypeId },
            nowUtc,
            ct);

        await db.SaveChangesAsync(ct);
        return Result<VehiclePresetDto>.Success(BuildDto(entity, truck!, body, trailer));
    }

    public async Task<Result<VehiclePresetDto>> UpdateAsync(
        Guid id,
        VehiclePresetUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<VehiclePresetDto>.Failure(accessErr);
        }

        var entity = await db.VehiclePresets.FirstOrDefaultAsync(p => p.PresetId == id, ct);
        if (entity is null)
        {
            return Result<VehiclePresetDto>.Failure(
                new DomainError("Administration.Vehicles.PresetNotFound", ErrorKind.NotFound));
        }

        var (pairingErr, truck, body, trailer) = await ValidateRequestAndPairingAsync(request, ct);
        if (pairingErr is not null)
        {
            return Result<VehiclePresetDto>.Failure(pairingErr);
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<VehiclePresetDto>.Failure(versionErr);
        }

        var previous = new { entity.DisplayNameAr, entity.DisplayNameEn, entity.TruckTypeId, entity.BodyTypeId, entity.TrailerTypeId };
        var nowUtc = timeProvider.GetUtcNow();

        entity.Update(
            request.DisplayNameAr,
            request.DisplayNameEn,
            request.TruckTypeId,
            request.BodyTypeId,
            request.TrailerTypeId,
            request.VisibleToIndividualShipper,
            request.SortOrder,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.PresetsKey,
            nameof(VehiclePreset),
            entity.PresetId,
            "VEHICLE_PRESET_UPDATED",
            $"Updated vehicle preset {entity.DisplayNameEn}",
            previous,
            new { entity.DisplayNameAr, entity.DisplayNameEn, entity.TruckTypeId, entity.BodyTypeId, entity.TrailerTypeId },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<VehiclePresetDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<VehiclePresetDto>.Success(BuildDto(entity, truck!, body, trailer));
    }

    public async Task<Result<bool>> ToggleActiveAsync(Guid id, CatalogToggleActiveRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.VehiclePresets.FirstOrDefaultAsync(p => p.PresetId == id, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.Vehicles.PresetNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<bool>.Failure(versionErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        entity.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            VehicleCatalogSupport.PresetsKey,
            nameof(VehiclePreset),
            entity.PresetId,
            request.IsActive ? "VEHICLE_PRESET_ACTIVATED" : "VEHICLE_PRESET_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} vehicle preset {entity.DisplayNameEn}",
            null,
            new { entity.DisplayNameAr, entity.IsActive },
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

        var rows = await db.VehiclePresets.ToListAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();
        if (CargoCatalogSupport.ApplySequentialSortOrder(
                rows,
                request.OrderedIds,
                x => x.PresetId,
                _ => false,
                (x, order, ts) => x.SetSortOrder(order, ts),
                nowUtc) is { } reorderErr)
        {
            return Result<bool>.Failure(reorderErr);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(VehicleCatalogSupport.PresetsKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    private async Task<(DomainError? Error, TruckType? Truck, BodyType? Body, TrailerType? Trailer)> ValidateRequestAndPairingAsync(
        VehiclePresetUpsertRequest request,
        CancellationToken ct)
    {
        if (CargoCatalogSupport.ValidateCommonUpsertFields(
                request.DisplayNameAr, request.DisplayNameEn, request.SortOrder) is { } err)
        {
            return (err, null, null, null);
        }

        var truck = await db.TruckTypes.AsNoTracking().FirstOrDefaultAsync(t => t.TruckTypeId == request.TruckTypeId, ct);
        if (truck is null)
        {
            return (new DomainError("Administration.Vehicles.TruckNotFound", ErrorKind.NotFound), null, null, null);
        }

        if (truck.StructuralCategory == "Custom")
        {
            return (new DomainError("Administration.Vehicles.CustomTruckCannotPreset", ErrorKind.Unprocessable), null, null, null);
        }

        if (truck.StructuralCategory == "Rigid")
        {
            if (request.BodyTypeId is null || request.TrailerTypeId is not null)
            {
                return (new DomainError("Administration.Vehicles.RigidPresetRequiresBodyOnly", ErrorKind.Unprocessable), null, null, null);
            }
            var body = await db.BodyTypes.AsNoTracking().FirstOrDefaultAsync(b => b.BodyTypeId == request.BodyTypeId, ct);
            return body is null
                ? (new DomainError("Administration.Vehicles.BodyNotFound", ErrorKind.NotFound), null, null, null)
                : (null, truck, body, null);
        }

        // Articulated tractor head requires TrailerType only
        if (request.TrailerTypeId is null || request.BodyTypeId is not null)
        {
            return (new DomainError("Administration.Vehicles.ArticulatedPresetRequiresTrailerOnly", ErrorKind.Unprocessable), null, null, null);
        }

        var trailer = await db.TrailerTypes.AsNoTracking().FirstOrDefaultAsync(tr => tr.TrailerTypeId == request.TrailerTypeId, ct);
        return trailer is null
            ? (new DomainError("Administration.Vehicles.TrailerNotFound", ErrorKind.NotFound), null, null, null)
            : (null, truck, null, trailer);
    }

    internal static VehiclePresetDto ToDto(
        VehiclePreset p,
        IReadOnlyDictionary<Guid, TruckType> trucks,
        IReadOnlyDictionary<Guid, BodyType> bodies,
        IReadOnlyDictionary<Guid, TrailerType> trailers)
    {
        trucks.TryGetValue(p.TruckTypeId, out var truck);
        BodyType? body = p.BodyTypeId is { } bid && bodies.TryGetValue(bid, out var b) ? b : null;
        TrailerType? trailer = p.TrailerTypeId is { } tid && trailers.TryGetValue(tid, out var tr) ? tr : null;
        return BuildDto(p, truck, body, trailer);
    }

    private static VehiclePresetDto BuildDto(
        VehiclePreset p,
        TruckType? truck,
        BodyType? body,
        TrailerType? trailer) => new(
            p.PresetId,
            p.DisplayNameAr,
            p.DisplayNameEn,
            p.TruckTypeId,
            p.BodyTypeId,
            p.TrailerTypeId,
            p.VisibleToIndividualShipper,
            trailer?.IconKey ?? body?.IconKey ?? truck?.IconKey,
            trailer?.ImageUrl ?? body?.ImageUrl ?? truck?.ImageUrl,
            p.SortOrder,
            p.IsActive,
            p.RowVersion.ToString());
}
