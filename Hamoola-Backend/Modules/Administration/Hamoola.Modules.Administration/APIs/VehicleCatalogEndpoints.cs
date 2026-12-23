using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.Vehicles;
using Hamoola.Modules.Administration.Application.Features.Vehicles.Contracts;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Minimal API endpoints for Vehicles, Trailers, Body Types, Handling Requirements &amp; Presets.</summary>
internal static class VehicleCatalogEndpoints
{
    public static RouteGroupBuilder MapVehicleCatalogEndpoints(this RouteGroupBuilder adminGroup)
    {
        var vehicles = adminGroup.MapGroup("/catalogs/vehicles")
            .WithTags("Administration - Vehicles & Handling");

        vehicles.MapGet("/versions", async (
            TruckTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetVersionsAsync(ct), http, loc, shared))
            .WithName("GetVehicleCatalogVersions")
            .WithSummary("Retrieves sync versions for Presets, Trucks, Bodies, Trailers, and Handling Requirements.")
            .Produces<ApiResponse<VehicleVersionsDto>>(StatusCodes.Status200OK);

        // Truck Types
        vehicles.MapGet("/truck-types", async (
            TruckTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListVehicleTruckTypes").WithSummary("Lists all configured truck chassis types.")
            .Produces<ApiResponse<IReadOnlyList<TruckTypeDto>>>(StatusCodes.Status200OK);

        vehicles.MapPost("/truck-types", async (
            TruckTypeUpsertRequest request, TruckTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                t => $"/api/v1/admin/catalogs/vehicles/truck-types/{t.TruckTypeId}", http, loc, shared))
            .WithName("CreateVehicleTruckType").WithSummary("Creates a new truck type entry.")
            .Produces<ApiResponse<TruckTypeDto>>(StatusCodes.Status201Created);

        vehicles.MapPut("/truck-types/{id:guid}", async (
            Guid id, TruckTypeUpsertRequest request, TruckTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateVehicleTruckType").WithSummary("Updates an existing truck type.")
            .Produces<ApiResponse<TruckTypeDto>>(StatusCodes.Status200OK);

        vehicles.MapPatch("/truck-types/{id:guid}/active", async (
            Guid id, CatalogToggleActiveRequest request, TruckTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("ToggleVehicleTruckTypeActive").WithSummary("Toggles active status on a truck type (protecting OTHER).")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        vehicles.MapPut("/truck-types/reorder", async (
            CatalogReorderRequest request, TruckTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderVehicleTruckTypes").WithSummary("Reorders truck types while keeping OTHER pinned last.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        // Body Types
        vehicles.MapGet("/body-types", async (
            BodyTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListVehicleBodyTypes").WithSummary("Lists all cargo body/enclosure types.")
            .Produces<ApiResponse<IReadOnlyList<BodyTypeDto>>>(StatusCodes.Status200OK);

        vehicles.MapPost("/body-types", async (
            BodyTypeUpsertRequest request, BodyTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                b => $"/api/v1/admin/catalogs/vehicles/body-types/{b.BodyTypeId}", http, loc, shared))
            .WithName("CreateVehicleBodyType").WithSummary("Creates a new cargo body type.")
            .Produces<ApiResponse<BodyTypeDto>>(StatusCodes.Status201Created);

        vehicles.MapPut("/body-types/{id:guid}", async (
            Guid id, BodyTypeUpsertRequest request, BodyTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateVehicleBodyType").WithSummary("Updates an existing cargo body type.")
            .Produces<ApiResponse<BodyTypeDto>>(StatusCodes.Status200OK);

        vehicles.MapPatch("/body-types/{id:guid}/active", async (
            Guid id, CatalogToggleActiveRequest request, BodyTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("ToggleVehicleBodyTypeActive").WithSummary("Toggles active status on a cargo body type.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        vehicles.MapPut("/body-types/reorder", async (
            CatalogReorderRequest request, BodyTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderVehicleBodyTypes").WithSummary("Reorders cargo body types.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        // Trailer Types
        vehicles.MapGet("/trailer-types", async (
            TrailerTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListVehicleTrailerTypes").WithSummary("Lists all semi-trailer / heavy trailer types.")
            .Produces<ApiResponse<IReadOnlyList<TrailerTypeDto>>>(StatusCodes.Status200OK);

        vehicles.MapPost("/trailer-types", async (
            TrailerTypeUpsertRequest request, TrailerTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                t => $"/api/v1/admin/catalogs/vehicles/trailer-types/{t.TrailerTypeId}", http, loc, shared))
            .WithName("CreateVehicleTrailerType").WithSummary("Creates a new trailer type entry.")
            .Produces<ApiResponse<TrailerTypeDto>>(StatusCodes.Status201Created);

        vehicles.MapPut("/trailer-types/{id:guid}", async (
            Guid id, TrailerTypeUpsertRequest request, TrailerTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateVehicleTrailerType").WithSummary("Updates an existing trailer type.")
            .Produces<ApiResponse<TrailerTypeDto>>(StatusCodes.Status200OK);

        vehicles.MapPatch("/trailer-types/{id:guid}/active", async (
            Guid id, CatalogToggleActiveRequest request, TrailerTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("ToggleVehicleTrailerTypeActive").WithSummary("Toggles active status on a trailer type.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        vehicles.MapPut("/trailer-types/reorder", async (
            CatalogReorderRequest request, TrailerTypesService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderVehicleTrailerTypes").WithSummary("Reorders trailer types.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        // Handling Requirements
        vehicles.MapGet("/handling-requirements", async (
            HandlingRequirementsService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListVehicleHandlingRequirements").WithSummary("Lists all handling requirements with compatible BodyTypes.")
            .Produces<ApiResponse<IReadOnlyList<HandlingRequirementDto>>>(StatusCodes.Status200OK);

        vehicles.MapPost("/handling-requirements", async (
            HandlingRequirementUpsertRequest request, HandlingRequirementsService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                h => $"/api/v1/admin/catalogs/vehicles/handling-requirements/{h.RequirementId}", http, loc, shared))
            .WithName("CreateVehicleHandlingRequirement").WithSummary("Creates a handling requirement and syncs compatible body types.")
            .Produces<ApiResponse<HandlingRequirementDto>>(StatusCodes.Status201Created);

        vehicles.MapPut("/handling-requirements/{id:guid}", async (
            Guid id, HandlingRequirementUpsertRequest request, HandlingRequirementsService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateVehicleHandlingRequirement").WithSummary("Updates a handling requirement and its compatible body types.")
            .Produces<ApiResponse<HandlingRequirementDto>>(StatusCodes.Status200OK);

        vehicles.MapPatch("/handling-requirements/{id:guid}/active", async (
            Guid id, CatalogToggleActiveRequest request, HandlingRequirementsService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("ToggleVehicleHandlingRequirementActive").WithSummary("Toggles active status on a handling requirement (protecting OTHER).")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        vehicles.MapPut("/handling-requirements/reorder", async (
            CatalogReorderRequest request, HandlingRequirementsService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderVehicleHandlingRequirements").WithSummary("Reorders handling requirements while keeping OTHER pinned last.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        // Vehicle Presets
        vehicles.MapGet("/presets", async (
            VehiclePresetsService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListVehiclePresets").WithSummary("Lists all pre-configured vehicle presets with derived icon/image.")
            .Produces<ApiResponse<IReadOnlyList<VehiclePresetDto>>>(StatusCodes.Status200OK);

        vehicles.MapPost("/presets", async (
            VehiclePresetUpsertRequest request, VehiclePresetsService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                p => $"/api/v1/admin/catalogs/vehicles/presets/{p.PresetId}", http, loc, shared))
            .WithName("CreateVehiclePreset").WithSummary("Creates a vehicle preset enforcing Rigid-Body vs Articulated-Trailer pairing.")
            .Produces<ApiResponse<VehiclePresetDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<VehiclePresetDto>>(StatusCodes.Status422UnprocessableEntity);

        vehicles.MapPut("/presets/{id:guid}", async (
            Guid id, VehiclePresetUpsertRequest request, VehiclePresetsService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateVehiclePreset").WithSummary("Updates an existing vehicle preset.")
            .Produces<ApiResponse<VehiclePresetDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<VehiclePresetDto>>(StatusCodes.Status422UnprocessableEntity);

        vehicles.MapPatch("/presets/{id:guid}/active", async (
            Guid id, CatalogToggleActiveRequest request, VehiclePresetsService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("ToggleVehiclePresetActive").WithSummary("Toggles active status on a vehicle preset.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        vehicles.MapPut("/presets/reorder", async (
            CatalogReorderRequest request, VehiclePresetsService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderVehiclePresets").WithSummary("Reorders vehicle presets.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        return adminGroup;
    }
}
