using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Minimal API endpoints for Cargo Categories, Measurement Units, Packaging Units &amp; Document Types.</summary>
internal static class CargoCatalogEndpoints
{
    public static RouteGroupBuilder MapCargoCatalogEndpoints(this RouteGroupBuilder adminGroup)
    {
        var catalogs = adminGroup.MapGroup("/catalogs")
            .WithTags("Administration - Cargo & Units");

        catalogs.MapGet("/versions", async (
            CargoCategoriesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetVersionsAsync(ct), http, loc, shared))
            .WithName("GetCargoCatalogVersions")
            .WithSummary("Retrieves version counters for CargoCategories, MeasurementUnits, PackagingUnits, and DocumentTypes.")
            .Produces<ApiResponse<CargoCatalogVersionsDto>>(StatusCodes.Status200OK);

        // Cargo Categories
        catalogs.MapGet("/cargo-categories", async (
            CargoCategoriesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListCargoCategories")
            .WithSummary("Lists all cargo categories ordered by sortOrder.")
            .Produces<ApiResponse<IReadOnlyList<CargoCategoryDto>>>(StatusCodes.Status200OK);

        catalogs.MapPost("/cargo-categories", async (
            CargoCategoryUpsertRequest request,
            CargoCategoriesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                c => $"/api/v1/admin/catalogs/cargo-categories/{c.CargoCategoryId}",
                http, loc, shared))
            .WithName("CreateCargoCategory")
            .WithSummary("Creates a new cargo category entry.")
            .Produces<ApiResponse<CargoCategoryDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<CargoCategoryDto>>(StatusCodes.Status409Conflict);

        catalogs.MapPut("/cargo-categories/{id:guid}", async (
            Guid id,
            CargoCategoryUpsertRequest request,
            CargoCategoriesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateCargoCategory")
            .WithSummary("Updates an existing cargo category with optimistic concurrency check.")
            .Produces<ApiResponse<CargoCategoryDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<CargoCategoryDto>>(StatusCodes.Status409Conflict);

        catalogs.MapPatch("/cargo-categories/{id:guid}/active", async (
            Guid id,
            CatalogToggleActiveRequest request,
            CargoCategoriesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("ToggleCargoCategoryActive")
            .WithSummary("Activates or deactivates a cargo category while guarding OTHER and last individual option.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status422UnprocessableEntity);

        catalogs.MapPut("/cargo-categories/reorder", async (
            CatalogReorderRequest request,
            CargoCategoriesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderCargoCategories")
            .WithSummary("Reorders cargo categories while keeping protected OTHER last.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        // Measurement Units
        catalogs.MapGet("/measurement-units", async (
            MeasurementUnitsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListMeasurementUnits")
            .WithSummary("Lists all weight and volume measurement units.")
            .Produces<ApiResponse<IReadOnlyList<MeasurementUnitDto>>>(StatusCodes.Status200OK);

        catalogs.MapPost("/measurement-units", async (
            MeasurementUnitUpsertRequest request,
            MeasurementUnitsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                u => $"/api/v1/admin/catalogs/measurement-units/{u.UnitId}",
                http, loc, shared))
            .WithName("CreateMeasurementUnit")
            .WithSummary("Creates a new weight or volume measurement unit.")
            .Produces<ApiResponse<MeasurementUnitDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<MeasurementUnitDto>>(StatusCodes.Status409Conflict);

        catalogs.MapPut("/measurement-units/{id:guid}", async (
            Guid id,
            MeasurementUnitUpsertRequest request,
            MeasurementUnitsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateMeasurementUnit")
            .WithSummary("Updates a measurement unit while keeping base units (KG/CBM) anchored to 1.000000.")
            .Produces<ApiResponse<MeasurementUnitDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<MeasurementUnitDto>>(StatusCodes.Status422UnprocessableEntity);

        catalogs.MapPatch("/measurement-units/{id:guid}/active", async (
            Guid id,
            CatalogToggleActiveRequest request,
            MeasurementUnitsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("ToggleMeasurementUnitActive")
            .WithSummary("Activates or deactivates a measurement unit while protecting base units KG & CBM.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status422UnprocessableEntity);

        catalogs.MapPut("/measurement-units/reorder", async (
            CatalogReorderRequest request,
            MeasurementUnitsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderMeasurementUnits")
            .WithSummary("Updates display sort order for measurement units.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        // Packaging Units
        catalogs.MapGet("/packaging-units", async (
            PackagingUnitsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListPackagingUnits")
            .WithSummary("Lists all packaging & handling units.")
            .Produces<ApiResponse<IReadOnlyList<PackagingUnitDto>>>(StatusCodes.Status200OK);

        catalogs.MapPost("/packaging-units", async (
            PackagingUnitUpsertRequest request,
            PackagingUnitsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                p => $"/api/v1/admin/catalogs/packaging-units/{p.PackagingUnitId}",
                http, loc, shared))
            .WithName("CreatePackagingUnit")
            .WithSummary("Creates a new packaging unit entry.")
            .Produces<ApiResponse<PackagingUnitDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<PackagingUnitDto>>(StatusCodes.Status409Conflict);

        catalogs.MapPut("/packaging-units/{id:guid}", async (
            Guid id,
            PackagingUnitUpsertRequest request,
            PackagingUnitsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdatePackagingUnit")
            .WithSummary("Updates an existing packaging unit.")
            .Produces<ApiResponse<PackagingUnitDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<PackagingUnitDto>>(StatusCodes.Status409Conflict);

        catalogs.MapPatch("/packaging-units/{id:guid}/active", async (
            Guid id,
            CatalogToggleActiveRequest request,
            PackagingUnitsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("TogglePackagingUnitActive")
            .WithSummary("Activates or deactivates a packaging unit while guarding OTHER and last individual option.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status422UnprocessableEntity);

        catalogs.MapPut("/packaging-units/reorder", async (
            CatalogReorderRequest request,
            PackagingUnitsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderPackagingUnits")
            .WithSummary("Reorders packaging units while keeping protected OTHER last.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        // Document Types
        catalogs.MapGet("/document-types", async (
            DocumentTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListDocumentTypes")
            .WithSummary("Lists all operational & customs freight document types.")
            .Produces<ApiResponse<IReadOnlyList<DocumentTypeDto>>>(StatusCodes.Status200OK);

        catalogs.MapPost("/document-types", async (
            DocumentTypeUpsertRequest request,
            DocumentTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                d => $"/api/v1/admin/catalogs/document-types/{d.DocumentTypeId}",
                http, loc, shared))
            .WithName("CreateDocumentType")
            .WithSummary("Creates a new freight document type entry.")
            .Produces<ApiResponse<DocumentTypeDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<DocumentTypeDto>>(StatusCodes.Status409Conflict);

        catalogs.MapPut("/document-types/{id:guid}", async (
            Guid id,
            DocumentTypeUpsertRequest request,
            DocumentTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateDocumentType")
            .WithSummary("Updates an existing freight document type.")
            .Produces<ApiResponse<DocumentTypeDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<DocumentTypeDto>>(StatusCodes.Status409Conflict);

        catalogs.MapGet("/document-types/{id:guid}/rule-impact", async (
            Guid id,
            DocumentTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetRuleImpactAsync(id, ct), http, loc, shared))
            .WithName("GetDocumentTypeRuleImpact")
            .WithSummary("Returns active non-archived document requirement rules linked to this document type.")
            .Produces<ApiResponse<DocumentTypeRuleImpactDto>>(StatusCodes.Status200OK);

        catalogs.MapPatch("/document-types/{id:guid}/active", async (
            Guid id,
            CatalogToggleActiveRequest request,
            DocumentTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("ToggleDocumentTypeActive")
            .WithSummary("Activates or deactivates a document type while guarding OTHER and last individual option.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status422UnprocessableEntity);

        catalogs.MapPut("/document-types/reorder", async (
            CatalogReorderRequest request,
            DocumentTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderDocumentTypes")
            .WithSummary("Reorders document types while keeping protected OTHER last.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        // Conditional Document Requirement Rules
        catalogs.MapGet("/document-requirement-rules", async (
            DocumentRequirementRulesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListDocumentRequirementRules")
            .WithSummary("Lists declarative document requirement rules linked to cargo, port, permit, or vehicle triggers.")
            .Produces<ApiResponse<IReadOnlyList<DocumentRequirementRuleDto>>>(StatusCodes.Status200OK);

        catalogs.MapPost("/document-requirement-rules", async (
            DocumentRequirementRuleUpsertRequest request,
            DocumentRequirementRulesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                r => $"/api/v1/admin/catalogs/document-requirement-rules/{r.RuleId}",
                http, loc, shared))
            .WithName("CreateDocumentRequirementRule")
            .WithSummary("Creates a conditional document requirement rule.")
            .Produces<ApiResponse<DocumentRequirementRuleDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<DocumentRequirementRuleDto>>(StatusCodes.Status409Conflict);

        catalogs.MapPut("/document-requirement-rules/{id:guid}", async (
            Guid id,
            DocumentRequirementRuleUpsertRequest request,
            DocumentRequirementRulesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateDocumentRequirementRule")
            .WithSummary("Updates a conditional document requirement rule.")
            .Produces<ApiResponse<DocumentRequirementRuleDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<DocumentRequirementRuleDto>>(StatusCodes.Status409Conflict);

        catalogs.MapPatch("/document-requirement-rules/{id:guid}/active", async (
            Guid id,
            CatalogToggleActiveRequest request,
            DocumentRequirementRulesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("ToggleDocumentRequirementRuleActive")
            .WithSummary("Activates or deactivates a document requirement rule.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        catalogs.MapPost("/document-requirement-rules/{id:guid}/archive", async (
            Guid id,
            ArchiveDocumentRequirementRuleRequest? request,
            DocumentRequirementRulesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ArchiveAsync(id, request, ct), http, loc, shared))
            .WithName("ArchiveDocumentRequirementRule")
            .WithSummary("Archives a document requirement rule without physically deleting it, preserving oldValues in AdminAuditLog.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        catalogs.MapDelete("/document-requirement-rules/{id:guid}", async (
            Guid id,
            DocumentRequirementRulesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ArchiveAsync(id, null, ct), http, loc, shared))
            .WithName("DeleteDocumentRequirementRule")
            .WithSummary("Archives a document requirement rule (physical delete disabled for audit integrity).")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        // Cargo Item Types (sub-level official catalog)
        catalogs.MapGet("/cargo-item-types", async (
            Guid? cargoCategoryId,
            CargoItemTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(cargoCategoryId, ct), http, loc, shared))
            .WithName("ListCargoItemTypes")
            .WithSummary("Lists sub-level official cargo item types, optionally filtered by cargoCategoryId.")
            .Produces<ApiResponse<IReadOnlyList<CargoItemTypeDto>>>(StatusCodes.Status200OK);

        catalogs.MapPost("/cargo-item-types", async (
            CargoItemTypeUpsertRequest request,
            CargoItemTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                i => $"/api/v1/admin/catalogs/cargo-item-types/{i.CargoItemTypeId}",
                http, loc, shared))
            .WithName("CreateCargoItemType")
            .WithSummary("Creates a new sub-level cargo item type under a top-level cargo category.")
            .Produces<ApiResponse<CargoItemTypeDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<CargoItemTypeDto>>(StatusCodes.Status409Conflict);

        catalogs.MapPut("/cargo-item-types/{id:guid}", async (
            Guid id,
            CargoItemTypeUpsertRequest request,
            CargoItemTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateCargoItemType")
            .WithSummary("Updates an existing cargo item type with optimistic concurrency check.")
            .Produces<ApiResponse<CargoItemTypeDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<CargoItemTypeDto>>(StatusCodes.Status409Conflict);

        catalogs.MapPatch("/cargo-item-types/{id:guid}/active", async (
            Guid id,
            CatalogToggleActiveRequest request,
            CargoItemTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(id, request, ct), http, loc, shared))
            .WithName("ToggleCargoItemTypeActive")
            .WithSummary("Activates or deactivates a cargo item type.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        catalogs.MapPut("/cargo-item-types/reorder", async (
            CatalogReorderRequest request,
            CargoItemTypesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderCargoItemTypes")
            .WithSummary("Persists sequential sort order for cargo item types.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        // Zero-PII Cargo Item Suggestions Moderation Queue
        catalogs.MapGet("/cargo-item-suggestions", async (
            string? status,
            Guid? cargoCategoryId,
            CargoItemSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListForAdminAsync(status, cargoCategoryId, ct), http, loc, shared))
            .WithName("ListCargoItemSuggestions")
            .WithSummary("Lists zero-PII shipper cargo item suggestions awaiting admin moderation.")
            .Produces<ApiResponse<IReadOnlyList<CargoItemSuggestionDto>>>(StatusCodes.Status200OK);

        catalogs.MapPost("/cargo-item-suggestions/{id:guid}/review", async (
            Guid id,
            ReviewCargoItemSuggestionRequest request,
            CargoItemSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReviewAsync(id, request, ct), http, loc, shared))
            .WithName("ReviewCargoItemSuggestion")
            .WithSummary("Moderates a cargo item suggestion (Approve, MatchExisting, NeedsClarification, Reject, ReferToSafety).")
            .Produces<ApiResponse<CargoItemSuggestionDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<CargoItemSuggestionDto>>(StatusCodes.Status409Conflict);

        // Safety & DG Review Queue
        var safety = adminGroup.MapGroup("/safety-reviews")
            .WithTags("Administration - Safety & DG Review");

        safety.MapGet("/", async (
            string? status,
            string? priority,
            string? targetType,
            SafetyReviewService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(status, priority, targetType, ct), http, loc, shared))
            .WithName("ListSafetyReviews")
            .WithSummary("Lists Safety & Dangerous Goods review queue tickets.")
            .Produces<ApiResponse<IReadOnlyList<SafetyReviewItemDto>>>(StatusCodes.Status200OK);

        safety.MapGet("/{id:guid}", async (
            Guid id,
            SafetyReviewService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetDetailAsync(id, ct), http, loc, shared))
            .WithName("GetSafetyReviewDetail")
            .WithSummary("Retrieves a single Safety & DG review ticket and its append-only audit timeline.")
            .Produces<ApiResponse<SafetyReviewDetailDto>>(StatusCodes.Status200OK);

        safety.MapPost("/{id:guid}/resolve", async (
            Guid id,
            ResolveSafetyReviewRequest request,
            SafetyReviewService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ResolveAsync(id, request, ct), http, loc, shared))
            .WithName("ResolveSafetyReview")
            .WithSummary("Updates DG checklist and resolves a Safety review ticket (Approve, Reject, NeedsInfo).")
            .Produces<ApiResponse<SafetyReviewDetailDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<SafetyReviewDetailDto>>(StatusCodes.Status409Conflict);

        return adminGroup;
    }
}
