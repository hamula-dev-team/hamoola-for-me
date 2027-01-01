using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs;

/// <summary>Manages declarative conditional document requirement rules linking DocumentTypes to freight triggers.</summary>
internal sealed class DocumentRequirementRulesService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    ICurrentActorContext actorContext,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<DocumentRequirementRuleDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<DocumentRequirementRuleDto>>.Failure(accessErr);
        }

        var rows = await db.DocumentRequirementRules
            .AsNoTracking()
            .OrderBy(r => r.SortOrder)
            .ThenBy(r => r.TriggerKind)
            .ToListAsync(ct);

        var docMap = await db.DocumentTypes
            .AsNoTracking()
            .ToDictionaryAsync(d => d.DocumentTypeId, ct);

        var catMap = await db.CargoCategories
            .AsNoTracking()
            .ToDictionaryAsync(c => c.CargoCategoryId, c => (c.NameAr, c.NameEn), ct);
        var bodyMap = await db.BodyTypes
            .AsNoTracking()
            .ToDictionaryAsync(b => b.BodyTypeId, b => (b.NameAr, b.NameEn), ct);
        var trailerMap = await db.TrailerTypes
            .AsNoTracking()
            .ToDictionaryAsync(t => t.TrailerTypeId, t => (t.NameAr, t.NameEn), ct);

        var result = rows.Select(r =>
        {
            docMap.TryGetValue(r.DocumentTypeId, out var dt);
            string? refAr = null;
            string? refEn = null;
            if (r.TriggerRefId.HasValue)
            {
                if (r.TriggerKind == "CargoCategory" && catMap.TryGetValue(r.TriggerRefId.Value, out var cv))
                {
                    (refAr, refEn) = cv;
                }
                else if (r.TriggerKind == "BodyType" && bodyMap.TryGetValue(r.TriggerRefId.Value, out var bv))
                {
                    (refAr, refEn) = bv;
                }
                else if (r.TriggerKind == "TrailerType" && trailerMap.TryGetValue(r.TriggerRefId.Value, out var tv))
                {
                    (refAr, refEn) = tv;
                }
            }

            return ToDto(r, dt, refAr, refEn);
        }).ToList();

        return Result<IReadOnlyList<DocumentRequirementRuleDto>>.Success(result);
    }

    public async Task<Result<DocumentRequirementRuleDto>> CreateAsync(
        DocumentRequirementRuleUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<DocumentRequirementRuleDto>.Failure(accessErr);
        }

        if (await ValidateRequestAsync(request, null, ct) is { } valErr)
        {
            return Result<DocumentRequirementRuleDto>.Failure(valErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var entity = DocumentRequirementRule.Create(
            request.DocumentTypeId,
            request.TriggerKind,
            request.TriggerRefId,
            request.RequirementStage,
            request.NotesAr,
            request.NotesEn,
            request.SortOrder,
            nowUtc);

        db.DocumentRequirementRules.Add(entity);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.DocumentsKey,
            nameof(DocumentRequirementRule),
            entity.RuleId,
            "DOCUMENT_REQUIREMENT_RULE_CREATED",
            $"Created rule {entity.TriggerKind} -> {entity.RequirementStage}",
            null,
            new { entity.DocumentTypeId, entity.TriggerKind, entity.TriggerRefId, entity.RequirementStage },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<DocumentRequirementRuleDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateRule", ErrorKind.Conflict));
        }

        var docType = await db.DocumentTypes.AsNoTracking()
            .FirstOrDefaultAsync(d => d.DocumentTypeId == entity.DocumentTypeId, ct);
        return Result<DocumentRequirementRuleDto>.Success(ToDto(entity, docType, null, null));
    }

    public async Task<Result<DocumentRequirementRuleDto>> UpdateAsync(
        Guid ruleId,
        DocumentRequirementRuleUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<DocumentRequirementRuleDto>.Failure(accessErr);
        }

        var entity = await db.DocumentRequirementRules.FirstOrDefaultAsync(r => r.RuleId == ruleId, ct);
        if (entity is null)
        {
            return Result<DocumentRequirementRuleDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DocumentNotFound", ErrorKind.NotFound));
        }

        if (entity.IsArchived)
        {
            return Result<DocumentRequirementRuleDto>.Failure(
                new DomainError("Administration.CargoCatalogs.RuleArchived", ErrorKind.Conflict));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<DocumentRequirementRuleDto>.Failure(versionErr);
        }

        if (await ValidateRequestAsync(request, ruleId, ct) is { } valErr)
        {
            return Result<DocumentRequirementRuleDto>.Failure(valErr);
        }

        var previous = SnapshotRule(entity);
        var nowUtc = timeProvider.GetUtcNow();
        entity.Update(
            request.DocumentTypeId,
            request.TriggerKind,
            request.TriggerRefId,
            request.RequirementStage,
            request.NotesAr,
            request.NotesEn,
            request.SortOrder,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.DocumentsKey,
            nameof(DocumentRequirementRule),
            entity.RuleId,
            "DOCUMENT_REQUIREMENT_RULE_UPDATED",
            $"Updated rule {entity.TriggerKind} -> {entity.RequirementStage}",
            previous,
            SnapshotRule(entity),
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<DocumentRequirementRuleDto>.Failure(
                new DomainError("Administration.CargoCatalogs.DuplicateRule", ErrorKind.Conflict));
        }

        var docType = await db.DocumentTypes.AsNoTracking()
            .FirstOrDefaultAsync(d => d.DocumentTypeId == entity.DocumentTypeId, ct);
        return Result<DocumentRequirementRuleDto>.Success(ToDto(entity, docType, null, null));
    }

    public async Task<Result<bool>> ToggleActiveAsync(
        Guid ruleId,
        CatalogToggleActiveRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.DocumentRequirementRules.FirstOrDefaultAsync(r => r.RuleId == ruleId, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.DocumentNotFound", ErrorKind.NotFound));
        }

        if (entity.IsArchived)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.RuleArchived", ErrorKind.Conflict));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request.RowVersion) is { } versionErr)
        {
            return Result<bool>.Failure(versionErr);
        }

        if (request.IsActive)
        {
            var duplicate = await db.DocumentRequirementRules.AsNoTracking().AnyAsync(
                r => r.IsActive
                  && !r.IsArchived
                  && r.RuleId != ruleId
                  && r.DocumentTypeId == entity.DocumentTypeId
                  && r.TriggerKind == entity.TriggerKind
                  && r.TriggerRefId == entity.TriggerRefId,
                ct);
            if (duplicate)
            {
                return Result<bool>.Failure(
                    new DomainError("Administration.CargoCatalogs.DuplicateRule", ErrorKind.Conflict));
            }
        }

        var previous = SnapshotRule(entity);
        var nowUtc = timeProvider.GetUtcNow();
        entity.SetActive(request.IsActive, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.DocumentsKey,
            nameof(DocumentRequirementRule),
            entity.RuleId,
            request.IsActive ? "DOCUMENT_REQUIREMENT_RULE_ACTIVATED" : "DOCUMENT_REQUIREMENT_RULE_DEACTIVATED",
            $"Set rule active={request.IsActive}",
            previous,
            SnapshotRule(entity),
            nowUtc,
            ct);

        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    /// <summary>Archives a rule instead of physically deleting it, preserving full oldValues in AdminAuditLog (1C.1).</summary>
    public Task<Result<bool>> DeleteAsync(Guid ruleId, CancellationToken ct)
        => ArchiveAsync(ruleId, new ArchiveDocumentRequirementRuleRequest(), ct);

    public async Task<Result<bool>> ArchiveAsync(
        Guid ruleId,
        ArchiveDocumentRequirementRuleRequest? request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<bool>.Failure(accessErr);
        }

        var entity = await db.DocumentRequirementRules.FirstOrDefaultAsync(r => r.RuleId == ruleId, ct);
        if (entity is null)
        {
            return Result<bool>.Failure(
                new DomainError("Administration.CargoCatalogs.DocumentNotFound", ErrorKind.NotFound));
        }

        if (entity.IsArchived)
        {
            return Result<bool>.Success(true);
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, request?.RowVersion) is { } versionErr)
        {
            return Result<bool>.Failure(versionErr);
        }

        var previous = SnapshotRule(entity);
        var nowUtc = timeProvider.GetUtcNow();
        var reason = string.IsNullOrWhiteSpace(request?.Reason) ? null : request.Reason.Trim();
        entity.Archive(actorContext.ActorUserId ?? Guid.Empty, reason, nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            CargoCatalogSupport.DocumentsKey,
            nameof(DocumentRequirementRule),
            entity.RuleId,
            "DOCUMENT_REQUIREMENT_RULE_ARCHIVED",
            $"Archived rule {entity.TriggerKind} -> {entity.RequirementStage}",
            previous,
            SnapshotRule(entity),
            nowUtc,
            ct,
            reason: reason);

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

    private static object SnapshotRule(DocumentRequirementRule r) => new
    {
        r.DocumentTypeId,
        r.TriggerKind,
        r.TriggerRefId,
        r.RequirementStage,
        r.NotesAr,
        r.NotesEn,
        r.SortOrder,
        r.IsActive,
        r.IsArchived,
        r.ArchivedAtUtc,
        r.ArchiveReason,
    };

    private async Task<DomainError?> ValidateRequestAsync(
        DocumentRequirementRuleUpsertRequest request,
        Guid? excludingRuleId,
        CancellationToken ct)
    {
        var triggerKind = (request.TriggerKind ?? string.Empty).Trim();
        var stage = (request.RequirementStage ?? string.Empty).Trim();
        if (!DocumentRequirementRule.AllowedTriggerKinds.Contains(triggerKind)
            || !DocumentRequirementRule.AllowedRequirementStages.Contains(stage)
            || request.SortOrder < 0)
        {
            return new DomainError("Administration.CargoCatalogs.InvalidRule", ErrorKind.Validation);
        }

        var needsRef = DocumentRequirementRule.RefRequiredTriggerKinds.Contains(triggerKind);
        if ((needsRef && !request.TriggerRefId.HasValue) || (!needsRef && request.TriggerRefId.HasValue))
        {
            return new DomainError("Administration.CargoCatalogs.InvalidRule", ErrorKind.Validation);
        }

        var docType = await db.DocumentTypes.AsNoTracking()
            .FirstOrDefaultAsync(d => d.DocumentTypeId == request.DocumentTypeId && d.IsActive, ct);
        if (docType is null)
        {
            return new DomainError("Administration.CargoCatalogs.DocumentNotFound", ErrorKind.NotFound);
        }

        if (docType.RequiresCustomDescription)
        {
            return new DomainError("Administration.CargoCatalogs.CustomDocumentTypeNotAllowedInRule", ErrorKind.Unprocessable);
        }

        if (needsRef)
        {
            var refId = request.TriggerRefId!.Value;
            var refExists = triggerKind switch
            {
                "CargoCategory" => await db.CargoCategories.AsNoTracking().AnyAsync(c => c.CargoCategoryId == refId, ct),
                "BodyType" => await db.BodyTypes.AsNoTracking().AnyAsync(b => b.BodyTypeId == refId, ct),
                "TrailerType" => await db.TrailerTypes.AsNoTracking().AnyAsync(t => t.TrailerTypeId == refId, ct),
                _ => false,
            };
            if (!refExists)
            {
                return new DomainError("Administration.CargoCatalogs.InvalidRule", ErrorKind.Validation);
            }
        }

        var normalizedRef = needsRef ? request.TriggerRefId : null;
        var duplicate = await db.DocumentRequirementRules.AsNoTracking().AnyAsync(
            r => r.IsActive
              && !r.IsArchived
              && (!excludingRuleId.HasValue || r.RuleId != excludingRuleId.Value)
              && r.DocumentTypeId == request.DocumentTypeId
              && r.TriggerKind == triggerKind
              && r.TriggerRefId == normalizedRef,
            ct);
        if (duplicate)
        {
            return new DomainError("Administration.CargoCatalogs.DuplicateRule", ErrorKind.Conflict);
        }

        return null;
    }

    internal static DocumentRequirementRuleDto ToDto(
        DocumentRequirementRule r,
        DocumentType? docType,
        string? triggerRefNameAr,
        string? triggerRefNameEn) => new(
            r.RuleId,
            r.DocumentTypeId,
            docType?.Code ?? string.Empty,
            docType?.NameAr ?? string.Empty,
            docType?.NameEn ?? string.Empty,
            r.TriggerKind,
            r.TriggerRefId,
            triggerRefNameAr,
            triggerRefNameEn,
            r.RequirementStage,
            r.NotesAr,
            r.NotesEn,
            r.SortOrder,
            r.IsActive,
            r.RowVersion.ToString(),
            r.IsArchived,
            r.ArchivedAtUtc,
            r.ArchiveReason);
}
