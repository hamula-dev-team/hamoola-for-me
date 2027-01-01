using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs;

/// <summary>Manages operational &amp; customs Freight Document Types CRUD, visibility guards, and version sync.</summary>
internal sealed class DocumentTypesService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<DocumentTypeDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<DocumentTypeDto>>.Failure(accessErr);
        }

        var activeCounts = await db.DocumentRequirementRules
            .AsNoTracking()
            .Where(r => r.IsActive && !r.IsArchived)
            .GroupBy(r => r.DocumentTypeId)
            .Select(g => new { DocumentTypeId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.DocumentTypeId, x => x.Count, ct);

        var rows = await db.DocumentTypes
            .AsNoTracking()
            .OrderBy(d => d.SortOrder)
            .ThenBy(d => d.NameAr)
            .ToListAsync(ct);

        var items = rows
            .Select(d => ToDto(d, activeCounts.TryGetValue(d.DocumentTypeId, out var c) ? c : 0))
            .ToList();

        return Result<IReadOnlyList<DocumentTypeDto>>.Success(items);
    }

    public async Task<Result<DocumentTypeRuleImpactDto>> GetRuleImpactAsync(Guid id, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<DocumentTypeRuleImpactDto>.Failure(accessErr);
        }

        var exists = await db.DocumentTypes.AsNoTracking().AnyAsync(d => d.DocumentTypeId == id, ct);
        if (!exists)
        {
            return Result<DocumentTypeRuleImpactDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DocumentNotFound", ErrorKind.NotFound));
        }

        var rules = await db.DocumentRequirementRules
            .AsNoTracking()
            .Where(r => r.DocumentTypeId == id && r.IsActive && !r.IsArchived)
            .OrderBy(r => r.SortOrder)
            .Select(r => new DocumentTypeRuleImpactItemDto(
                r.RuleId,
                r.TriggerKind,
                r.TriggerRefId,
                r.RequirementStage))
            .ToListAsync(ct);

        return Result<DocumentTypeRuleImpactDto>.Success(
            new DocumentTypeRuleImpactDto(id, rules.Count, rules));
    }

    public async Task<Result<DocumentTypeDto>> CreateAsync(
        DocumentTypeUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<DocumentTypeDto>.Failure(accessErr);
        }

        var (code, codeErr) = CargoCatalogSupport.ValidateCode(request.Code);
        if (codeErr is not null) return Result<DocumentTypeDto>.Failure(codeErr);

        if (CargoCatalogSupport.ValidateCommonUpsertFields(request.NameAr, request.NameEn, request.SortOrder) is { } err)
        {
            return Result<DocumentTypeDto>.Failure(err);
        }

        if (await db.DocumentTypes.AsNoTracking().AnyAsync(d => d.Code == code, ct))
        {
            return Result<DocumentTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = DocumentType.Create(
            code,
            request.NameAr,
            request.NameEn,
            request.VisibleToIndividualShipper,
            request.SortOrder,
            nowUtc);

        db.DocumentTypes.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.DocumentsKey,
            nameof(DocumentType),
            entity.DocumentTypeId,
            "DOCUMENT_TYPE_CREATED",
            $"Created document type {entity.Code}",
            null,
            new { entity.Code, entity.NameAr, entity.NameEn },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<DocumentTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateCode", ErrorKind.Conflict));
        }

        return Result<DocumentTypeDto>.Success(ToDto(entity));
    }

    public async Task<Result<DocumentTypeDto>> UpdateAsync(
        Guid id,
        DocumentTypeUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<DocumentTypeDto>.Failure(accessErr);
        }

        if (CargoCatalogSupport.ValidateCommonUpsertFields(request.NameAr, request.NameEn, request.SortOrder) is { } err)
        {
            return Result<DocumentTypeDto>.Failure(err);
        }

        var entity = await db.DocumentTypes.FirstOrDefaultAsync(d => d.DocumentTypeId == id, ct);
        if (entity is null)
        {
            return Result<DocumentTypeDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DocumentNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<DocumentTypeDto>.Failure(versionErr);
        }

        if (!entity.RequiresCustomDescription && entity.VisibleToIndividualShipper && !request.VisibleToIndividualShipper && entity.IsActive)
        {
            var otherIndividualCount = await db.DocumentTypes
                .AsNoTracking()
                .CountAsync(d => d.DocumentTypeId != id && d.IsActive && d.VisibleToIndividualShipper, ct);
            if (otherIndividualCount == 0)
            {
                return Result<DocumentTypeDto>.Failure(
                    new DomainError("Administration.CargoCatalogs.LastIndividualProtected", ErrorKind.Unprocessable));
            }
        }

        var previous = new { entity.NameAr, entity.NameEn, entity.VisibleToIndividualShipper };
        var nowUtc = timeProvider.GetUtcNow();

        entity.Update(
            request.NameAr,
            request.NameEn,
            request.VisibleToIndividualShipper,
            entity.RequiresCustomDescription ? 999 : request.SortOrder,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.DocumentsKey,
            nameof(DocumentType),
            entity.DocumentTypeId,
            "DOCUMENT_TYPE_UPDATED",
            $"Updated document type {entity.Code}",
            previous,
            new { entity.NameAr, entity.NameEn, entity.VisibleToIndividualShipper },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<DocumentTypeDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<DocumentTypeDto>.Success(ToDto(entity));
    }

    public async Task<Result<bool>> ToggleActiveAsync(Guid id, CatalogToggleActiveRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.DocumentTypes.FirstOrDefaultAsync(d => d.DocumentTypeId == id, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.DocumentNotFound", ErrorKind.NotFound));
        }

        if (!request.IsActive && entity.RequiresCustomDescription)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.ProtectedOtherLocked", ErrorKind.Unprocessable));
        }

        if (!request.IsActive && entity.VisibleToIndividualShipper)
        {
            var otherIndividualCount = await db.DocumentTypes
                .AsNoTracking()
                .CountAsync(d => d.DocumentTypeId != id && d.IsActive && d.VisibleToIndividualShipper, ct);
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

        var previous = new { entity.Code, entity.IsActive };
        var nowUtc = timeProvider.GetUtcNow();
        entity.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.DocumentsKey,
            nameof(DocumentType),
            entity.DocumentTypeId,
            request.IsActive ? "DOCUMENT_TYPE_ACTIVATED" : "DOCUMENT_TYPE_DEACTIVATED",
            $"{(request.IsActive ? "Activated" : "Deactivated")} document type {entity.Code}",
            previous,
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

        var rows = await db.DocumentTypes.ToListAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();
        if (CargoCatalogSupport.ApplySequentialSortOrder(
                rows,
                request.OrderedIds,
                x => x.DocumentTypeId,
                x => x.RequiresCustomDescription,
                (x, order, ts) => x.SetSortOrder(order, ts),
                nowUtc) is { } reorderErr)
        {
            return Result<bool>.Failure(reorderErr);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(CargoCatalogSupport.DocumentsKey, nowUtc, ct);
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    internal static DocumentTypeDto ToDto(DocumentType d, int activeRulesCount = 0) => new(
        d.DocumentTypeId,
        d.Code,
        d.NameAr,
        d.NameEn,
        d.RequiresCustomDescription,
        d.VisibleToIndividualShipper,
        d.SortOrder,
        d.IsActive,
        d.RowVersion.ToString(),
        activeRulesCount);
}
