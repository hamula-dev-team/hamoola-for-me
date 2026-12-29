using System.Data;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Governance;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Governance;

/// <summary>
/// SuperAdmin management of publishing policies (<c>Audience</c>, <c>Distribution</c>, <c>Pricing</c>)
/// and role operation/commission policies (<c>ActorOperationPolicies</c>).
/// </summary>
internal sealed class GovernancePoliciesService(
    IAdministrationDbContext db,
    ICurrentActorContext actor,
    GovernanceAccessGuard guard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    private const string AudienceCatalogKey = "PUBLISHING_AUDIENCE_POLICIES";
    private const string DistributionCatalogKey = "PUBLISHING_DISTRIBUTION_POLICIES";
    private const string PricingCatalogKey = "PRICING_MODE_POLICIES";
    private const string ActorsCatalogKey = "ACTOR_OPERATION_POLICIES";

    private static readonly string[] PolicyCatalogKeys =
    [
        AudienceCatalogKey,
        DistributionCatalogKey,
        PricingCatalogKey,
        ActorsCatalogKey,
    ];

    public async Task<Result<PolicyVersionsDto>> GetVersionAsync(CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<PolicyVersionsDto>.Failure(err);

        var sum = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => PolicyCatalogKeys.Contains(v.CatalogKey))
            .SumAsync(v => v.CurrentVersion, ct);

        var combined = Math.Max(1L, sum - (PolicyCatalogKeys.Length - 1));
        return Result<PolicyVersionsDto>.Success(new PolicyVersionsDto(combined));
    }

    public async Task<Result<IReadOnlyList<PublishingPolicyMatrixDto>>> ListMatrixAsync(
        string tab,
        CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<IReadOnlyList<PublishingPolicyMatrixDto>>.Failure(err);

        var normalized = tab.Trim().ToLowerInvariant();
        IReadOnlyList<PublishingMatrixPolicyBase> rows = normalized switch
        {
            "audience" => await db.PublishingAudiencePolicies.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct),
            "distribution" => await db.PublishingDistributionPolicies.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct),
            "pricing" => await db.PricingModePolicies.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct),
            _ => [],
        };

        if (normalized is not ("audience" or "distribution" or "pricing"))
        {
            return Result<IReadOnlyList<PublishingPolicyMatrixDto>>.Failure(
                new DomainError("Administration.Governance.InvalidPolicyTab", ErrorKind.Validation));
        }

        return Result<IReadOnlyList<PublishingPolicyMatrixDto>>.Success(rows.Select(MapMatrix).ToList());
    }

    public async Task<Result<IReadOnlyList<ActorOperationPolicyDto>>> ListActorsAsync(CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<IReadOnlyList<ActorOperationPolicyDto>>.Failure(err);

        var rows = await db.ActorOperationPolicies
            .AsNoTracking()
            .OrderBy(x => x.ActorRoleCode)
            .ToListAsync(ct);

        return Result<IReadOnlyList<ActorOperationPolicyDto>>.Success(rows.Select(MapActor).ToList());
    }

    /// <summary>Read-only commission policy list for FinanceAdmin and SuperAdmin reconciliation.</summary>
    public async Task<Result<IReadOnlyList<ActorOperationPolicyDto>>> ListActorsForFinanceAsync(CancellationToken ct = default)
    {
        if (guard.EnsureFinanceAdminOrSuperAdmin() is { } err) return Result<IReadOnlyList<ActorOperationPolicyDto>>.Failure(err);

        var rows = await db.ActorOperationPolicies
            .AsNoTracking()
            .OrderBy(x => x.ActorRoleCode)
            .ToListAsync(ct);

        return Result<IReadOnlyList<ActorOperationPolicyDto>>.Success(rows.Select(MapActor).ToList());
    }

    /// <summary>Audit trail for marketplace policy and commission rate updates.</summary>
    public async Task<Result<IReadOnlyList<PolicyAuditLogDto>>> ListAuditLogAsync(
        string? scope = null,
        CancellationToken ct = default)
    {
        var isCommissionsOnly = string.Equals(scope?.Trim(), "commissions", StringComparison.OrdinalIgnoreCase);
        var authErr = isCommissionsOnly
            ? guard.EnsureFinanceAdminOrSuperAdmin()
            : guard.EnsureSuperAdmin();
        if (authErr is not null) return Result<IReadOnlyList<PolicyAuditLogDto>>.Failure(authErr);

        var query = db.AdminAuditLogs.AsNoTracking();
        query = isCommissionsOnly
            ? query.Where(x => x.TargetEntityType == "ActorOperationPolicy")
            : query.Where(x => x.TargetEntityType == "ActorOperationPolicy" || x.TargetEntityType.StartsWith("PolicyMatrix:"));

        var logs = await query
            .OrderByDescending(x => x.OccurredAtUtc)
            .Take(100)
            .Select(x => new PolicyAuditLogDto(
                x.AuditId,
                x.TargetEntityType,
                x.TargetEntityId,
                x.ActionCode,
                x.Summary,
                x.Reason,
                x.PreviousStateJson,
                x.NewStateJson,
                x.ActorUserId,
                x.ActorRole,
                x.OccurredAtUtc))
            .ToListAsync(ct);

        return Result<IReadOnlyList<PolicyAuditLogDto>>.Success(logs);
    }

    public async Task<Result<PublishingPolicyMatrixDto>> UpdateMatrixAsync(
        string tab,
        string code,
        UpdateMatrixPolicyRequest req,
        CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<PublishingPolicyMatrixDto>.Failure(err);

        var normalizedTab = tab.Trim().ToLowerInvariant();
        var trimmedCode = code.Trim();
        if (string.IsNullOrWhiteSpace(req.NameAr) || string.IsNullOrWhiteSpace(req.NameEn))
        {
            return Result<PublishingPolicyMatrixDto>.Failure(
                new DomainError("Administration.Governance.NamesRequired", ErrorKind.Validation));
        }

        if (ValidateMatrixLockRules(normalizedTab, trimmedCode, req) is { } lockErr)
        {
            return Result<PublishingPolicyMatrixDto>.Failure(lockErr);
        }

        if ((req.IsDefaultForIndividualShipper && !req.AllowedForIndividualShipper)
            || (req.IsDefaultForCommercialShipper && !req.AllowedForCommercialShipper)
            || (req.IsDefaultForOutboundPartner && !req.AllowedForOutboundPartner))
        {
            return Result<PublishingPolicyMatrixDto>.Failure(
                new DomainError("Administration.Governance.DefaultRequiresAllowed", ErrorKind.Unprocessable));
        }

        return await db.ExecuteInTransactionAsync(IsolationLevel.Serializable, async token =>
        {
            var allRows = await LoadMatrixEntitiesForTabAsync(normalizedTab, token);
            if (allRows is null)
            {
                return Result<PublishingPolicyMatrixDto>.Failure(
                    new DomainError("Administration.Governance.InvalidPolicyTab", ErrorKind.Validation));
            }

            var target = allRows.FirstOrDefault(r => string.Equals(r.Code, trimmedCode, StringComparison.OrdinalIgnoreCase));
            if (target is null)
            {
                return Result<PublishingPolicyMatrixDto>.Failure(
                    new DomainError("Administration.Governance.PolicyNotFound", ErrorKind.NotFound));
            }

            if (mutationSupport.ApplyExpectedRowVersion(target, req.RowVersion) is { } rvErr)
            {
                return Result<PublishingPolicyMatrixDto>.Failure(rvErr);
            }

            var isSensitive = (target.IsActive && !req.IsActive)
                || (target.AllowedForIndividualShipper && !req.AllowedForIndividualShipper)
                || (target.AllowedForCommercialShipper && !req.AllowedForCommercialShipper)
                || (target.AllowedForOutboundPartner && !req.AllowedForOutboundPartner);

            if (isSensitive && (string.IsNullOrWhiteSpace(req.AuditReason) || req.AuditReason.Trim().Length < 5))
            {
                return Result<PublishingPolicyMatrixDto>.Failure(
                    new DomainError("Administration.Governance.AuditReasonRequired", ErrorKind.Validation));
            }

            if (WouldLeaveAnyActorWithoutActiveOption(allRows, target, req.IsActive,
                    req.AllowedForIndividualShipper, req.AllowedForCommercialShipper, req.AllowedForOutboundPartner))
            {
                return Result<PublishingPolicyMatrixDto>.Failure(
                    new DomainError("Administration.Governance.LastActivePolicyLocked", ErrorKind.Unprocessable));
            }

            var nowUtc = timeProvider.GetUtcNow();
            var previousState = MapMatrix(target);

            // Switch default flag safely inside the transaction before saving so partial unique indexes never conflict.
            var defaultSwitched = false;
            if (req.IsDefaultForIndividualShipper && !target.IsDefaultForIndividualShipper)
            {
                foreach (var other in allRows.Where(r => r.Code != target.Code && r.IsDefaultForIndividualShipper))
                {
                    other.ClearDefaultForIndividual(nowUtc);
                    defaultSwitched = true;
                }
            }
            if (req.IsDefaultForCommercialShipper && !target.IsDefaultForCommercialShipper)
            {
                foreach (var other in allRows.Where(r => r.Code != target.Code && r.IsDefaultForCommercialShipper))
                {
                    other.ClearDefaultForCommercial(nowUtc);
                    defaultSwitched = true;
                }
            }
            if (req.IsDefaultForOutboundPartner && !target.IsDefaultForOutboundPartner)
            {
                foreach (var other in allRows.Where(r => r.Code != target.Code && r.IsDefaultForOutboundPartner))
                {
                    other.ClearDefaultForOutbound(nowUtc);
                    defaultSwitched = true;
                }
            }

            if (defaultSwitched)
            {
                await db.SaveChangesAsync(token);
            }

            target.UpdateMatrix(
                req.NameAr,
                req.NameEn,
                req.DescriptionAr,
                req.DescriptionEn,
                req.AllowedForIndividualShipper,
                req.IsDefaultForIndividualShipper,
                req.AllowedForCommercialShipper,
                req.IsDefaultForCommercialShipper,
                req.AllowedForOutboundPartner,
                req.IsDefaultForOutboundPartner,
                req.SortOrder,
                req.IsActive,
                actor.ActorUserId ?? Guid.Empty,
                nowUtc);

            var catalogKey = ResolveCatalogKey(normalizedTab);
            await mutationSupport.BumpVersionAndAuditAsync(
                catalogKey,
                entityType: $"PolicyMatrix:{normalizedTab}",
                entityId: target.ToAuditTargetGuid(normalizedTab),
                actionCode: "POLICY_MATRIX_UPDATED",
                summary: $"Updated {normalizedTab} policy '{target.Code}'",
                previousState: previousState,
                newState: MapMatrix(target),
                nowUtc: nowUtc,
                ct: token,
                reason: req.AuditReason);

            try
            {
                await db.SaveChangesAsync(token);
            }
            catch (DbUpdateConcurrencyException)
            {
                return Result<PublishingPolicyMatrixDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
            }

            return Result<PublishingPolicyMatrixDto>.Success(MapMatrix(target));
        }, ct);
    }

    public async Task<Result<ActorOperationPolicyDto>> UpdateActorAsync(
        string roleCode,
        UpdateActorPolicyRequest req,
        CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<ActorOperationPolicyDto>.Failure(err);

        if (string.IsNullOrWhiteSpace(req.NameAr) || string.IsNullOrWhiteSpace(req.NameEn))
        {
            return Result<ActorOperationPolicyDto>.Failure(
                new DomainError("Administration.Governance.NamesRequired", ErrorKind.Validation));
        }

        if ((req.OwnerCommissionRate.HasValue && req.OwnerCommissionRate.Value is < 0m or > 1m)
            || (req.ProviderCommissionRate.HasValue && req.ProviderCommissionRate.Value is < 0m or > 1m))
        {
            return Result<ActorOperationPolicyDto>.Failure(
                new DomainError("Administration.Governance.InvalidCommissionRate", ErrorKind.Validation));
        }

        if (req.MaxPublishedLoadsOverride is not null && req.MaxPublishedLoadsOverride < 1)
        {
            return Result<ActorOperationPolicyDto>.Failure(
                new DomainError("Administration.Governance.InvalidOverrideLimit", ErrorKind.Validation));
        }

        var trimmedRole = roleCode.Trim();
        if (ValidateActorRoleBoundary(trimmedRole, req) is { } boundaryErr)
        {
            return Result<ActorOperationPolicyDto>.Failure(boundaryErr);
        }

        var entity = await db.ActorOperationPolicies
            .FirstOrDefaultAsync(x => x.ActorRoleCode == trimmedRole, ct);
        if (entity is null)
        {
            return Result<ActorOperationPolicyDto>.Failure(
                new DomainError("Administration.Governance.PolicyNotFound", ErrorKind.NotFound));
        }

        var modeRes = ResolveAndValidateMaxPendingBidsPolicy(entity, req.MaxPendingBidsMode, req.MaxPendingBidsOverride);
        if (!modeRes.IsSuccess)
        {
            return Result<ActorOperationPolicyDto>.Failure(modeRes.Error!);
        }

        var (effectiveMaxPendingMode, effectiveMaxPendingOverride) = modeRes.Value;

        if (mutationSupport.ApplyExpectedRowVersion(entity, req.RowVersion) is { } rvErr)
        {
            return Result<ActorOperationPolicyDto>.Failure(rvErr);
        }

        var effectiveOwnerRate = req.OwnerCommissionRate ?? entity.OwnerCommissionRate;
        var effectiveProviderRate = req.ProviderCommissionRate ?? entity.ProviderCommissionRate;
        var effectiveCanTopup = req.CanTopupWallet ?? entity.CanTopupWallet;
        var effectiveCanWithdraw = req.CanWithdrawPayout ?? entity.CanWithdrawPayout;

        var isSensitive = entity.OwnerCommissionRate != decimal.Round(effectiveOwnerRate, 4, MidpointRounding.AwayFromZero)
            || entity.ProviderCommissionRate != decimal.Round(effectiveProviderRate, 4, MidpointRounding.AwayFromZero)
            || (entity.IsActive && !req.IsActive)
            || (entity.CanCreateAndPublishLoads && !req.CanCreateAndPublishLoads)
            || (entity.CanUsePrivateNetwork && !req.CanUsePrivateNetwork)
            || (entity.CanPlaceBids && !req.CanPlaceBids)
            || (entity.CanInstantBook && !req.CanInstantBook)
            || (entity.CanRequestReversal && !req.CanRequestReversal)
            || (entity.CanTopupWallet && !effectiveCanTopup)
            || (entity.CanWithdrawPayout && !effectiveCanWithdraw)
            || (!string.Equals(entity.MaxPendingBidsMode, "Unlimited", StringComparison.Ordinal)
                && string.Equals(effectiveMaxPendingMode, "Unlimited", StringComparison.Ordinal))
            || (string.Equals(entity.MaxPendingBidsMode, "Unlimited", StringComparison.Ordinal)
                && !string.Equals(effectiveMaxPendingMode, "Unlimited", StringComparison.Ordinal));

        if (isSensitive && (string.IsNullOrWhiteSpace(req.AuditReason) || req.AuditReason.Trim().Length < 5))
        {
            return Result<ActorOperationPolicyDto>.Failure(
                new DomainError("Administration.Governance.AuditReasonRequired", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var prev = MapActor(entity);

        entity.Update(
            req.NameAr,
            req.NameEn,
            effectiveOwnerRate,
            effectiveProviderRate,
            req.CanCreateAndPublishLoads,
            req.CanUsePrivateNetwork,
            req.CanPlaceBids,
            req.CanInstantBook,
            req.CanRequestReversal,
            effectiveCanTopup,
            effectiveCanWithdraw,
            req.MaxPublishedLoadsOverride,
            effectiveMaxPendingMode,
            effectiveMaxPendingOverride,
            req.IsActive,
            actor.ActorUserId ?? Guid.Empty,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            ActorsCatalogKey,
            entityType: "ActorOperationPolicy",
            entityId: entity.ToAuditTargetGuid(),
            actionCode: "ACTOR_POLICY_UPDATED",
            summary: $"Updated actor policy '{entity.ActorRoleCode}'",
            previousState: prev,
            newState: MapActor(entity),
            nowUtc: nowUtc,
            ct: ct,
            reason: req.AuditReason);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<ActorOperationPolicyDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<ActorOperationPolicyDto>.Success(MapActor(entity));
    }

    /// <summary>Updates financial commission rates and wallet permissions only (SuperAdmin Only).</summary>
    public async Task<Result<ActorOperationPolicyDto>> UpdateActorFinanceAsync(
        string roleCode,
        UpdateActorFinanceSettingsRequest req,
        CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<ActorOperationPolicyDto>.Failure(err);

        var trimmedRole = roleCode.Trim();
        var ownerRate = trimmedRole == "IndependentDriver" ? 0m : req.OwnerCommissionRate;
        var providerRate = trimmedRole is "IndividualShipper" or "CommercialShipper" ? 0m : req.ProviderCommissionRate;

        if (ownerRate is < 0m or > 1m || providerRate is < 0m or > 1m)
        {
            return Result<ActorOperationPolicyDto>.Failure(
                new DomainError("Administration.Governance.InvalidCommissionRate", ErrorKind.Validation));
        }

        var entity = await db.ActorOperationPolicies
            .FirstOrDefaultAsync(x => x.ActorRoleCode == trimmedRole, ct);
        if (entity is null)
        {
            return Result<ActorOperationPolicyDto>.Failure(
                new DomainError("Administration.Governance.PolicyNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(entity, req.RowVersion) is { } rvErr)
        {
            return Result<ActorOperationPolicyDto>.Failure(rvErr);
        }

        var roundedOwner = decimal.Round(ownerRate, 4, MidpointRounding.AwayFromZero);
        var roundedProv = decimal.Round(providerRate, 4, MidpointRounding.AwayFromZero);
        var changed = entity.OwnerCommissionRate != roundedOwner
            || entity.ProviderCommissionRate != roundedProv
            || entity.CanTopupWallet != req.CanTopupWallet
            || entity.CanWithdrawPayout != req.CanWithdrawPayout;

        if (changed && (string.IsNullOrWhiteSpace(req.AuditReason) || req.AuditReason.Trim().Length < 5))
        {
            return Result<ActorOperationPolicyDto>.Failure(
                new DomainError("Administration.Governance.AuditReasonRequired", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var prev = MapActor(entity);

        entity.Update(
            entity.NameAr,
            entity.NameEn,
            roundedOwner,
            roundedProv,
            entity.CanCreateAndPublishLoads,
            entity.CanUsePrivateNetwork,
            entity.CanPlaceBids,
            entity.CanInstantBook,
            entity.CanRequestReversal,
            req.CanTopupWallet,
            req.CanWithdrawPayout,
            entity.MaxPublishedLoadsOverride,
            entity.MaxPendingBidsMode,
            entity.MaxPendingBidsOverride,
            entity.IsActive,
            actor.ActorUserId ?? Guid.Empty,
            nowUtc);

        await mutationSupport.BumpVersionAndAuditAsync(
            ActorsCatalogKey,
            entityType: "ActorOperationPolicy",
            entityId: entity.ToAuditTargetGuid(),
            actionCode: "ACTOR_COMMISSION_UPDATED",
            summary: $"Updated finance commissions/wallet settings for '{entity.ActorRoleCode}'",
            previousState: prev,
            newState: MapActor(entity),
            nowUtc: nowUtc,
            ct: ct,
            reason: req.AuditReason);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<ActorOperationPolicyDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<ActorOperationPolicyDto>.Success(MapActor(entity));
    }

    public async Task<Result<object>> ToggleActiveAsync(
        string tab,
        string code,
        TogglePolicyActiveRequest req,
        CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<object>.Failure(err);

        var normalizedTab = tab.Trim().ToLowerInvariant();
        var trimmedCode = code.Trim();
        var nowUtc = timeProvider.GetUtcNow();

        if (normalizedTab == "actors")
        {
            var actorPolicy = await db.ActorOperationPolicies
                .FirstOrDefaultAsync(x => x.ActorRoleCode == trimmedCode, ct);
            if (actorPolicy is null)
            {
                return Result<object>.Failure(
                    new DomainError("Administration.Governance.PolicyNotFound", ErrorKind.NotFound));
            }

            if (mutationSupport.ApplyExpectedRowVersion(actorPolicy, req.RowVersion) is { } rvErr)
            {
                return Result<object>.Failure(rvErr);
            }

            var nextActive = !actorPolicy.IsActive;
            if (!nextActive && (string.IsNullOrWhiteSpace(req.AuditReason) || req.AuditReason.Trim().Length < 5))
            {
                return Result<object>.Failure(
                    new DomainError("Administration.Governance.AuditReasonRequired", ErrorKind.Validation));
            }

            var prev = MapActor(actorPolicy);
            actorPolicy.SetActive(nextActive, actor.ActorUserId ?? Guid.Empty, nowUtc);
            await mutationSupport.BumpVersionAndAuditAsync(
                ActorsCatalogKey,
                entityType: "ActorOperationPolicy",
                entityId: actorPolicy.ToAuditTargetGuid(),
                actionCode: nextActive ? "ACTOR_POLICY_ACTIVATED" : "ACTOR_POLICY_DEACTIVATED",
                summary: $"Toggled actor policy '{actorPolicy.ActorRoleCode}' active={nextActive}",
                previousState: prev,
                newState: MapActor(actorPolicy),
                nowUtc: nowUtc,
                ct: ct,
                reason: req.AuditReason);

            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateConcurrencyException)
            {
                return Result<object>.Failure(CatalogMutationSupport.ConcurrencyConflict());
            }

            return Result<object>.Success(MapActor(actorPolicy));
        }

        var rows = await LoadMatrixEntitiesForTabAsync(normalizedTab, ct);
        if (rows is null)
        {
            return Result<object>.Failure(
                new DomainError("Administration.Governance.InvalidPolicyTab", ErrorKind.Validation));
        }

        var target = rows.FirstOrDefault(r => string.Equals(r.Code, trimmedCode, StringComparison.OrdinalIgnoreCase));
        if (target is null)
        {
            return Result<object>.Failure(
                new DomainError("Administration.Governance.PolicyNotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(target, req.RowVersion) is { } matrixRvErr)
        {
            return Result<object>.Failure(matrixRvErr);
        }

        var nextMatrixActive = !target.IsActive;
        if (!nextMatrixActive)
        {
            if (string.IsNullOrWhiteSpace(req.AuditReason) || req.AuditReason.Trim().Length < 5)
            {
                return Result<object>.Failure(
                    new DomainError("Administration.Governance.AuditReasonRequired", ErrorKind.Validation));
            }

            if (WouldLeaveAnyActorWithoutActiveOption(rows, target, nextActive: false,
                    target.AllowedForIndividualShipper, target.AllowedForCommercialShipper, target.AllowedForOutboundPartner))
            {
                return Result<object>.Failure(
                    new DomainError("Administration.Governance.LastActivePolicyLocked", ErrorKind.Unprocessable));
            }
        }

        var prevMatrix = MapMatrix(target);
        target.SetActive(nextMatrixActive, actor.ActorUserId ?? Guid.Empty, nowUtc);
        await mutationSupport.BumpVersionAndAuditAsync(
            ResolveCatalogKey(normalizedTab),
            entityType: $"PolicyMatrix:{normalizedTab}",
            entityId: target.ToAuditTargetGuid(normalizedTab),
            actionCode: nextMatrixActive ? "POLICY_MATRIX_ACTIVATED" : "POLICY_MATRIX_DEACTIVATED",
            summary: $"Toggled {normalizedTab} policy '{target.Code}' active={nextMatrixActive}",
            previousState: prevMatrix,
            newState: MapMatrix(target),
            nowUtc: nowUtc,
            ct: ct,
            reason: req.AuditReason);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<object>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        return Result<object>.Success(MapMatrix(target));
    }

    public async Task<Result<IReadOnlyList<PublishingPolicyMatrixDto>>> ReorderMatrixAsync(
        string tab,
        ReorderPolicyMatrixRequest req,
        CancellationToken ct = default)
    {
        if (guard.EnsureSuperAdmin() is { } err) return Result<IReadOnlyList<PublishingPolicyMatrixDto>>.Failure(err);

        var normalizedTab = tab.Trim().ToLowerInvariant();
        var rows = await LoadMatrixEntitiesForTabAsync(normalizedTab, ct);
        if (rows is null)
        {
            return Result<IReadOnlyList<PublishingPolicyMatrixDto>>.Failure(
                new DomainError("Administration.Governance.InvalidPolicyTab", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var actorId = actor.ActorUserId ?? Guid.Empty;
        var map = rows.ToDictionary(r => r.Code, StringComparer.OrdinalIgnoreCase);

        var order = 1;
        foreach (var code in req.OrderedCodes)
        {
            if (map.TryGetValue(code.Trim(), out var row))
            {
                row.SetSortOrder(order++, actorId, nowUtc);
            }
        }
        foreach (var remaining in rows.Where(r => !req.OrderedCodes.Contains(r.Code, StringComparer.OrdinalIgnoreCase)))
        {
            remaining.SetSortOrder(order++, actorId, nowUtc);
        }

        await mutationSupport.BumpCatalogVersionOnlyAsync(ResolveCatalogKey(normalizedTab), nowUtc, ct);
        await db.SaveChangesAsync(ct);

        return Result<IReadOnlyList<PublishingPolicyMatrixDto>>.Success(
            rows.OrderBy(r => r.SortOrder).Select(MapMatrix).ToList());
    }

    private async Task<List<PublishingMatrixPolicyBase>?> LoadMatrixEntitiesForTabAsync(
        string normalizedTab,
        CancellationToken ct)
    {
        return normalizedTab switch
        {
            "audience" => (await db.PublishingAudiencePolicies.OrderBy(x => x.SortOrder).ToListAsync(ct))
                .Cast<PublishingMatrixPolicyBase>().ToList(),
            "distribution" => (await db.PublishingDistributionPolicies.OrderBy(x => x.SortOrder).ToListAsync(ct))
                .Cast<PublishingMatrixPolicyBase>().ToList(),
            "pricing" => (await db.PricingModePolicies.OrderBy(x => x.SortOrder).ToListAsync(ct))
                .Cast<PublishingMatrixPolicyBase>().ToList(),
            _ => null,
        };
    }

    private static string ResolveCatalogKey(string normalizedTab) => normalizedTab switch
    {
        "audience" => AudienceCatalogKey,
        "distribution" => DistributionCatalogKey,
        "pricing" => PricingCatalogKey,
        _ => ActorsCatalogKey,
    };

    private static DomainError? ValidateMatrixLockRules(
        string normalizedTab,
        string code,
        UpdateMatrixPolicyRequest req)
    {
        if (normalizedTab == "audience"
            && string.Equals(code, "TransportPartnersOnly", StringComparison.OrdinalIgnoreCase)
            && req.AllowedForOutboundPartner)
        {
            return new DomainError("Administration.Governance.OutboundForbidsTransportPartners", ErrorKind.Unprocessable);
        }

        if (normalizedTab == "distribution"
            && !string.Equals(code, "OpenMarketplaceOnly", StringComparison.OrdinalIgnoreCase)
            && (req.AllowedForIndividualShipper || req.AllowedForCommercialShipper))
        {
            return new DomainError("Administration.Governance.PrivateNetworkPartnersOnly", ErrorKind.Unprocessable);
        }

        return null;
    }

    private static DomainError? ValidateActorRoleBoundary(string roleCode, UpdateActorPolicyRequest req)
    {
        if (roleCode is "IndividualShipper" or "CommercialShipper"
            && (req.CanUsePrivateNetwork || req.CanPlaceBids || req.CanInstantBook))
        {
            return new DomainError("Administration.Governance.ShipperCapabilityLocked", ErrorKind.Unprocessable);
        }

        if (roleCode == "IndependentDriver"
            && (req.CanCreateAndPublishLoads || req.CanUsePrivateNetwork))
        {
            return new DomainError("Administration.Governance.DriverCapabilityLocked", ErrorKind.Unprocessable);
        }

        return null;
    }

    private static bool WouldLeaveAnyActorWithoutActiveOption(
        IReadOnlyList<PublishingMatrixPolicyBase> allRows,
        PublishingMatrixPolicyBase target,
        bool nextActive,
        bool nextInd,
        bool nextCom,
        bool nextOut)
    {
        var simulated = allRows.Select(r =>
            r.Code == target.Code
                ? (IsActive: nextActive, Ind: nextInd, Com: nextCom, Out: nextOut)
                : (IsActive: r.IsActive, Ind: r.AllowedForIndividualShipper, Com: r.AllowedForCommercialShipper, Out: r.AllowedForOutboundPartner))
            .Where(x => x.IsActive)
            .ToList();

        return !simulated.Any(x => x.Ind) || !simulated.Any(x => x.Com) || !simulated.Any(x => x.Out);
    }

    public static PublishingPolicyMatrixDto MapMatrix(PublishingMatrixPolicyBase entity) => new(
        entity.Code,
        entity.NameAr,
        entity.NameEn,
        entity.DescriptionAr,
        entity.DescriptionEn,
        entity.AllowedForIndividualShipper,
        entity.IsDefaultForIndividualShipper,
        entity.AllowedForCommercialShipper,
        entity.IsDefaultForCommercialShipper,
        entity.AllowedForOutboundPartner,
        entity.IsDefaultForOutboundPartner,
        entity.IconKey,
        entity.SortOrder,
        entity.IsActive,
        entity.UpdatedAtUtc,
        entity.RowVersion.ToString());

    private static Result<(string Mode, int? Override)> ResolveAndValidateMaxPendingBidsPolicy(
        ActorOperationPolicy existing,
        string? requestedMode,
        int? requestedOverride)
    {
        if (string.IsNullOrWhiteSpace(requestedMode))
        {
            // Backwards-compatible legacy callers (prior to P0-1C UI update):
            // - positive override => CustomLimit
            // - null override when already Unlimited => keep Unlimited (never strip silently)
            // - null override otherwise => InheritDefault
            if (requestedOverride.HasValue)
            {
                return requestedOverride.Value >= 1
                    ? Result<(string, int?)>.Success(("CustomLimit", requestedOverride.Value))
                    : Result<(string, int?)>.Failure(
                        new DomainError("Administration.Governance.InvalidOverrideLimit", ErrorKind.Validation));
            }

            return string.Equals(existing.MaxPendingBidsMode, "Unlimited", StringComparison.Ordinal)
                ? Result<(string, int?)>.Success(("Unlimited", null))
                : Result<(string, int?)>.Success(("InheritDefault", null));
        }

        var normalized = requestedMode.Trim();
        return normalized switch
        {
            "InheritDefault" when requestedOverride is null
                => Result<(string, int?)>.Success(("InheritDefault", null)),
            "CustomLimit" when requestedOverride is >= 1
                => Result<(string, int?)>.Success(("CustomLimit", requestedOverride.Value)),
            "Unlimited" when requestedOverride is null
                => Result<(string, int?)>.Success(("Unlimited", null)),
            _ => Result<(string, int?)>.Failure(
                new DomainError("Administration.Governance.InvalidMaxPendingBidsPolicy", ErrorKind.Validation)),
        };
    }

    private static ActorOperationPolicyDto MapActor(ActorOperationPolicy entity) => new(
        entity.ActorRoleCode,
        entity.NameAr,
        entity.NameEn,
        entity.OwnerCommissionRate,
        entity.ProviderCommissionRate,
        entity.CanCreateAndPublishLoads,
        entity.CanUsePrivateNetwork,
        entity.CanPlaceBids,
        entity.CanInstantBook,
        entity.CanRequestReversal,
        entity.CanTopupWallet,
        entity.CanWithdrawPayout,
        entity.MaxPublishedLoadsOverride,
        entity.MaxPendingBidsOverride,
        entity.IsActive,
        entity.UpdatedAtUtc,
        entity.RowVersion.ToString(),
        entity.MaxPendingBidsMode);
}
