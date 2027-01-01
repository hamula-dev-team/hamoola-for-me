using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.SecurityDeposits;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Finance.Application.Features.SecurityDeposits;

/// <summary>
/// Governs operational security deposits (dispute/violation collateral): policy versioning,
/// per-user field-level overrides, dispute locks, Maker-Checker adjudication, shortfall tracking,
/// single-fire edge replenishment alerts, and customer self-service deposit/refund.
/// </summary>
internal sealed class SecurityDepositService(
    IFinanceDbContext db,
    ICurrentActorContext actor,
    IAccountDisplayReader accountDisplayReader,
    SecurityDepositPolicyResolver resolver,
    DoubleEntryLedgerService ledgerService,
    IFinanceTransactionRunner transactionRunner,
    TimeProvider timeProvider,
    ISecurityDepositEligibilityReader? eligibilityReader = null,
    ILogger<SecurityDepositService>? logger = null,
    INotificationPublisher? notifications = null)
{
    private readonly ISecurityDepositEligibilityReader _eligibilityReader =
        eligibilityReader ?? new SecurityDepositEligibilityReader(db, resolver);

    public async Task<Result<SecurityDepositReadinessStatusDto>> GetReadinessStatusAsync(
        string currencyCode,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<SecurityDepositReadinessStatusDto>.Failure(guard.Error!);

        var currency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (currency is null)
        {
            return Result<SecurityDepositReadinessStatusDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var activePolicies = await db.SecurityDepositPolicies
            .AsNoTracking()
            .Where(p => p.CurrencyCode == currency
                && p.IsActive
                && p.EffectiveFromUtc <= nowUtc
                && (p.EffectiveToUtc == null || p.EffectiveToUtc > nowUtc))
            .ToListAsync(ct);

        string[] requiredRoles = ["IndividualShipper", "CommercialShipper", "IndependentDriver", "TransportPartner"];
        var roleItems = requiredRoles.Select(role =>
        {
            var match = activePolicies
                .Where(p => p.ActorRoleCode == role)
                .OrderByDescending(p => p.PolicyVersion)
                .FirstOrDefault();
            if (match is null)
            {
                return new SecurityDepositRoleReadinessItemDto(role, false, null, false, "MissingPolicy");
            }

            var supported = match.EnforcementMode is "Exempt" or "OptionalBadge" or "FixedRequired";
            return new SecurityDepositRoleReadinessItemDto(
                role,
                true,
                match.EnforcementMode,
                supported,
                supported ? "Ready" : "UnsupportedModeInR1");
        }).ToList();

        return Result<SecurityDepositReadinessStatusDto>.Success(new SecurityDepositReadinessStatusDto(
            currency,
            roleItems.All(r => r.HasActivePolicy && r.IsSupportedInR1),
            roleItems));
    }
    public async Task<Result<IReadOnlyList<SecurityDepositPolicyDto>>> ListPoliciesAsync(
        bool includeInactive,
        string? currencyCode,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<SecurityDepositPolicyDto>>.Failure(guard.Error!);

        var query = db.SecurityDepositPolicies.AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(p => p.IsActive);
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is not null)
        {
            query = query.Where(p => p.CurrencyCode == normalizedCurrency);
        }

        var items = await query
            .OrderBy(p => p.ActorRoleCode)
            .ThenBy(p => p.CurrencyCode)
            .ThenByDescending(p => p.PolicyVersion)
            .Select(p => new SecurityDepositPolicyDto(
                p.PolicyId,
                p.ActorRoleCode,
                p.CurrencyCode,
                p.EnforcementMode,
                p.RequiredAmount,
                p.ReserveRatePerSettlement,
                p.ReplenishGraceHours,
                p.CooldownReleaseHours,
                p.SlashMakerCheckerThreshold,
                p.PolicyVersion,
                p.EffectiveFromUtc,
                p.EffectiveToUtc,
                p.IsActive,
                p.AuditReason,
                p.CreatedByActorUserId,
                p.CreatedAtUtc,
                p.ConcurrencyVersion,
                p.UncoveredClaimReviewDays))
            .ToListAsync(ct);

        return Result<IReadOnlyList<SecurityDepositPolicyDto>>.Success(items);
    }

    public Task<Result<SecurityDepositPolicyDto>> PublishPolicyAsync(
        PublishSecurityDepositPolicyRequest request,
        CancellationToken ct = default)
        => transactionRunner.ExecuteAsync(token => PublishPolicyCoreAsync(request, token), ct);

    private async Task<Result<SecurityDepositPolicyDto>> PublishPolicyCoreAsync(
        PublishSecurityDepositPolicyRequest request,
        CancellationToken ct)
    {
        var guard = EnsureSuperAdmin();
        if (!guard.IsSuccess) return Result<SecurityDepositPolicyDto>.Failure(guard.Error!);

        var role = request.ActorRoleCode?.Trim() ?? string.Empty;
        var currency = Wallet.NormalizeCurrencyCode(request.CurrencyCode);
        if (currency is null)
        {
            return Result<SecurityDepositPolicyDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var effectiveFrom = request.EffectiveFromUtc ?? nowUtc;

        var enforcementMode = request.EnforcementMode?.Trim() ?? string.Empty;
        if (string.Equals(enforcementMode, "ProgressiveReserve", StringComparison.Ordinal))
        {
            return Result<SecurityDepositPolicyDto>.Failure(
                new DomainError("Finance.SecurityDeposit.ModeNotSupportedInR1", ErrorKind.Validation));
        }

        var existingVersions = await db.SecurityDepositPolicies
            .Where(p => p.ActorRoleCode == role && p.CurrencyCode == currency)
            .ToListAsync(ct);

        var previousActive = existingVersions
            .Where(p => p.IsActive)
            .OrderByDescending(p => p.PolicyVersion)
            .FirstOrDefault();

        var nextVersion = existingVersions.Count == 0 ? 1 : existingVersions.Max(p => p.PolicyVersion) + 1;
        // Preserve custom UncoveredClaimReviewDays when caller omits it on update.
        var reviewDays = request.UncoveredClaimReviewDays ?? previousActive?.UncoveredClaimReviewDays ?? 14;

        var createdRes = SecurityDepositPolicy.Create(
            role,
            currency,
            enforcementMode,
            request.RequiredAmount,
            request.ReserveRatePerSettlement,
            request.ReplenishGraceHours,
            request.CooldownReleaseHours,
            request.SlashMakerCheckerThreshold,
            nextVersion,
            effectiveFrom,
            request.EffectiveToUtc,
            request.AuditReason,
            guard.Value,
            nowUtc,
            reviewDays);

        if (!createdRes.IsSuccess) return Result<SecurityDepositPolicyDto>.Failure(createdRes.Error!);

        foreach (var active in existingVersions.Where(p => p.IsActive))
        {
            active.Deactivate(active.ConcurrencyVersion, $"Superseded by policy v{nextVersion}", guard.Value, nowUtc);
        }

        var policy = createdRes.Value!;
        db.SecurityDepositPolicies.Add(policy);
        await db.SaveChangesAsync(ct);

        await ApplyPolicyTransitionToWalletsAsync(role, currency, previousActive, policy, nowUtc, ct);

        return Result<SecurityDepositPolicyDto>.Success(MapPolicy(policy));
    }

    public async Task<Result<IReadOnlyList<SecurityDepositUserOverrideDto>>> ListOverridesAsync(
        bool includeInactive,
        Guid? ownerAccountId,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<SecurityDepositUserOverrideDto>>.Failure(guard.Error!);

        var query = db.SecurityDepositUserOverrides.AsNoTracking();
        if (!includeInactive) query = query.Where(o => o.IsActive);
        if (ownerAccountId.HasValue) query = query.Where(o => o.OwnerAccountId == ownerAccountId.Value);

        var items = await query
            .OrderByDescending(o => o.CreatedAtUtc)
            .Take(200)
            .ToListAsync(ct);

        var owners = items.Select(i => i.OwnerAccountId).Distinct().ToList();
        var summaries = owners.Count == 0
            ? new Dictionary<Guid, AccountDisplaySummary>()
            : await accountDisplayReader.GetAccountSummariesAsync(owners, ct);

        return Result<IReadOnlyList<SecurityDepositUserOverrideDto>>.Success(
            items.Select(o =>
            {
                summaries.TryGetValue(o.OwnerAccountId, out var s);
                return new SecurityDepositUserOverrideDto(
                    o.OverrideId,
                    o.OwnerAccountId,
                    s?.DisplayName ?? o.OwnerAccountId.ToString("N")[..8],
                    s?.RoleLabel,
                    o.CurrencyCode,
                    o.EnforcementMode,
                    o.RequiredAmount,
                    o.ReserveRatePerSettlement,
                    o.ReplenishGraceHours,
                    o.CooldownReleaseHours,
                    o.SlashMakerCheckerThreshold,
                    o.Reason,
                    o.EffectiveFromUtc,
                    o.EffectiveToUtc,
                    o.IsActive,
                    o.ApprovedByActorUserId,
                    o.CreatedAtUtc,
                    o.ConcurrencyVersion);
            }).ToList());
    }

    public Task<Result<SecurityDepositUserOverrideDto>> UpsertOverrideAsync(
        UpsertSecurityDepositOverrideRequest request,
        CancellationToken ct = default)
        => transactionRunner.ExecuteAsync(token => UpsertOverrideCoreAsync(request, token), ct);

    private async Task<Result<SecurityDepositUserOverrideDto>> UpsertOverrideCoreAsync(
        UpsertSecurityDepositOverrideRequest request,
        CancellationToken ct)
    {
        var guard = EnsureSuperAdmin();
        if (!guard.IsSuccess) return Result<SecurityDepositUserOverrideDto>.Failure(guard.Error!);

        var currency = Wallet.NormalizeCurrencyCode(request.CurrencyCode);
        if (currency is null)
        {
            return Result<SecurityDepositUserOverrideDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        if (string.Equals(request.EnforcementMode?.Trim(), "ProgressiveReserve", StringComparison.Ordinal))
        {
            return Result<SecurityDepositUserOverrideDto>.Failure(
                new DomainError("Finance.SecurityDeposit.ModeNotSupportedInR1", ErrorKind.Validation));
        }

        var summaries = await accountDisplayReader.GetAccountSummariesAsync([request.OwnerAccountId], ct);
        summaries.TryGetValue(request.OwnerAccountId, out var s);
        var prevEffectiveRes = await resolver.ResolveAsync(request.OwnerAccountId, s?.RoleLabel, currency, nowUtc, ct);
        var prevEffective = prevEffectiveRes.IsSuccess ? prevEffectiveRes.Value : null;

        var existingActive = await db.SecurityDepositUserOverrides
            .Where(o => o.OwnerAccountId == request.OwnerAccountId && o.CurrencyCode == currency && o.IsActive)
            .ToListAsync(ct);

        var createdRes = SecurityDepositUserOverride.Create(
            request.OwnerAccountId,
            currency,
            request.EnforcementMode,
            request.RequiredAmount,
            request.ReserveRatePerSettlement,
            request.ReplenishGraceHours,
            request.CooldownReleaseHours,
            request.SlashMakerCheckerThreshold,
            request.Reason,
            request.EffectiveFromUtc ?? nowUtc,
            request.EffectiveToUtc,
            guard.Value,
            nowUtc);

        if (!createdRes.IsSuccess) return Result<SecurityDepositUserOverrideDto>.Failure(createdRes.Error!);

        foreach (var prev in existingActive)
        {
            prev.Deactivate(prev.ConcurrencyVersion, "Superseded by updated user override.", nowUtc);
        }

        var item = createdRes.Value!;
        db.SecurityDepositUserOverrides.Add(item);
        await db.SaveChangesAsync(ct);

        var nextEffectiveRes = await resolver.ResolveAsync(request.OwnerAccountId, s?.RoleLabel, currency, nowUtc, ct);
        if (nextEffectiveRes.IsSuccess)
        {
            await ApplySingleWalletTransitionAsync(
                request.OwnerAccountId,
                currency,
                prevEffective?.EnforcementMode,
                prevEffective?.RequiredAmount,
                nextEffectiveRes.Value!,
                nowUtc,
                ct);
        }

        return Result<SecurityDepositUserOverrideDto>.Success(new SecurityDepositUserOverrideDto(
            item.OverrideId,
            item.OwnerAccountId,
            s?.DisplayName ?? item.OwnerAccountId.ToString("N")[..8],
            s?.RoleLabel,
            item.CurrencyCode,
            item.EnforcementMode,
            item.RequiredAmount,
            item.ReserveRatePerSettlement,
            item.ReplenishGraceHours,
            item.CooldownReleaseHours,
            item.SlashMakerCheckerThreshold,
            item.Reason,
            item.EffectiveFromUtc,
            item.EffectiveToUtc,
            item.IsActive,
            item.ApprovedByActorUserId,
            item.CreatedAtUtc,
            item.ConcurrencyVersion));
    }

    public async Task<Result<bool>> DeactivateOverrideAsync(
        Guid overrideId,
        DeactivateSecurityDepositOverrideRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureSuperAdmin();
        if (!guard.IsSuccess) return Result<bool>.Failure(guard.Error!);

        var item = await db.SecurityDepositUserOverrides.FirstOrDefaultAsync(o => o.OverrideId == overrideId, ct);
        if (item is null)
        {
            return Result<bool>.Failure(new DomainError("Finance.SecurityDeposit.OverrideNotFound", ErrorKind.NotFound));
        }

        var res = item.Deactivate(request.ConcurrencyVersion, request.Reason, timeProvider.GetUtcNow());
        if (!res.IsSuccess) return Result<bool>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    public async Task<Result<ResolvedSecurityDepositPolicyDto>> GetResolvedPolicyForAdminAsync(
        Guid ownerAccountId,
        string currencyCode,
        string? roleCode,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<ResolvedSecurityDepositPolicyDto>.Failure(guard.Error!);

        var effectiveRole = roleCode;
        if (string.IsNullOrWhiteSpace(effectiveRole))
        {
            var summaries = await accountDisplayReader.GetAccountSummariesAsync([ownerAccountId], ct);
            effectiveRole = summaries.GetValueOrDefault(ownerAccountId)?.RoleLabel;
        }

        return await resolver.ResolveAsync(ownerAccountId, effectiveRole, currencyCode, timeProvider.GetUtcNow(), ct);
    }

    public async Task<Result<(IReadOnlyList<SecurityDepositCaseDto> Items, PaginationMeta Meta)>> ListCasesAsync(
        SecurityDepositCaseListQuery query,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<(IReadOnlyList<SecurityDepositCaseDto>, PaginationMeta)>.Failure(guard.Error!);

        var (page, pageSize) = PaginationMeta.Normalize(query.Page, query.PageSize);
        var q = db.SecurityDepositCases.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            var status = query.Status.Trim();
            q = q.Where(c => c.CaseStatus == status);
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(query.CurrencyCode);
        if (normalizedCurrency is not null)
        {
            q = q.Where(c => c.CurrencyCode == normalizedCurrency);
        }

        if (query.ViolatorOwnerAccountId.HasValue)
        {
            q = q.Where(c => c.ViolatorOwnerAccountId == query.ViolatorOwnerAccountId.Value);
        }

        var total = await q.CountAsync(ct);
        var rows = await q
            .OrderByDescending(c => c.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var dtos = await MapCasesAsync(rows, guard.Value, ct);
        return Result<(IReadOnlyList<SecurityDepositCaseDto>, PaginationMeta)>.Success(
            (dtos, new PaginationMeta(page, pageSize, total, page * pageSize < total)));
    }

    public Task<Result<SecurityDepositCaseDto>> LockCaseAsync(
        LockSecurityDepositCaseRequest request,
        CancellationToken ct = default)
        => transactionRunner.ExecuteAsync(token => LockCaseCoreAsync(request, token), ct);

    private async Task<Result<SecurityDepositCaseDto>> LockCaseCoreAsync(
        LockSecurityDepositCaseRequest request,
        CancellationToken ct)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(guard.Error!);

        if (actor.AccountId.HasValue && request.ViolatorOwnerAccountId == actor.AccountId.Value)
        {
            return Result<SecurityDepositCaseDto>.Failure(
                new DomainError("Finance.SecurityDeposit.SelfActionForbidden", ErrorKind.Forbidden));
        }

        var currency = Wallet.NormalizeCurrencyCode(request.CurrencyCode);
        if (currency is null)
        {
            return Result<SecurityDepositCaseDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var wallet = await db.Wallets
            .FirstOrDefaultAsync(w => w.OwnerAccountId == request.ViolatorOwnerAccountId && w.CurrencyCode == currency, ct);
        if (wallet is null)
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        await transactionRunner.LockWalletsAsync([wallet.WalletId], ct);
        await db.ReloadAsync(wallet, ct);

        var nowUtc = timeProvider.GetUtcNow();
        var summaries = await accountDisplayReader.GetAccountSummariesAsync([request.ViolatorOwnerAccountId], ct);
        var violatorRole = !string.IsNullOrWhiteSpace(request.ViolatorRoleCode)
            ? request.ViolatorRoleCode
            : summaries.GetValueOrDefault(request.ViolatorOwnerAccountId)?.RoleLabel;

        var policyRes = await resolver.ResolveAsync(request.ViolatorOwnerAccountId, violatorRole, currency, nowUtc, ct);
        var snapshotObj = policyRes.IsSuccess
            ? (object)policyRes.Value!
            : new
            {
                HasActivePolicy = false,
                ActorRoleCode = SecurityDepositPolicyResolver.MapActorRoleToPolicyRole(violatorRole) ?? violatorRole,
                CurrencyCode = currency,
                SlashMakerCheckerThreshold = 0m,
                ReplenishGraceHours = (int?)null,
                RequiredAmount = (decimal?)null,
            };
        var snapshotJson = JsonSerializer.Serialize(snapshotObj);

        var lockRes = wallet.LockSecurityDepositForCase(request.Amount, nowUtc);
        if (!lockRes.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(lockRes.Error!);

        var caseRef = $"SDC-{nowUtc:yyMMdd}-{Guid.CreateVersion7().ToString("N")[^6..].ToUpperInvariant()}";
        var caseRes = SecurityDepositCase.OpenLock(
            caseRef,
            request.ViolatorOwnerAccountId,
            request.HarmedOwnerAccountId,
            request.LoadId,
            request.LoadCode,
            currency,
            snapshotJson,
            request.Amount,
            request.Reason,
            request.EvidenceRef,
            guard.Value,
            nowUtc);

        if (!caseRes.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(caseRes.Error!);

        var entity = caseRes.Value!;
        db.SecurityDepositCases.Add(entity);
        await db.SaveChangesAsync(ct);

        var dtos = await MapCasesAsync([entity], guard.Value, ct);
        return Result<SecurityDepositCaseDto>.Success(dtos[0]);
    }

    public Task<Result<SecurityDepositCaseDto>> AdjudicateCaseAsync(
        Guid caseId,
        AdjudicateSecurityDepositCaseRequest request,
        CancellationToken ct = default)
        => transactionRunner.ExecuteAsync(token => AdjudicateCaseCoreAsync(caseId, request, token), ct);

    private async Task<Result<SecurityDepositCaseDto>> AdjudicateCaseCoreAsync(
        Guid caseId,
        AdjudicateSecurityDepositCaseRequest request,
        CancellationToken ct)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(guard.Error!);

        var isSuperAdmin = actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin);
        var entity = await db.SecurityDepositCases.FirstOrDefaultAsync(c => c.CaseId == caseId, ct);
        if (entity is null)
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Finance.SecurityDeposit.CaseNotFound", ErrorKind.NotFound));
        }

        if (actor.AccountId.HasValue && entity.ViolatorOwnerAccountId == actor.AccountId.Value)
        {
            return Result<SecurityDepositCaseDto>.Failure(
                new DomainError("Finance.SecurityDeposit.SelfActionForbidden", ErrorKind.Forbidden));
        }

        if (entity.CaseStatus == "PendingSuperAdminApproval" && entity.ProposedByActorUserId == guard.Value)
        {
            return Result<SecurityDepositCaseDto>.Failure(
                new DomainError("Finance.SecurityDeposit.SelfApprovalForbidden", ErrorKind.Forbidden));
        }

        var snapshot = ParseSnapshot(entity.PolicySnapshotJson);
        var totalSlash = request.CompensationAmount + request.PenaltyAmount;
        var nowUtc = timeProvider.GetUtcNow();

        // Maker-Checker gate: non-SuperAdmin cannot settle above threshold (threshold=0 requires SuperAdmin for any slash).
        var requiresSuperAdmin = totalSlash > 0m && totalSlash > snapshot.SlashMakerCheckerThreshold;
        if (requiresSuperAdmin && !isSuperAdmin)
        {
            var propRes = entity.ProposeDecision(
                request.ConcurrencyVersion,
                request.DecisionType,
                request.CompensationAmount,
                request.PenaltyAmount,
                request.HarmedOwnerAccountId,
                request.DecisionReason,
                request.EvidenceRef,
                guard.Value,
                nowUtc);
            if (!propRes.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(propRes.Error!);

            await db.SaveChangesAsync(ct);
            var proposedDtos = await MapCasesAsync([entity], guard.Value, ct);
            return Result<SecurityDepositCaseDto>.Success(proposedDtos[0]);
        }

        var effectiveHarmedId = request.HarmedOwnerAccountId ?? entity.HarmedOwnerAccountId;

        // Pre-validate decision before touching wallets or posting ledger entries.
        if (entity.ConcurrencyVersion != request.ConcurrencyVersion)
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (entity.CaseStatus is not ("LockedForReview" or "PendingSuperAdminApproval"))
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Finance.SecurityDeposit.InvalidCaseStatus", ErrorKind.Conflict));
        }

        var preCheck = SecurityDepositCase.ValidateDecisionAmounts(
            request.DecisionType,
            request.CompensationAmount,
            request.PenaltyAmount,
            effectiveHarmedId,
            request.DecisionReason);
        if (!preCheck.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(preCheck.Error!);

        if (effectiveHarmedId.HasValue && effectiveHarmedId.Value == entity.ViolatorOwnerAccountId)
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Finance.SecurityDeposit.SameCounterparty", ErrorKind.Validation));
        }

        // Execute atomic settlement / release.
        var violatorWallet = await db.Wallets
            .FirstOrDefaultAsync(w => w.OwnerAccountId == entity.ViolatorOwnerAccountId && w.CurrencyCode == entity.CurrencyCode, ct);
        if (violatorWallet is null)
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        var lockedWalletIds = new List<Guid> { violatorWallet.WalletId };
        Wallet? harmedWallet = null;
        Guid? harmedLedgerAccountId = null;

        if (request.CompensationAmount > 0m && effectiveHarmedId.HasValue)
        {
            var ensuredHarmed = await ledgerService.EnsureWalletWithLedgerAccountAsync(
                effectiveHarmedId.Value,
                entity.CurrencyCode,
                guard.Value,
                ct);
            if (!ensuredHarmed.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(ensuredHarmed.Error!);
            harmedWallet = ensuredHarmed.Value.Wallet;
            harmedLedgerAccountId = ensuredHarmed.Value.LedgerAccount.LedgerAccountId;
            lockedWalletIds.Add(harmedWallet.WalletId);
        }

        await transactionRunner.LockWalletsAsync(lockedWalletIds, ct);
        await db.ReloadAsync(violatorWallet, ct);
        await db.ReloadAsync(entity, ct);
        if (harmedWallet is not null) await db.ReloadAsync(harmedWallet, ct);

        // Re-validate case version and status inside the wallet lock to prevent concurrent double-settlement.
        if (entity.ConcurrencyVersion != request.ConcurrencyVersion)
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (entity.CaseStatus is not ("LockedForReview" or "PendingSuperAdminApproval"))
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Finance.SecurityDeposit.InvalidCaseStatus", ErrorKind.Conflict));
        }

        var violatorEnsured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            entity.ViolatorOwnerAccountId,
            entity.CurrencyCode,
            guard.Value,
            ct);
        if (!violatorEnsured.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(violatorEnsured.Error!);

        // Release case lock before computing slashable free balance so other open cases' locks stay untouched!
        var releaseLockRes = violatorWallet.ReleaseSecurityDepositLock(entity.LockedAmount, nowUtc);
        if (!releaseLockRes.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(releaseLockRes.Error!);

        Guid? commitId = null;
        decimal actualShortfall = 0m;
        bool triggerEdgeAlert = false;
        DateTimeOffset? replenishDueAtUtc = null;
        DateTimeOffset? uncoveredReviewDueAtUtc = null;

        if (totalSlash > 0m)
        {
            // Deduct strictly up to SecurityDepositFreeBalance so other open case locks remain intact
            // and SecurityDepositBalance >= SecurityDepositLockedAmount always holds.
            var availableToSlash = violatorWallet.SecurityDepositFreeBalance;
            var actualComp = Math.Min(availableToSlash, request.CompensationAmount);
            var remainingAfterComp = availableToSlash - actualComp;
            var actualPenalty = Math.Min(remainingAfterComp, request.PenaltyAmount);
            var totalDeducted = actualComp + actualPenalty;
            actualShortfall = totalSlash - totalDeducted;

            if (totalDeducted > 0m)
            {
                var lines = new List<PostLedgerLineCommand>
                {
                    new(
                        violatorEnsured.Value.LedgerAccount.LedgerAccountId,
                        "SecurityDeposit",
                        "Debit",
                        totalDeducted,
                        $"Collateral slash for case {entity.CaseReference}"),
                };

                if (actualComp > 0m && harmedLedgerAccountId.HasValue)
                {
                    lines.Add(new PostLedgerLineCommand(
                        harmedLedgerAccountId.Value,
                        "Available",
                        "Credit",
                        actualComp,
                        $"Compensation from case {entity.CaseReference}"));
                }

                if (actualPenalty > 0m)
                {
                    var penaltyAccRes = await ledgerService.EnsureSystemLedgerAccountAsync(
                        DoubleEntryLedgerService.PlatformPenaltyRevenueCode(entity.CurrencyCode),
                        $"Platform Penalties Revenue ({entity.CurrencyCode})",
                        entity.CurrencyCode,
                        "Credit",
                        guard.Value,
                        ct);
                    if (!penaltyAccRes.IsSuccess)
                    {
                        await db.ReloadAsync(violatorWallet, ct);
                        return Result<SecurityDepositCaseDto>.Failure(penaltyAccRes.Error!);
                    }

                    lines.Add(new PostLedgerLineCommand(
                        penaltyAccRes.Value!.LedgerAccountId,
                        "NotApplicable",
                        "Credit",
                        actualPenalty,
                        $"Platform penalty from case {entity.CaseReference}"));
                }

                var commitRes = await ledgerService.PostBalancedCommitAsync(
                    new PostLedgerCommitCommand(
                        IdempotencyScope: "SecurityDepositSlash",
                        IdempotencyKey: $"sdc-slash:{entity.CaseId:N}",
                        SourceOperationType: "SecurityDepositCase",
                        SourceOperationId: entity.CaseId,
                        CommitType: "SecurityDepositSlash",
                        CurrencyCode: entity.CurrencyCode,
                        CreatedByActorUserId: guard.Value,
                        Notes: request.DecisionReason.Trim(),
                        Lines: lines,
                        AllowDebitWhenFrozen: true),
                    ct);

                if (!commitRes.IsSuccess)
                {
                    await db.ReloadAsync(violatorWallet, ct);
                    return Result<SecurityDepositCaseDto>.Failure(commitRes.Error!);
                }

                commitId = commitRes.Value!.LedgerCommitId;
            }

            // Option C: never record uncovered claim on wallets.security_deposit_shortfall_amount.
            // Resolve active policy (falling back to snapshot only if no active policy exists).
            var violatorSummaries = await accountDisplayReader.GetAccountSummariesAsync([entity.ViolatorOwnerAccountId], ct);
            var violatorRole = violatorSummaries.GetValueOrDefault(entity.ViolatorOwnerAccountId)?.RoleLabel ?? snapshot.ActorRoleCode;
            var activePolicyRes = await resolver.ResolveAsync(entity.ViolatorOwnerAccountId, violatorRole, entity.CurrencyCode, nowUtc, ct);
            var effectiveMode = activePolicyRes.IsSuccess ? activePolicyRes.Value!.EnforcementMode : snapshot.EnforcementMode;
            var effectiveRequired = activePolicyRes.IsSuccess ? activePolicyRes.Value!.RequiredAmount : snapshot.RequiredAmount;
            var effectiveGraceHours = activePolicyRes.IsSuccess
                ? (activePolicyRes.Value!.ReplenishGraceHours ?? snapshot.ReplenishGraceHours ?? 0)
                : (snapshot.ReplenishGraceHours ?? 0);
            var effectiveReviewDays = activePolicyRes.IsSuccess
                ? activePolicyRes.Value!.UncoveredClaimReviewDays
                : 14;

            if (actualShortfall > 0m)
            {
                uncoveredReviewDueAtUtc = nowUtc.AddDays(Math.Clamp(effectiveReviewDays, 1, 365));
            }

            // Start wallet-level replenishment grace window ONLY when FixedRequired balance drops below minimum
            // and NO window is already active (never extends an active or expired window!).
            if (effectiveMode == "FixedRequired"
                && effectiveRequired.HasValue
                && violatorWallet.SecurityDepositBalance < effectiveRequired.Value)
            {
                triggerEdgeAlert = true;
                violatorWallet.StartReplenishmentWindowIfInactive(effectiveGraceHours, nowUtc);
                replenishDueAtUtc = violatorWallet.ReplenishmentDueAtUtc;
            }
        }

        var settleRes = entity.MarkSettled(
            request.ConcurrencyVersion,
            request.DecisionType,
            request.CompensationAmount,
            request.PenaltyAmount,
            actualShortfall,
            effectiveHarmedId,
            request.DecisionReason,
            request.EvidenceRef,
            guard.Value,
            commitId,
            replenishDueAtUtc,
            triggerEdgeAlert,
            nowUtc,
            uncoveredReviewDueAtUtc);

        if (!settleRes.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(settleRes.Error!);

        await db.SaveChangesAsync(ct);

        if (notifications is not null && triggerEdgeAlert)
        {
            var roleHint = snapshot.ActorRoleCode ?? string.Empty;
            var isPartnerViolator = roleHint.Contains("Partner", StringComparison.OrdinalIgnoreCase)
                || roleHint.Contains("Driver", StringComparison.OrdinalIgnoreCase);
            await notifications.PublishAsync(new NotificationPublishRequest(
                PortalScope: isPartnerViolator ? NotificationPortalScopes.PartnerWeb : NotificationPortalScopes.ShipperWeb,
                RecipientAccountId: entity.ViolatorOwnerAccountId,
                RecipientStaffId: null,
                TargetStaffRole: null,
                Category: NotificationCategories.Finance,
                Severity: NotificationSeverities.Critical,
                EventCode: "Finance.SecurityDepositShortfall",
                TitleAr: "عجز في وديعة الالتزام — يرجى الاستكمال",
                TitleEn: "Security Deposit Shortfall — Replenishment Required",
                BodyAr: "انخفض رصيد وديعة الالتزام عن الحد المطلوب وبدأت مهلة الاستكمال. يرجى استكمال الوديعة للحفاظ على أهليتك التشغيلية.",
                BodyEn: "Your security deposit dropped below the required minimum and a replenishment grace window has started.",
                ActionRoute: "/wallet",
                EntityType: "SecurityDeposit",
                EntityId: entity.CaseId,
                DedupeKey: $"deposit-shortfall:{entity.CaseId:N}"), ct);
        }

        var settledDtos = await MapCasesAsync([entity], guard.Value, ct);
        return Result<SecurityDepositCaseDto>.Success(settledDtos[0]);
    }

    public async Task<Result<SecurityDepositCaseDto>> RejectProposalAsync(
        Guid caseId,
        SecurityDepositCaseActionRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureSuperAdmin();
        if (!guard.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(guard.Error!);

        var entity = await db.SecurityDepositCases.FirstOrDefaultAsync(c => c.CaseId == caseId, ct);
        if (entity is null)
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Finance.SecurityDeposit.CaseNotFound", ErrorKind.NotFound));
        }

        var res = entity.ReturnToReview(request.ConcurrencyVersion, request.Reason, timeProvider.GetUtcNow());
        if (!res.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        var dtos = await MapCasesAsync([entity], guard.Value, ct);
        return Result<SecurityDepositCaseDto>.Success(dtos[0]);
    }

    public Task<Result<SecurityDepositCaseDto>> CancelCaseAsync(
        Guid caseId,
        SecurityDepositCaseActionRequest request,
        CancellationToken ct = default)
        => transactionRunner.ExecuteAsync(token => CancelCaseCoreAsync(caseId, request, token), ct);

    private async Task<Result<SecurityDepositCaseDto>> CancelCaseCoreAsync(
        Guid caseId,
        SecurityDepositCaseActionRequest request,
        CancellationToken ct)
    {
        var guard = EnsureSuperAdmin();
        if (!guard.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(guard.Error!);

        var entity = await db.SecurityDepositCases.FirstOrDefaultAsync(c => c.CaseId == caseId, ct);
        if (entity is null)
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Finance.SecurityDeposit.CaseNotFound", ErrorKind.NotFound));
        }

        var wallet = await db.Wallets
            .FirstOrDefaultAsync(w => w.OwnerAccountId == entity.ViolatorOwnerAccountId && w.CurrencyCode == entity.CurrencyCode, ct);
        if (wallet is null)
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        await transactionRunner.LockWalletsAsync([wallet.WalletId], ct);
        await db.ReloadAsync(wallet, ct);

        var nowUtc = timeProvider.GetUtcNow();
        var cancelRes = entity.Cancel(request.ConcurrencyVersion, request.Reason, guard.Value, nowUtc);
        if (!cancelRes.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(cancelRes.Error!);

        var releaseRes = wallet.ReleaseSecurityDepositLock(entity.LockedAmount, nowUtc);
        if (!releaseRes.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(releaseRes.Error!);

        await db.SaveChangesAsync(ct);
        var dtos = await MapCasesAsync([entity], guard.Value, ct);
        return Result<SecurityDepositCaseDto>.Success(dtos[0]);
    }

    public Task<Result<SecurityDepositCaseDto>> ResolveUncoveredClaimReviewAsync(
        Guid caseId,
        ResolveUncoveredClaimReviewRequest request,
        CancellationToken ct = default)
        => transactionRunner.ExecuteAsync(token => ResolveUncoveredClaimReviewCoreAsync(caseId, request, token), ct);

    private async Task<Result<SecurityDepositCaseDto>> ResolveUncoveredClaimReviewCoreAsync(
        Guid caseId,
        ResolveUncoveredClaimReviewRequest request,
        CancellationToken ct)
    {
        var guard = EnsureSuperAdmin();
        if (!guard.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(guard.Error!);

        var entity = await db.SecurityDepositCases.FirstOrDefaultAsync(c => c.CaseId == caseId, ct);
        if (entity is null)
        {
            return Result<SecurityDepositCaseDto>.Failure(new DomainError("Finance.SecurityDeposit.CaseNotFound", ErrorKind.NotFound));
        }

        if (actor.AccountId.HasValue && entity.ViolatorOwnerAccountId == actor.AccountId.Value)
        {
            return Result<SecurityDepositCaseDto>.Failure(
                new DomainError("Finance.SecurityDeposit.SelfActionForbidden", ErrorKind.Forbidden));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var res = entity.ResolveUncoveredClaimReview(
            request.ConcurrencyVersion,
            request.ResolutionStatus,
            request.Notes,
            guard.Value,
            nowUtc);
        if (!res.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);

        logger?.LogInformation(
            "UNCOVERED_CLAIM_REVIEW_RESOLVED: CaseId={CaseId}, ResolutionStatus={ResolutionStatus}, ActorUserId={ActorUserId}, AtUtc={AtUtc}",
            entity.CaseId,
            entity.UncoveredClaimReviewStatus,
            guard.Value,
            nowUtc);

        var dtos = await MapCasesAsync([entity], guard.Value, ct);
        return Result<SecurityDepositCaseDto>.Success(dtos[0]);
    }

    public async Task<Result<MySecurityDepositSummaryDto>> GetMySummaryAsync(
        string currencyCode,
        CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<MySecurityDepositSummaryDto>.Failure(guard.Error!);

        var currency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (currency is null)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var accountId = guard.Value.AccountId;
        var nowUtc = timeProvider.GetUtcNow();

        var wallet = await db.Wallets
            .AsNoTracking()
            .FirstOrDefaultAsync(w => w.OwnerAccountId == accountId && w.CurrencyCode == currency, ct);

        var openCasesCount = await db.SecurityDepositCases
            .AsNoTracking()
            .CountAsync(c => c.ViolatorOwnerAccountId == accountId
                && c.CurrencyCode == currency
                && (c.CaseStatus == "LockedForReview" || c.CaseStatus == "PendingSuperAdminApproval"), ct);

        var activeUncovered = await db.SecurityDepositCases
            .AsNoTracking()
            .Where(c => c.ViolatorOwnerAccountId == accountId
                && c.CurrencyCode == currency
                && c.ShortfallAmount > 0m
                && c.UncoveredClaimReviewStatus == "PendingReview"
                && c.UncoveredClaimReviewDueAtUtc != null
                && c.UncoveredClaimReviewDueAtUtc > nowUtc)
            .Select(c => c.ShortfallAmount)
            .ToListAsync(ct);

        // Single source of truth for eligibility (same engine used by Marketplace via T2).
        var decision = await _eligibilityReader.EvaluateEligibilityAsync(accountId, actor.ActorRole, currency, nowUtc, ct);
        var policyRes = await resolver.ResolveAsync(accountId, actor.ActorRole, currency, nowUtc, ct);
        var policy = policyRes.IsSuccess ? policyRes.Value : null;

        var balance = wallet?.SecurityDepositBalance ?? 0m;
        var locked = wallet?.SecurityDepositLockedAmount ?? 0m;
        var required = policy?.EnforcementMode is "FixedRequired" ? (policy.RequiredAmount ?? 0m) : 0m;
        var gap = required > balance ? required - balance : 0m;
        var needsReplenish = gap > 0m;

        DateTimeOffset? latestEdgeAlert = null;
        if (needsReplenish)
        {
            latestEdgeAlert = await db.SecurityDepositCases
                .AsNoTracking()
                .Where(c => c.ViolatorOwnerAccountId == accountId
                    && c.CurrencyCode == currency
                    && c.EdgeAlertSentAtUtc != null)
                .OrderByDescending(c => c.EdgeAlertSentAtUtc)
                .Select(c => c.EdgeAlertSentAtUtc)
                .FirstOrDefaultAsync(ct);
        }

        return Result<MySecurityDepositSummaryDto>.Success(new MySecurityDepositSummaryDto(
            CurrencyCode: currency,
            SecurityDepositBalance: balance,
            SecurityDepositLockedAmount: locked,
            SecurityDepositFreeBalance: balance - locked,
            // Deprecated mixed legacy field kept at 0 in R1 responses so UIs never double-count uncovered claims.
            SecurityDepositShortfallAmount: 0m,
            AvailableBalance: wallet?.AvailableBalance ?? 0m,
            HeldBalance: wallet?.HeldBalance ?? 0m,
            OpenCasesCount: openCasesCount,
            NeedsReplenishment: needsReplenish,
            ReplenishmentGapAmount: gap,
            ReplenishDueAtUtc: decision.ReplenishDueAtUtc,
            EdgeAlertSentAtUtc: latestEdgeAlert,
            EffectivePolicy: policy,
            ReplenishmentStartedAtUtc: needsReplenish ? wallet?.ReplenishmentStartedAtUtc : null,
            EligibilityStatus: decision.EligibilityStatus,
            IsEligible: decision.IsEligible,
            BlockReasonCode: decision.BlockReasonCode,
            PendingUncoveredClaimsCount: activeUncovered.Count,
            PendingUncoveredClaimsTotal: activeUncovered.Sum()));
    }

    public Task<Result<MySecurityDepositSummaryDto>> DepositSelfAsync(
        SelfServiceSecurityDepositRequest request,
        CancellationToken ct = default)
        => transactionRunner.ExecuteAsync(token => DepositSelfCoreAsync(request, token), ct);

    private async Task<Result<MySecurityDepositSummaryDto>> DepositSelfCoreAsync(
        SelfServiceSecurityDepositRequest request,
        CancellationToken ct)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<MySecurityDepositSummaryDto>.Failure(guard.Error!);

        var currency = Wallet.NormalizeCurrencyCode(request.CurrencyCode);
        if (currency is null)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (request.Amount <= 0m)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            guard.Value.AccountId,
            currency,
            guard.Value.ActorUserId,
            ct);
        if (!ensured.IsSuccess) return Result<MySecurityDepositSummaryDto>.Failure(ensured.Error!);

        var opId = Guid.CreateVersion7();
        var idemKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
            ? $"sdep:{opId:N}"
            : $"sdep:{guard.Value.AccountId:N}:{request.IdempotencyKey.Trim()}";

        var memo = string.IsNullOrWhiteSpace(request.Reason)
            ? "Security deposit funding from available balance"
            : request.Reason.Trim();

        // Serialize concurrent self-deposits on the same wallet before checking idempotency
        // so an idempotent replay verifies the original payload hash without double-reducing shortfall.
        await transactionRunner.LockWalletsAsync([ensured.Value.Wallet.WalletId], ct);
        var existingCommit = await db.LedgerCommits
            .AsNoTracking()
            .Where(c => c.IdempotencyScope == "SecurityDepositSelfDeposit" && c.IdempotencyKey == idemKey)
            .Select(c => new { c.SourceOperationId })
            .FirstOrDefaultAsync(ct);

        var alreadyCommitted = existingCommit is not null;
        var effectiveOpId = existingCommit?.SourceOperationId ?? opId;

        var commitRes = await ledgerService.PostBalancedCommitAsync(
            new PostLedgerCommitCommand(
                IdempotencyScope: "SecurityDepositSelfDeposit",
                IdempotencyKey: idemKey,
                SourceOperationType: "SecurityDepositSelfDeposit",
                SourceOperationId: effectiveOpId,
                CommitType: "SecurityDepositLock",
                CurrencyCode: currency,
                CreatedByActorUserId: guard.Value.ActorUserId,
                Notes: memo,
                Lines:
                [
                    new PostLedgerLineCommand(ensured.Value.LedgerAccount.LedgerAccountId, "Available", "Debit", request.Amount, memo),
                    new PostLedgerLineCommand(ensured.Value.LedgerAccount.LedgerAccountId, "SecurityDeposit", "Credit", request.Amount, memo),
                ]),
            ct);

        if (!commitRes.IsSuccess) return Result<MySecurityDepositSummaryDto>.Failure(commitRes.Error!);

        if (!alreadyCommitted)
        {
            await db.ReloadAsync(ensured.Value.Wallet, ct);
            var nowUtc = timeProvider.GetUtcNow();
            // Option C: Self-deposit ONLY replenishes the user's own security deposit balance.
            // It NEVER reduces uncovered claims on security_deposit_cases or legacy shortfall.
            // Partial replenishment MUST leave any active replenishment deadline untouched.
            var policyRes = await resolver.ResolveAsync(guard.Value.AccountId, actor.ActorRole, currency, nowUtc, ct);
            if (policyRes.IsSuccess)
            {
                var p = policyRes.Value!;
                var meetsRequirement = p.EnforcementMode is "Exempt" or "OptionalBadge"
                    || (p.EnforcementMode == "FixedRequired"
                        && p.RequiredAmount.HasValue
                        && ensured.Value.Wallet.SecurityDepositBalance >= p.RequiredAmount.Value);
                if (meetsRequirement && ensured.Value.Wallet.ClearReplenishmentWindow(nowUtc))
                {
                    await db.SaveChangesAsync(ct);

                    if (notifications is not null)
                    {
                        var isPartnerActor = actor.IsInAnyRole(
                            HamoolaActorRoles.PartnerDispatcher,
                            HamoolaActorRoles.IndependentDriver,
                            HamoolaActorRoles.FleetDriver);
                        await notifications.PublishAsync(new NotificationPublishRequest(
                            PortalScope: isPartnerActor ? NotificationPortalScopes.PartnerWeb : NotificationPortalScopes.ShipperWeb,
                            RecipientAccountId: guard.Value.AccountId,
                            RecipientStaffId: null,
                            TargetStaffRole: null,
                            Category: NotificationCategories.Finance,
                            Severity: NotificationSeverities.Success,
                            EventCode: "Finance.SecurityDepositReplenished",
                            TitleAr: "تم استكمال وديعة الالتزام بنجاح",
                            TitleEn: "Security Deposit Replenished",
                            BodyAr: "أصبحت وديعة الالتزام مستوفية للحد المطلوب واستُعيدت أهليتك للمنافسة والتشغيل.",
                            BodyEn: "Your security deposit now meets the required threshold and full operational eligibility is restored.",
                            ActionRoute: "/wallet",
                            EntityType: "SecurityDeposit",
                            EntityId: ensured.Value.Wallet.WalletId,
                            DedupeKey: $"deposit-replenished:{ensured.Value.Wallet.WalletId:N}:{nowUtc.ToUnixTimeSeconds()}"), ct);
                    }
                }
            }
        }

        return await GetMySummaryAsync(currency, ct);
    }

    public Task<Result<MySecurityDepositSummaryDto>> RefundSelfAsync(
        SelfServiceSecurityDepositRequest request,
        CancellationToken ct = default)
        => transactionRunner.ExecuteAsync(token => RefundSelfCoreAsync(request, token), ct);

    private async Task<Result<MySecurityDepositSummaryDto>> RefundSelfCoreAsync(
        SelfServiceSecurityDepositRequest request,
        CancellationToken ct)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<MySecurityDepositSummaryDto>.Failure(guard.Error!);

        var currency = Wallet.NormalizeCurrencyCode(request.CurrencyCode);
        if (currency is null)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (request.Amount <= 0m)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        var opId = Guid.CreateVersion7();
        var idemKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
            ? $"srfd:{opId:N}"
            : $"srfd:{guard.Value.AccountId:N}:{request.IdempotencyKey.Trim()}";

        var existingCommit = await db.LedgerCommits
            .AsNoTracking()
            .Where(c => c.IdempotencyScope == "SecurityDepositSelfRefund" && c.IdempotencyKey == idemKey)
            .Select(c => new { c.SourceOperationId, c.CurrencyCode })
            .FirstOrDefaultAsync(ct);

        if (existingCommit is not null && !string.Equals(existingCommit.CurrencyCode, currency, StringComparison.OrdinalIgnoreCase))
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.Ledger.IdempotencyKeyPayloadMismatch", ErrorKind.Conflict));
        }

        var wallet = await db.Wallets
            .FirstOrDefaultAsync(w => w.OwnerAccountId == guard.Value.AccountId && w.CurrencyCode == currency, ct);
        if (wallet is null)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        await transactionRunner.LockWalletsAsync([wallet.WalletId], ct);
        await db.ReloadAsync(wallet, ct);

        // Re-check inside the wallet row lock so concurrent identical replays reuse the winner's SourceOperationId.
        existingCommit = await db.LedgerCommits
            .AsNoTracking()
            .Where(c => c.IdempotencyScope == "SecurityDepositSelfRefund" && c.IdempotencyKey == idemKey)
            .Select(c => new { c.SourceOperationId, c.CurrencyCode })
            .FirstOrDefaultAsync(ct);
        if (existingCommit is not null && !string.Equals(existingCommit.CurrencyCode, currency, StringComparison.OrdinalIgnoreCase))
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.Ledger.IdempotencyKeyPayloadMismatch", ErrorKind.Conflict));
        }

        var memo = string.IsNullOrWhiteSpace(request.Reason)
            ? "Security deposit release back to available balance"
            : request.Reason.Trim();

        if (existingCommit is not null)
        {
            var ensuredReplay = await ledgerService.EnsureWalletWithLedgerAccountAsync(
                guard.Value.AccountId, currency, guard.Value.ActorUserId, ct);
            if (!ensuredReplay.IsSuccess) return Result<MySecurityDepositSummaryDto>.Failure(ensuredReplay.Error!);

            var replayRes = await ledgerService.PostBalancedCommitAsync(
                new PostLedgerCommitCommand(
                    IdempotencyScope: "SecurityDepositSelfRefund",
                    IdempotencyKey: idemKey,
                    SourceOperationType: "SecurityDepositSelfRefund",
                    SourceOperationId: existingCommit.SourceOperationId,
                    CommitType: "SecurityDepositRelease",
                    CurrencyCode: currency,
                    CreatedByActorUserId: guard.Value.ActorUserId,
                    Notes: memo,
                    Lines:
                    [
                        new PostLedgerLineCommand(ensuredReplay.Value.LedgerAccount.LedgerAccountId, "SecurityDeposit", "Debit", request.Amount, memo),
                        new PostLedgerLineCommand(ensuredReplay.Value.LedgerAccount.LedgerAccountId, "Available", "Credit", request.Amount, memo),
                    ]),
                ct);
            if (!replayRes.IsSuccess) return Result<MySecurityDepositSummaryDto>.Failure(replayRes.Error!);
            return await GetMySummaryAsync(currency, ct);
        }

        if (wallet.SecurityDepositLockedAmount > 0m)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.SecurityDeposit.LockedByOpenCase", ErrorKind.Conflict));
        }

        // NOTE: HeldBalance == 0 guards against currently held freight escrow, but does not by itself
        // prove absence of active Execution/PH06-PH09 trip obligations until that module contract exists.
        if (wallet.HeldBalance > 0m)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.SecurityDeposit.OpenTripObligations", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();

        var hasOpenCase = await db.SecurityDepositCases
            .AsNoTracking()
            .AnyAsync(c => c.ViolatorOwnerAccountId == guard.Value.AccountId
                && c.CurrencyCode == currency
                && (c.CaseStatus == "LockedForReview" || c.CaseStatus == "PendingSuperAdminApproval"), ct);
        if (hasOpenCase)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.SecurityDeposit.LockedByOpenCase", ErrorKind.Conflict));
        }

        // Option C: block refund ONLY while an uncovered claim has an active NON-EXPIRED PendingReview.
        // Expired reviews, closed reviews, and legacy historical claims (NULL status) never block permanently.
        var hasActiveUncoveredReview = await db.SecurityDepositCases
            .AsNoTracking()
            .AnyAsync(c => c.ViolatorOwnerAccountId == guard.Value.AccountId
                && c.CurrencyCode == currency
                && c.ShortfallAmount > 0m
                && c.UncoveredClaimReviewStatus == "PendingReview"
                && c.UncoveredClaimReviewDueAtUtc != null
                && c.UncoveredClaimReviewDueAtUtc > nowUtc, ct);
        if (hasActiveUncoveredReview)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.SecurityDeposit.UncoveredClaimReviewActive", ErrorKind.Conflict));
        }

        if (request.Amount > wallet.SecurityDepositFreeBalance)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.Wallets.InsufficientSecurityDepositBalance", ErrorKind.Unprocessable));
        }

        // Fail-Closed if policy cannot be resolved.
        var policyRes = await resolver.ResolveAsync(guard.Value.AccountId, actor.ActorRole, currency, nowUtc, ct);
        if (!policyRes.IsSuccess)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(policyRes.Error!);
        }

        var policy = policyRes.Value!;
        if (policy.EnforcementMode == "ProgressiveReserve")
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.SecurityDeposit.ModeNotSupportedInR1", ErrorKind.Unprocessable));
        }

        if (policy.EnforcementMode == "FixedRequired"
            && policy.RequiredAmount.HasValue
            && (wallet.SecurityDepositBalance - request.Amount) < policy.RequiredAmount.Value)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.SecurityDeposit.BelowRequiredMinimum", ErrorKind.Unprocessable));
        }

        if (policy.CooldownReleaseHours.HasValue && policy.CooldownReleaseHours.Value > 0)
        {
            var lastResolved = await db.SecurityDepositCases
                .AsNoTracking()
                .Where(c => c.ViolatorOwnerAccountId == guard.Value.AccountId
                    && c.CurrencyCode == currency
                    && c.ResolvedAtUtc != null)
                .OrderByDescending(c => c.ResolvedAtUtc)
                .Select(c => c.ResolvedAtUtc)
                .FirstOrDefaultAsync(ct);

            if (lastResolved.HasValue && lastResolved.Value.AddHours(policy.CooldownReleaseHours.Value) > nowUtc)
            {
                return Result<MySecurityDepositSummaryDto>.Failure(
                    new DomainError("Finance.SecurityDeposit.CooldownActive", ErrorKind.Conflict));
            }
        }

        var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            guard.Value.AccountId,
            currency,
            guard.Value.ActorUserId,
            ct);
        if (!ensured.IsSuccess) return Result<MySecurityDepositSummaryDto>.Failure(ensured.Error!);

        var commitRes = await ledgerService.PostBalancedCommitAsync(
            new PostLedgerCommitCommand(
                IdempotencyScope: "SecurityDepositSelfRefund",
                IdempotencyKey: idemKey,
                SourceOperationType: "SecurityDepositSelfRefund",
                SourceOperationId: opId,
                CommitType: "SecurityDepositRelease",
                CurrencyCode: currency,
                CreatedByActorUserId: guard.Value.ActorUserId,
                Notes: memo,
                Lines:
                [
                    new PostLedgerLineCommand(ensured.Value.LedgerAccount.LedgerAccountId, "SecurityDeposit", "Debit", request.Amount, memo),
                    new PostLedgerLineCommand(ensured.Value.LedgerAccount.LedgerAccountId, "Available", "Credit", request.Amount, memo),
                ]),
            ct);

        if (!commitRes.IsSuccess) return Result<MySecurityDepositSummaryDto>.Failure(commitRes.Error!);

        return await GetMySummaryAsync(currency, ct);
    }

    private async Task<IReadOnlyList<SecurityDepositCaseDto>> MapCasesAsync(
        IReadOnlyList<SecurityDepositCase> rows,
        Guid currentActorUserId,
        CancellationToken ct)
    {
        if (rows.Count == 0) return [];
        var accountIds = rows
            .SelectMany(r => r.HarmedOwnerAccountId.HasValue
                ? new[] { r.ViolatorOwnerAccountId, r.HarmedOwnerAccountId.Value }
                : new[] { r.ViolatorOwnerAccountId })
            .Distinct()
            .ToList();

        var summaries = await accountDisplayReader.GetAccountSummariesAsync(accountIds, ct);
        var isSuperAdmin = actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin);

        return rows.Select(c =>
        {
            summaries.TryGetValue(c.ViolatorOwnerAccountId, out var violator);
            AccountDisplaySummary? harmed = null;
            if (c.HarmedOwnerAccountId.HasValue)
            {
                summaries.TryGetValue(c.HarmedOwnerAccountId.Value, out harmed);
            }

            var isSelf = actor.AccountId.HasValue && c.ViolatorOwnerAccountId == actor.AccountId.Value;
            var canApprove = isSuperAdmin
                && c.CaseStatus == "PendingSuperAdminApproval"
                && c.ProposedByActorUserId != currentActorUserId
                && !isSelf;

            var totalApproved = c.CompensationAmount + c.PenaltyAmount;
            var totalPaid = Math.Max(0m, totalApproved - c.ShortfallAmount);
            // Compensation always has strict priority over platform penalty during settlement.
            var paidComp = Math.Min(c.CompensationAmount, totalPaid);
            var uncoveredComp = Math.Max(0m, c.CompensationAmount - paidComp);
            var paidPenalty = Math.Min(c.PenaltyAmount, Math.Max(0m, totalPaid - paidComp));
            var uncoveredPenalty = Math.Max(0m, c.PenaltyAmount - paidPenalty);

            return new SecurityDepositCaseDto(
                c.CaseId,
                c.CaseReference,
                c.ViolatorOwnerAccountId,
                violator?.DisplayName ?? c.ViolatorOwnerAccountId.ToString("N")[..8],
                violator?.RoleLabel,
                c.HarmedOwnerAccountId,
                harmed?.DisplayName,
                c.LoadId,
                c.LoadCode,
                c.CurrencyCode,
                c.PolicySnapshotJson,
                c.LockedAmount,
                c.CompensationAmount,
                c.PenaltyAmount,
                c.ShortfallAmount,
                c.CaseStatus,
                c.DecisionType,
                c.Reason,
                c.DecisionReason,
                c.EvidenceRef,
                c.ProposedByActorUserId,
                c.ProposedAtUtc,
                c.ResolvedByActorUserId,
                c.ResolvedAtUtc,
                c.CreatedByActorUserId,
                c.CreatedAtUtc,
                c.LedgerCommitId,
                c.EdgeAlertSentAtUtc,
                c.ReplenishDueAtUtc,
                isSelf,
                canApprove,
                c.ConcurrencyVersion,
                paidComp,
                uncoveredComp,
                paidPenalty,
                uncoveredPenalty,
                c.UncoveredClaimReviewStatus,
                c.UncoveredClaimReviewDueAtUtc,
                c.UncoveredClaimReviewNotes);
        }).ToList();
    }

    private sealed record SnapshotPayload(
        string? EnforcementMode,
        decimal? RequiredAmount,
        int? ReplenishGraceHours,
        decimal SlashMakerCheckerThreshold,
        string? ActorRoleCode = null);

    private static SnapshotPayload ParseSnapshot(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<SnapshotPayload>(json, new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
            }) ?? new SnapshotPayload(null, null, null, 0m);
        }
        catch
        {
            return new SnapshotPayload(null, null, null, 0m);
        }
    }

    private static SecurityDepositPolicyDto MapPolicy(SecurityDepositPolicy p) => new(
        p.PolicyId,
        p.ActorRoleCode,
        p.CurrencyCode,
        p.EnforcementMode,
        p.RequiredAmount,
        p.ReserveRatePerSettlement,
        p.ReplenishGraceHours,
        p.CooldownReleaseHours,
        p.SlashMakerCheckerThreshold,
        p.PolicyVersion,
        p.EffectiveFromUtc,
        p.EffectiveToUtc,
        p.IsActive,
        p.AuditReason,
        p.CreatedByActorUserId,
        p.CreatedAtUtc,
        p.ConcurrencyVersion,
        p.UncoveredClaimReviewDays);

    private async Task ApplyPolicyTransitionToWalletsAsync(
        string policyRole,
        string currency,
        SecurityDepositPolicy? previousActive,
        SecurityDepositPolicy newPolicy,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var activeOverrideOwners = await db.SecurityDepositUserOverrides
            .AsNoTracking()
            .Where(o => o.CurrencyCode == currency
                && o.IsActive
                && o.EffectiveFromUtc <= nowUtc
                && (o.EffectiveToUtc == null || o.EffectiveToUtc > nowUtc))
            .Select(o => o.OwnerAccountId)
            .Distinct()
            .ToListAsync(ct);

        var overrideSet = activeOverrideOwners.ToHashSet();
        var changed = false;

        // 1. Clear active replenishment windows on matching wallets that now satisfy the policy (or are exempt/optional).
        var clearCandidates = await db.Wallets
            .Where(w => w.CurrencyCode == currency
                && (w.ReplenishmentStartedAtUtc != null || w.ReplenishmentDueAtUtc != null)
                && (newPolicy.EnforcementMode == "Exempt"
                    || newPolicy.EnforcementMode == "OptionalBadge"
                    || (newPolicy.EnforcementMode == "FixedRequired"
                        && newPolicy.RequiredAmount.HasValue
                        && w.SecurityDepositBalance >= newPolicy.RequiredAmount.Value)))
            .ToListAsync(ct);

        var toEvaluateClear = clearCandidates.Where(w => !overrideSet.Contains(w.OwnerAccountId)).ToList();
        if (toEvaluateClear.Count > 0)
        {
            var clearSummaries = await accountDisplayReader.GetAccountSummariesAsync(
                toEvaluateClear.Select(w => w.OwnerAccountId).Distinct().ToList(), ct);
            foreach (var w in toEvaluateClear)
            {
                var mappedRole = SecurityDepositPolicyResolver.MapActorRoleToPolicyRole(
                    clearSummaries.GetValueOrDefault(w.OwnerAccountId)?.RoleLabel);
                if (mappedRole == policyRole && w.ClearReplenishmentWindow(nowUtc))
                {
                    changed = true;
                }
            }
        }

        // 2. Raising FixedRequired minimum: grant transitional grace ONLY to previously compliant wallets
        //    that dropped below the new minimum and do NOT already have an active/expired window.
        if (newPolicy.EnforcementMode == "FixedRequired"
            && newPolicy.RequiredAmount.HasValue
            && previousActive?.EnforcementMode == "FixedRequired"
            && previousActive.RequiredAmount.HasValue
            && newPolicy.RequiredAmount.Value > previousActive.RequiredAmount.Value)
        {
            var prevReq = previousActive.RequiredAmount.Value;
            var newReq = newPolicy.RequiredAmount.Value;
            var graceCandidates = await db.Wallets
                .Where(w => w.CurrencyCode == currency
                    && w.SecurityDepositBalance >= prevReq
                    && w.SecurityDepositBalance < newReq
                    && w.ReplenishmentStartedAtUtc == null
                    && w.ReplenishmentDueAtUtc == null)
                .ToListAsync(ct);

            var toEvaluateGrace = graceCandidates.Where(w => !overrideSet.Contains(w.OwnerAccountId)).ToList();
            if (toEvaluateGrace.Count > 0)
            {
                var graceSummaries = await accountDisplayReader.GetAccountSummariesAsync(
                    toEvaluateGrace.Select(w => w.OwnerAccountId).Distinct().ToList(), ct);
                var graceHours = newPolicy.ReplenishGraceHours ?? 0;
                foreach (var w in toEvaluateGrace)
                {
                    var mappedRole = SecurityDepositPolicyResolver.MapActorRoleToPolicyRole(
                        graceSummaries.GetValueOrDefault(w.OwnerAccountId)?.RoleLabel);
                    if (mappedRole == policyRole && w.StartReplenishmentWindowIfInactive(graceHours, nowUtc))
                    {
                        changed = true;
                    }
                }
            }
        }

        if (changed)
        {
            await db.SaveChangesAsync(ct);
        }
    }

    private async Task ApplySingleWalletTransitionAsync(
        Guid ownerAccountId,
        string currency,
        string? prevMode,
        decimal? prevRequired,
        ResolvedSecurityDepositPolicyDto nextPolicy,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var wallet = await db.Wallets
            .FirstOrDefaultAsync(w => w.OwnerAccountId == ownerAccountId && w.CurrencyCode == currency, ct);
        if (wallet is null) return;

        var changed = false;
        if (nextPolicy.EnforcementMode is "Exempt" or "OptionalBadge"
            || (nextPolicy.EnforcementMode == "FixedRequired"
                && nextPolicy.RequiredAmount.HasValue
                && wallet.SecurityDepositBalance >= nextPolicy.RequiredAmount.Value))
        {
            changed = wallet.ClearReplenishmentWindow(nowUtc);
        }
        else if (nextPolicy.EnforcementMode == "FixedRequired"
            && nextPolicy.RequiredAmount.HasValue
            && prevMode == "FixedRequired"
            && prevRequired.HasValue
            && nextPolicy.RequiredAmount.Value > prevRequired.Value
            && wallet.SecurityDepositBalance >= prevRequired.Value
            && wallet.SecurityDepositBalance < nextPolicy.RequiredAmount.Value)
        {
            changed = wallet.StartReplenishmentWindowIfInactive(nextPolicy.ReplenishGraceHours ?? 0, nowUtc);
        }

        if (changed)
        {
            await db.SaveChangesAsync(ct);
        }
    }

    private Result<Guid> EnsureFinanceAdmin()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
            return Result<Guid>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        if (!actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
            return Result<Guid>.Failure(new DomainError("Finance.Access.FinanceAdminRequired", ErrorKind.Forbidden));
        return Result<Guid>.Success(actor.ActorUserId.Value);
    }

    private Result<Guid> EnsureSuperAdmin()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
            return Result<Guid>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        if (!actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin))
            return Result<Guid>.Failure(new DomainError("Finance.Access.SuperAdminRequired", ErrorKind.Forbidden));
        return Result<Guid>.Success(actor.ActorUserId.Value);
    }

    private Result<(Guid ActorUserId, Guid AccountId)> EnsureCustomerAccess()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
            return Result<(Guid, Guid)>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
            return Result<(Guid, Guid)>.Failure(new DomainError("Finance.Access.FleetDriverForbidden", ErrorKind.Forbidden));
        return Result<(Guid, Guid)>.Success((actor.ActorUserId.Value, actor.AccountId ?? actor.ActorUserId.Value));
    }
}
