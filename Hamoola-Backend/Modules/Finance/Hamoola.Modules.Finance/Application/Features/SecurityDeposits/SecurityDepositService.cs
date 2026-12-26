using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.SecurityDeposits;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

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
    TimeProvider timeProvider)
{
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
                p.ConcurrencyVersion))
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

        var existingVersions = await db.SecurityDepositPolicies
            .Where(p => p.ActorRoleCode == role && p.CurrencyCode == currency)
            .ToListAsync(ct);

        var nextVersion = existingVersions.Count == 0 ? 1 : existingVersions.Max(p => p.PolicyVersion) + 1;

        var createdRes = SecurityDepositPolicy.Create(
            role,
            currency,
            request.EnforcementMode,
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
            nowUtc);

        if (!createdRes.IsSuccess) return Result<SecurityDepositPolicyDto>.Failure(createdRes.Error!);

        foreach (var active in existingVersions.Where(p => p.IsActive))
        {
            active.Deactivate(active.ConcurrencyVersion, $"Superseded by policy v{nextVersion}", guard.Value, nowUtc);
        }

        var policy = createdRes.Value!;
        db.SecurityDepositPolicies.Add(policy);
        await db.SaveChangesAsync(ct);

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

        var summaries = await accountDisplayReader.GetAccountSummariesAsync([item.OwnerAccountId], ct);
        summaries.TryGetValue(item.OwnerAccountId, out var s);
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
        if (harmedWallet is not null) await db.ReloadAsync(harmedWallet, ct);

        var violatorEnsured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            entity.ViolatorOwnerAccountId,
            entity.CurrencyCode,
            guard.Value,
            ct);
        if (!violatorEnsured.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(violatorEnsured.Error!);

        // Release case lock before posting slash debit (keeps balance >= locked invariant strict).
        var releaseLockRes = violatorWallet.ReleaseSecurityDepositLock(entity.LockedAmount, nowUtc);
        if (!releaseLockRes.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(releaseLockRes.Error!);

        Guid? commitId = null;
        decimal actualShortfall = 0m;
        bool triggerEdgeAlert = false;
        DateTimeOffset? replenishDueAtUtc = null;

        if (totalSlash > 0m)
        {
            // Deduct up to available SecurityDepositBalance (protects non-negative balance invariant).
            var availableToSlash = violatorWallet.SecurityDepositBalance;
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

            if (actualShortfall > 0m)
            {
                violatorWallet.RecordSecurityDepositShortfall(actualShortfall, nowUtc);
            }

            // Single-fire edge replenishment alert when collateral drops below policy minimum.
            if (snapshot.RequiredAmount.HasValue
                && snapshot.EnforcementMode is "FixedRequired" or "ProgressiveReserve"
                && violatorWallet.SecurityDepositBalance < snapshot.RequiredAmount.Value)
            {
                triggerEdgeAlert = true;
                if (snapshot.ReplenishGraceHours.HasValue && snapshot.ReplenishGraceHours.Value > 0)
                {
                    replenishDueAtUtc = nowUtc.AddHours(snapshot.ReplenishGraceHours.Value);
                }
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
            nowUtc);

        if (!settleRes.IsSuccess) return Result<SecurityDepositCaseDto>.Failure(settleRes.Error!);

        await db.SaveChangesAsync(ct);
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

        var latestEdgeCase = await db.SecurityDepositCases
            .AsNoTracking()
            .Where(c => c.ViolatorOwnerAccountId == accountId
                && c.CurrencyCode == currency
                && c.EdgeAlertSentAtUtc != null)
            .OrderByDescending(c => c.EdgeAlertSentAtUtc)
            .Select(c => new { c.EdgeAlertSentAtUtc, c.ReplenishDueAtUtc })
            .FirstOrDefaultAsync(ct);

        var policyRes = await resolver.ResolveAsync(accountId, actor.ActorRole, currency, nowUtc, ct);
        var policy = policyRes.IsSuccess ? policyRes.Value : null;

        var balance = wallet?.SecurityDepositBalance ?? 0m;
        var locked = wallet?.SecurityDepositLockedAmount ?? 0m;
        var shortfall = wallet?.SecurityDepositShortfallAmount ?? 0m;
        var required = policy?.EnforcementMode is "FixedRequired" ? (policy.RequiredAmount ?? 0m) : 0m;
        var gap = required > balance ? required - balance : 0m;
        var needsReplenish = gap > 0m || shortfall > 0m;

        return Result<MySecurityDepositSummaryDto>.Success(new MySecurityDepositSummaryDto(
            CurrencyCode: currency,
            SecurityDepositBalance: balance,
            SecurityDepositLockedAmount: locked,
            SecurityDepositFreeBalance: balance - locked,
            SecurityDepositShortfallAmount: shortfall,
            AvailableBalance: wallet?.AvailableBalance ?? 0m,
            HeldBalance: wallet?.HeldBalance ?? 0m,
            OpenCasesCount: openCasesCount,
            NeedsReplenishment: needsReplenish,
            ReplenishmentGapAmount: gap,
            ReplenishDueAtUtc: needsReplenish ? latestEdgeCase?.ReplenishDueAtUtc : null,
            EdgeAlertSentAtUtc: needsReplenish ? latestEdgeCase?.EdgeAlertSentAtUtc : null,
            EffectivePolicy: policy));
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

        var commitRes = await ledgerService.PostBalancedCommitAsync(
            new PostLedgerCommitCommand(
                IdempotencyScope: "SecurityDepositSelfDeposit",
                IdempotencyKey: idemKey,
                SourceOperationType: "SecurityDepositSelfDeposit",
                SourceOperationId: opId,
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

        var wallet = await db.Wallets
            .FirstOrDefaultAsync(w => w.OwnerAccountId == guard.Value.AccountId && w.CurrencyCode == currency, ct);
        if (wallet is null)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        if (wallet.SecurityDepositLockedAmount > 0m)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.SecurityDeposit.LockedByOpenCase", ErrorKind.Conflict));
        }

        if (wallet.HeldBalance > 0m)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.SecurityDeposit.OpenTripObligations", ErrorKind.Conflict));
        }

        if (wallet.SecurityDepositShortfallAmount > 0m)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.SecurityDeposit.ShortfallOutstanding", ErrorKind.Conflict));
        }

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

        if (request.Amount > wallet.SecurityDepositFreeBalance)
        {
            return Result<MySecurityDepositSummaryDto>.Failure(
                new DomainError("Finance.Wallets.InsufficientSecurityDepositBalance", ErrorKind.Unprocessable));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var policyRes = await resolver.ResolveAsync(guard.Value.AccountId, actor.ActorRole, currency, nowUtc, ct);
        if (policyRes.IsSuccess)
        {
            var policy = policyRes.Value!;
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
        }

        var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            guard.Value.AccountId,
            currency,
            guard.Value.ActorUserId,
            ct);
        if (!ensured.IsSuccess) return Result<MySecurityDepositSummaryDto>.Failure(ensured.Error!);

        var opId = Guid.CreateVersion7();
        var idemKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
            ? $"srfd:{opId:N}"
            : $"srfd:{guard.Value.AccountId:N}:{request.IdempotencyKey.Trim()}";

        var memo = string.IsNullOrWhiteSpace(request.Reason)
            ? "Security deposit release back to available balance"
            : request.Reason.Trim();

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
                c.ConcurrencyVersion);
        }).ToList();
    }

    private sealed record SnapshotPayload(
        string? EnforcementMode,
        decimal? RequiredAmount,
        int? ReplenishGraceHours,
        decimal SlashMakerCheckerThreshold);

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
        p.ConcurrencyVersion);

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
