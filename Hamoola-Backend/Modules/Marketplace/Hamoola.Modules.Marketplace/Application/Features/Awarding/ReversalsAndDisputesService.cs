using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Outbox;
using Hamoola.Modules.Marketplace.Domain.Awarding;
using Hamoola.Modules.Marketplace.Domain.Outbox;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Application.Features.Awarding;

/// <summary>
/// Manages post-award reversal requests and unified load disputes.
/// Strictly separates <c>Admin</c> investigation/triage from exclusive <c>SuperAdmin</c> financial dispositions.
/// </summary>
internal sealed class ReversalsAndDisputesService(
    IMarketplaceDbContext db,
    ICurrentActorContext actor,
    IFinanceEscrowGateway escrowGateway,
    ITransportLoadOperationsGateway transportGateway,
    TimeProvider timeProvider,
    IAccountDisplayReader? accountDisplay = null)
{
    private const int DefaultReversalResponseWindowMinutes = 120;

    public async Task<Result<LoadReversalRequestDto>> SubmitReversalAsync(
        Guid awardId,
        SubmitReversalRequest request,
        CancellationToken ct = default)
    {
        var award = await db.LoadAwards.FirstOrDefaultAsync(x => x.AwardId == awardId, ct);
        if (award is null)
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Marketplace.Awards.NotFound", ErrorKind.NotFound));
        }

        if (award.AwardStatus != "ActiveEscrowFunded")
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Marketplace.Awards.NotActive", ErrorKind.Conflict));
        }

        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue || !actor.AccountId.HasValue)
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var actorUserId = actor.ActorUserId.Value;
        var actorAccountId = actor.AccountId.Value;

        string requesterRole;
        Guid counterpartyAccountId;
        if (award.OwnerAccountId == actorAccountId)
        {
            requesterRole = "LoadOwner";
            counterpartyAccountId = award.WinningProviderAccountId;
        }
        else if (award.WinningProviderAccountId == actorAccountId)
        {
            requesterRole = "WinningProvider";
            counterpartyAccountId = award.OwnerAccountId;
        }
        else
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var hasActive = await db.LoadReversalRequests
            .AnyAsync(x => x.AwardId == awardId && LoadReversalRequest.ActiveStatuses.Contains(x.RequestStatus), ct);
        if (hasActive)
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Marketplace.Reversals.ActiveRequestExists", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var createdRes = LoadReversalRequest.Submit(
            awardId: award.AwardId,
            loadId: award.LoadId,
            requestedByAccountId: actorAccountId,
            requestedByActorUserId: actorUserId,
            requestedByRole: requesterRole,
            counterpartyAccountId: counterpartyAccountId,
            reasonCode: request.ReasonCode,
            reasonDetails: request.ReasonDetails,
            responseWindowMinutes: DefaultReversalResponseWindowMinutes,
            settingsVersionSnapshot: award.SettingsVersionSnapshot,
            suggestedCompensationRate: 0m,
            isWithinFreeReversalWindow: (nowUtc - award.AwardedAtUtc) <= TimeSpan.FromMinutes(30),
            nowUtc: nowUtc);

        if (!createdRes.IsSuccess)
        {
            return Result<LoadReversalRequestDto>.Failure(createdRes.Error!);
        }

        db.LoadReversalRequests.Add(createdRes.Value!);
        await db.SaveChangesAsync(ct);

        return Result<LoadReversalRequestDto>.Success(MapReversal(createdRes.Value!));
    }

    public async Task<Result<LoadReversalRequestDto>> RespondToReversalAsync(
        Guid reversalRequestId,
        RespondReversalRequest request,
        CancellationToken ct = default)
    {
        var entity = await db.LoadReversalRequests.FirstOrDefaultAsync(x => x.ReversalRequestId == reversalRequestId, ct);
        if (entity is null)
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Marketplace.Reversals.NotFound", ErrorKind.NotFound));
        }

        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue || entity.CounterpartyAccountId != actor.AccountId)
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var res = entity.RespondByCounterparty(request.ExpectedVersion, actor.ActorUserId.Value, request.Approve, request.Notes, timeProvider.GetUtcNow());
        if (!res.IsSuccess)
        {
            return Result<LoadReversalRequestDto>.Failure(res.Error!);
        }

        await db.SaveChangesAsync(ct);
        return Result<LoadReversalRequestDto>.Success(MapReversal(entity));
    }

    public async Task<Result<LoadReversalRequestDto>> TriageReversalByAdminAsync(
        Guid reversalRequestId,
        AdminTriageReversalRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue || !actor.IsInAnyRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin))
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var entity = await db.LoadReversalRequests.FirstOrDefaultAsync(x => x.ReversalRequestId == reversalRequestId, ct);
        if (entity is null)
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Marketplace.Reversals.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        entity.EscalateIfTimedOut(nowUtc);

        var res = entity.RecordAdminTriage(request.ExpectedVersion, actor.ActorUserId.Value, request.Notes, nowUtc);
        if (!res.IsSuccess)
        {
            return Result<LoadReversalRequestDto>.Failure(res.Error!);
        }

        await db.SaveChangesAsync(ct);
        return Result<LoadReversalRequestDto>.Success(MapReversal(entity));
    }

    public async Task<Result<LoadReversalRequestDto>> DecideReversalBySuperAdminAsync(
        Guid reversalRequestId,
        SuperAdminDecideReversalRequest request,
        CancellationToken ct = default)
    {
        // Exclusive SuperAdmin financial sovereignty.
        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue || !actor.IsInRole(HamoolaActorRoles.SuperAdmin))
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Marketplace.Reversals.SuperAdminRequired", ErrorKind.Forbidden));
        }

        var superAdminUserId = actor.ActorUserId.Value;

        var entity = await db.LoadReversalRequests.FirstOrDefaultAsync(x => x.ReversalRequestId == reversalRequestId, ct);
        if (entity is null)
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Marketplace.Reversals.NotFound", ErrorKind.NotFound));
        }

        var award = await db.LoadAwards.FirstOrDefaultAsync(x => x.AwardId == entity.AwardId, ct);
        if (award is null)
        {
            return Result<LoadReversalRequestDto>.Failure(new DomainError("Marketplace.Awards.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        entity.EscalateIfTimedOut(nowUtc);

        Guid? dispositionOperationId = null;
        if (request.ApproveCancellation)
        {
            var compensation = request.CompensationAmount ?? 0m;
            var fee = request.CancellationFeeAmount ?? 0m;
            var ownerRefund = Math.Max(0m, award.TotalOwnerEscrowAmount - compensation - fee);

            var dispositionType = request.FinancialDecisionType switch
            {
                "NoFinancialImpact" => "NoFinancialImpact",
                "FullRefundToOwner" => "FullRefundToOwner",
                _ => "SplitSettlement",
            };

            if (dispositionType == "FullRefundToOwner")
            {
                ownerRefund = award.TotalOwnerEscrowAmount;
                compensation = 0m;
                fee = 0m;
            }

            var dispRes = await escrowGateway.CreateEscrowDispositionAsync(new CreateEscrowDispositionCommand(
                EscrowOperationId: award.EscrowOperationId,
                LoadId: award.LoadId,
                LoadAwardId: award.AwardId,
                SourceDecisionType: "LoadReversalRequest",
                SourceDecisionId: entity.ReversalRequestId,
                DispositionType: dispositionType,
                CurrencyCode: award.LoadCurrency,
                OwnerRefundAmount: ownerRefund,
                ProviderPayoutAmount: compensation,
                PlatformFeeRetainedAmount: fee,
                WinningProviderAccountId: award.WinningProviderAccountId,
                DecidedBySuperAdminUserId: superAdminUserId,
                DecisionNotes: request.DecisionNotes), ct);

            if (!dispRes.IsSuccess)
            {
                return Result<LoadReversalRequestDto>.Failure(dispRes.Error!);
            }

            dispositionOperationId = dispRes.Value!.DispositionOperationId;

            var cancelRes = award.CancelBySuperAdminReversal(superAdminUserId, entity.ReversalRequestId, request.DecisionNotes, nowUtc);
            if (!cancelRes.IsSuccess)
            {
                return Result<LoadReversalRequestDto>.Failure(cancelRes.Error!);
            }
        }

        var decideRes = entity.DecideBySuperAdmin(
            expectedVersion: request.ExpectedVersion,
            superAdminUserId: superAdminUserId,
            approveCancellation: request.ApproveCancellation,
            decisionNotes: request.DecisionNotes,
            financialDecisionType: request.FinancialDecisionType,
            compensationAmount: request.CompensationAmount,
            cancellationFeeAmount: request.CancellationFeeAmount,
            decisionCurrency: (request.CompensationAmount.HasValue || request.CancellationFeeAmount.HasValue) ? award.LoadCurrency : null,
            postReversalLoadOutcome: request.PostReversalLoadOutcome,
            escrowDispositionOperationId: dispositionOperationId,
            nowUtc: nowUtc);

        if (!decideRes.IsSuccess)
        {
            return Result<LoadReversalRequestDto>.Failure(decideRes.Error!);
        }

        await db.SaveChangesAsync(ct);

        if (request.ApproveCancellation)
        {
            var targetStatus = request.PostReversalLoadOutcome == "EligibleForRepublish" ? "Draft" : "Cancelled";
            var syncRes = await transportGateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
                LoadId: award.LoadId,
                TargetLoadStatus: targetStatus,
                ExpectedDraftVersion: null,
                ActorUserId: superAdminUserId,
                ActorRole: HamoolaActorRoles.SuperAdmin,
                ReasonCode: "SUPERADMIN_REVERSAL_APPROVED",
                ReasonNotes: request.DecisionNotes), ct);
            if (!syncRes.IsSuccess)
            {
                return Result<LoadReversalRequestDto>.Failure(syncRes.Error!);
            }
        }

        return Result<LoadReversalRequestDto>.Success(await EnrichSingleReversalAsync(entity, award, ct));
    }

    public async Task<Result<(IReadOnlyList<LoadReversalRequestDto> Items, PaginationMeta Meta)>> ListReversalsAsync(
        string? status,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 100);

        var query = db.LoadReversalRequests.AsNoTracking();
        var isAdmin = actor.IsInAnyRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.FinanceAdmin);
        if (!isAdmin)
        {
            query = query.Where(x => x.RequestedByAccountId == actor.AccountId || x.CounterpartyAccountId == actor.AccountId);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmed = status.Trim();
            query = query.Where(x => x.RequestStatus == trimmed);
        }

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(x => x.UpdatedAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(ct);

        var loadMeta = await ResolveLoadSummaryMapAsync(items.Select(x => x.LoadId).Distinct().ToList(), ct);
        var awardIds = items.Select(x => x.AwardId).Distinct().ToList();
        var awardsMap = awardIds.Count == 0
            ? new Dictionary<Guid, LoadAward>()
            : await db.LoadAwards.AsNoTracking()
                .Where(a => awardIds.Contains(a.AwardId))
                .ToDictionaryAsync(a => a.AwardId, ct);

        var accountIds = items.SelectMany(x => new[] { x.RequestedByAccountId, x.CounterpartyAccountId }).Distinct().ToList();
        var accounts = await ResolveAccountsAsync(accountIds, ct);

        return Result<(IReadOnlyList<LoadReversalRequestDto>, PaginationMeta)>.Success(
            (items.Select(x =>
            {
                loadMeta.TryGetValue(x.LoadId, out var meta);
                awardsMap.TryGetValue(x.AwardId, out var award);
                accounts.TryGetValue(x.RequestedByAccountId, out var requester);
                accounts.TryGetValue(x.CounterpartyAccountId, out var counterparty);
                return MapReversal(
                    x,
                    meta.PublicLoadNumber,
                    meta.RouteLabel,
                    award,
                    requester?.DisplayName,
                    counterparty?.DisplayName,
                    actor.ActorUserId.HasValue && x.RequestedByActorUserId == actor.ActorUserId.Value);
            }).ToList(), new PaginationMeta(safePage, safeSize, total, (safePage * safeSize) < total)));
    }

    public async Task<Result<LoadDisputeDto>> OpenDisputeAsync(
        OpenDisputeRequest request,
        CancellationToken ct = default)
    {
        var award = await db.LoadAwards.AsNoTracking().FirstOrDefaultAsync(x => x.AwardId == request.AwardId, ct);
        if (award is null)
        {
            return Result<LoadDisputeDto>.Failure(new DomainError("Marketplace.Awards.NotFound", ErrorKind.NotFound));
        }

        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue)
        {
            return Result<LoadDisputeDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var actorUserId = actor.ActorUserId.Value;
        var raisedAccountId = actor.AccountId ?? actorUserId;

        string raisedByRole;
        Guid? againstAccountId = null;
        if (actor.IsInRole(HamoolaActorRoles.SuperAdmin))
        {
            raisedByRole = "SuperAdmin";
        }
        else if (actor.IsInRole(HamoolaActorRoles.Admin))
        {
            raisedByRole = "Admin";
        }
        else if (award.OwnerAccountId == actor.AccountId)
        {
            raisedByRole = "LoadOwner";
            againstAccountId = award.WinningProviderAccountId;
        }
        else if (award.WinningProviderAccountId == actor.AccountId)
        {
            raisedByRole = "WinningProvider";
            againstAccountId = award.OwnerAccountId;
        }
        else
        {
            return Result<LoadDisputeDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var hasActiveDispute = await db.LoadDisputes.AnyAsync(
            x => x.AwardId == award.AwardId
              && (x.DisputeStatus == "OpenPendingAdminReview" || x.DisputeStatus == "UnderInvestigation" || x.DisputeStatus == "RecommendedForSuperAdmin"),
            ct);
        if (hasActiveDispute)
        {
            return Result<LoadDisputeDto>.Failure(new DomainError("Marketplace.Disputes.ActiveDisputeExists", ErrorKind.Conflict));
        }

        var created = LoadDispute.Open(
            loadId: award.LoadId,
            awardId: award.AwardId,
            escrowOperationId: award.EscrowOperationId,
            disputeCategory: request.DisputeCategory,
            raisedByAccountId: raisedAccountId,
            raisedByActorUserId: actorUserId,
            raisedByRole: raisedByRole,
            againstAccountId: againstAccountId,
            claimSummary: request.ClaimSummary,
            evidenceSnapshotJson: request.EvidenceSnapshotJson,
            resolutionCurrency: award.LoadCurrency,
            nowUtc: timeProvider.GetUtcNow());

        if (!created.IsSuccess)
        {
            return Result<LoadDisputeDto>.Failure(created.Error!);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var dispute = created.Value!;
        var disputeSyncOutbox = MarketplaceOutboxMessage.CreatePending(
            MarketplaceOutboxDispatcher.LoadStatusSyncEventType,
            "LoadDispute",
            dispute.DisputeId,
            JsonSerializer.Serialize(new LoadStatusSyncOutboxPayload(
                award.LoadId,
                "Disputed",
                actorUserId,
                raisedByRole,
                "DISPUTE_OPENED",
                $"Dispute {dispute.DisputeCode} opened ({request.DisputeCategory}).")),
            nowUtc,
            idempotencyKey: $"dispute-open-sync:{dispute.DisputeId:N}");

        db.LoadDisputes.Add(dispute);
        db.OutboxMessages.Add(disputeSyncOutbox);
        await db.SaveChangesAsync(ct);

        await escrowGateway.SetDisputeLockAsync(new SetEscrowDisputeLockCommand(
            award.EscrowOperationId,
            IsLocked: true,
            DisputeId: dispute.DisputeId,
            ActorUserId: actorUserId,
            ReasonNotes: $"Dispute {dispute.DisputeCode}: {request.DisputeCategory}"), ct);

        await transportGateway.SetLoadAttachmentsLegalHoldAsync(
            award.LoadId,
            isLocked: true,
            disputeId: dispute.DisputeId,
            actorUserId: actorUserId,
            reason: $"Legal hold for dispute {dispute.DisputeCode}",
            ct: ct);

        var syncRes = await transportGateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
            LoadId: award.LoadId,
            TargetLoadStatus: "Disputed",
            ExpectedDraftVersion: null,
            ActorUserId: actorUserId,
            ActorRole: raisedByRole,
            ReasonCode: "DISPUTE_OPENED",
            ReasonNotes: $"Dispute {dispute.DisputeCode} opened ({request.DisputeCategory})."), ct);
        if (syncRes.IsSuccess)
        {
            disputeSyncOutbox.MarkPublished(timeProvider.GetUtcNow());
            await db.SaveChangesAsync(ct);
        }

        return Result<LoadDisputeDto>.Success(MapDispute(dispute));
    }

    public async Task<Result<LoadDisputeDto>> RecommendDisputeByAdminAsync(
        Guid disputeId,
        AdminRecommendDisputeRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue || !actor.IsInAnyRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin))
        {
            return Result<LoadDisputeDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var dispute = await db.LoadDisputes.FirstOrDefaultAsync(x => x.DisputeId == disputeId, ct);
        if (dispute is null)
        {
            return Result<LoadDisputeDto>.Failure(new DomainError("Marketplace.Disputes.NotFound", ErrorKind.NotFound));
        }

        var res = dispute.SubmitAdminRecommendation(
            request.ExpectedVersion,
            actor.ActorUserId.Value,
            request.InvestigationNotes,
            request.RecommendedOutcome,
            request.RecommendedOwnerAmount,
            request.RecommendedProviderAmount,
            timeProvider.GetUtcNow());

        if (!res.IsSuccess)
        {
            return Result<LoadDisputeDto>.Failure(res.Error!);
        }

        await db.SaveChangesAsync(ct);
        return Result<LoadDisputeDto>.Success(MapDispute(dispute));
    }

    public async Task<Result<LoadDisputeDto>> ResolveDisputeBySuperAdminAsync(
        Guid disputeId,
        SuperAdminResolveDisputeRequest request,
        CancellationToken ct = default)
    {
        // Exclusive SuperAdmin financial decision.
        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue || !actor.IsInRole(HamoolaActorRoles.SuperAdmin))
        {
            return Result<LoadDisputeDto>.Failure(new DomainError("Marketplace.Disputes.SuperAdminRequired", ErrorKind.Forbidden));
        }

        var superAdminUserId = actor.ActorUserId.Value;

        var dispute = await db.LoadDisputes.FirstOrDefaultAsync(x => x.DisputeId == disputeId, ct);
        if (dispute is null)
        {
            return Result<LoadDisputeDto>.Failure(new DomainError("Marketplace.Disputes.NotFound", ErrorKind.NotFound));
        }

        var award = await db.LoadAwards.FirstOrDefaultAsync(x => x.AwardId == dispute.AwardId, ct);
        if (award is null)
        {
            return Result<LoadDisputeDto>.Failure(new DomainError("Marketplace.Awards.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        Guid? dispositionId = null;

        if (!request.RejectDispute && request.FinalOutcome != "NoFinancialImpact")
        {
            var ownerRefund = request.FinalOwnerRefundAmount ?? (request.FinalOutcome == "FullRefundToOwner" ? award.TotalOwnerEscrowAmount : 0m);
            var providerPayout = request.FinalProviderReleaseAmount ?? (request.FinalOutcome == "FullReleaseToProvider" ? award.EstimatedNetPayoutAmount : 0m);
            var platformFee = Math.Max(0m, award.TotalOwnerEscrowAmount - ownerRefund - providerPayout);

            var dispRes = await escrowGateway.CreateEscrowDispositionAsync(new CreateEscrowDispositionCommand(
                EscrowOperationId: award.EscrowOperationId,
                LoadId: award.LoadId,
                LoadAwardId: award.AwardId,
                SourceDecisionType: "LoadDispute",
                SourceDecisionId: dispute.DisputeId,
                DispositionType: request.FinalOutcome,
                CurrencyCode: award.LoadCurrency,
                OwnerRefundAmount: ownerRefund,
                ProviderPayoutAmount: providerPayout,
                PlatformFeeRetainedAmount: platformFee,
                WinningProviderAccountId: award.WinningProviderAccountId,
                DecidedBySuperAdminUserId: superAdminUserId,
                DecisionNotes: request.ResolutionNotes), ct);

            if (!dispRes.IsSuccess)
            {
                return Result<LoadDisputeDto>.Failure(dispRes.Error!);
            }

            dispositionId = dispRes.Value!.DispositionOperationId;
        }

        var resolveRes = dispute.ResolveBySuperAdmin(
            request.ExpectedVersion,
            superAdminUserId,
            request.RejectDispute,
            request.FinalOutcome,
            request.FinalOwnerRefundAmount,
            request.FinalProviderReleaseAmount,
            request.ResolutionNotes,
            dispositionId,
            nowUtc);

        if (!resolveRes.IsSuccess)
        {
            return Result<LoadDisputeDto>.Failure(resolveRes.Error!);
        }

        await db.SaveChangesAsync(ct);

        if (request.RejectDispute || request.FinalOutcome == "NoFinancialImpact")
        {
            await escrowGateway.SetDisputeLockAsync(new SetEscrowDisputeLockCommand(
                award.EscrowOperationId,
                IsLocked: false,
                DisputeId: dispute.DisputeId,
                ActorUserId: superAdminUserId,
                ReasonNotes: $"Dispute {dispute.DisputeCode} resolved without financial disposition."), ct);
        }

        await transportGateway.SetLoadAttachmentsLegalHoldAsync(
            award.LoadId,
            isLocked: false,
            disputeId: dispute.DisputeId,
            actorUserId: superAdminUserId,
            reason: null,
            ct: ct);

        return Result<LoadDisputeDto>.Success(MapDispute(dispute));
    }

    public async Task<Result<(IReadOnlyList<LoadDisputeDto> Items, PaginationMeta Meta)>> ListDisputesAsync(
        string? status,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 100);

        var query = db.LoadDisputes.AsNoTracking();
        var isAdmin = actor.IsInAnyRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.FinanceAdmin);
        if (!isAdmin)
        {
            query = query.Where(x => x.RaisedByAccountId == actor.AccountId || x.AgainstAccountId == actor.AccountId);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmed = status.Trim();
            query = query.Where(x => x.DisputeStatus == trimmed);
        }

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(x => x.UpdatedAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(ct);

        var loadMeta = await ResolveLoadSummaryMapAsync(items.Select(x => x.LoadId).Distinct().ToList(), ct);
        var awardIds = items.Select(x => x.AwardId).Distinct().ToList();
        var awardsMap = awardIds.Count == 0
            ? new Dictionary<Guid, LoadAward>()
            : await db.LoadAwards.AsNoTracking()
                .Where(a => awardIds.Contains(a.AwardId))
                .ToDictionaryAsync(a => a.AwardId, ct);

        var accountIds = items
            .Select(x => x.RaisedByAccountId)
            .Concat(items.Where(x => x.AgainstAccountId.HasValue).Select(x => x.AgainstAccountId!.Value))
            .Distinct()
            .ToList();
        var accounts = await ResolveAccountsAsync(accountIds, ct);

        return Result<(IReadOnlyList<LoadDisputeDto>, PaginationMeta)>.Success(
            (items.Select(x =>
            {
                loadMeta.TryGetValue(x.LoadId, out var meta);
                awardsMap.TryGetValue(x.AwardId, out var award);
                accounts.TryGetValue(x.RaisedByAccountId, out var raiser);
                string? againstName = x.AgainstAccountId.HasValue && accounts.TryGetValue(x.AgainstAccountId.Value, out var against)
                    ? against.DisplayName
                    : null;
                return MapDispute(
                    x,
                    meta.PublicLoadNumber,
                    meta.RouteLabel,
                    award,
                    raiser?.DisplayName,
                    againstName,
                    actor.ActorUserId.HasValue && x.RaisedByActorUserId == actor.ActorUserId.Value);
            }).ToList(), new PaginationMeta(safePage, safeSize, total, (safePage * safeSize) < total)));
    }

    private async Task<Dictionary<Guid, (string? PublicLoadNumber, string? RouteLabel)>> ResolveLoadSummaryMapAsync(
        IReadOnlyCollection<Guid> loadIds,
        CancellationToken ct)
    {
        if (loadIds.Count == 0) return [];

        var snapshots = await db.LoadPublishingSnapshots
            .AsNoTracking()
            .Where(s => loadIds.Contains(s.LoadId))
            .OrderByDescending(s => s.CreatedAtUtc)
            .Select(s => new { s.LoadId, s.PublicLoadNumber, s.SnapshotPayload })
            .ToListAsync(ct);

        var map = new Dictionary<Guid, (string? PublicLoadNumber, string? RouteLabel)>();
        foreach (var snap in snapshots)
        {
            if (map.ContainsKey(snap.LoadId)) continue;
            map[snap.LoadId] = (snap.PublicLoadNumber, ExtractRouteLabel(snap.SnapshotPayload));
        }

        return map;
    }

    private static string? ExtractRouteLabel(string? snapshotPayload)
    {
        if (string.IsNullOrWhiteSpace(snapshotPayload)) return null;
        try
        {
            using var doc = System.Text.Json.JsonDocument.Parse(snapshotPayload);
            var root = doc.RootElement;
            string? origin = TryReadLocationName(root, "origin") ?? TryReadString(root, "originCityNameAr") ?? TryReadString(root, "originRegionNameAr");
            string? destination = TryReadLocationName(root, "destination") ?? TryReadString(root, "destinationCityNameAr") ?? TryReadString(root, "destinationRegionNameAr");
            if (!string.IsNullOrWhiteSpace(origin) && !string.IsNullOrWhiteSpace(destination))
            {
                return $"{origin} ← {destination}";
            }

            return origin ?? destination;
        }
        catch
        {
            return null;
        }
    }

    private static string? TryReadLocationName(System.Text.Json.JsonElement root, string propName)
    {
        if (!root.TryGetProperty(propName, out var loc) || loc.ValueKind != System.Text.Json.JsonValueKind.Object)
        {
            return null;
        }

        return TryReadString(loc, "cityNameAr")
            ?? TryReadString(loc, "regionNameAr")
            ?? TryReadString(loc, "cityNameEn")
            ?? TryReadString(loc, "regionNameEn");
    }

    private static string? TryReadString(System.Text.Json.JsonElement element, string propName)
        => element.TryGetProperty(propName, out var prop) && prop.ValueKind == System.Text.Json.JsonValueKind.String
            ? prop.GetString()
            : null;

    private async Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> ResolveAccountsAsync(
        IReadOnlyCollection<Guid> accountIds,
        CancellationToken ct)
    {
        if (accountDisplay is null || accountIds.Count == 0)
        {
            return new Dictionary<Guid, AccountDisplaySummary>();
        }

        return await accountDisplay.GetAccountSummariesAsync(accountIds, ct);
    }

    private async Task<LoadReversalRequestDto> EnrichSingleReversalAsync(
        LoadReversalRequest x,
        LoadAward? award,
        CancellationToken ct)
    {
        var loadMeta = await ResolveLoadSummaryMapAsync([x.LoadId], ct);
        loadMeta.TryGetValue(x.LoadId, out var meta);
        var accounts = await ResolveAccountsAsync([x.RequestedByAccountId, x.CounterpartyAccountId], ct);
        accounts.TryGetValue(x.RequestedByAccountId, out var requester);
        accounts.TryGetValue(x.CounterpartyAccountId, out var counterparty);
        return MapReversal(
            x,
            meta.PublicLoadNumber,
            meta.RouteLabel,
            award,
            requester?.DisplayName,
            counterparty?.DisplayName,
            actor.ActorUserId.HasValue && x.RequestedByActorUserId == actor.ActorUserId.Value);
    }

    internal static LoadReversalRequestDto MapReversal(
        LoadReversalRequest x,
        string? publicLoadNumber = null,
        string? routeLabel = null,
        LoadAward? award = null,
        string? requestedByDisplayName = null,
        string? counterpartyDisplayName = null,
        bool isSelfOwnedRequest = false) => new(
        x.ReversalRequestId,
        x.AwardId,
        x.LoadId,
        x.RequestedByAccountId,
        x.RequestedByRole,
        x.CounterpartyAccountId,
        x.ReasonCode,
        x.ReasonDetails,
        x.RequestStatus,
        x.ResponseDeadlineUtc,
        x.CounterpartyRespondedAtUtc,
        x.CounterpartyResponseNotes,
        x.TriagedByAdminUserId,
        x.AdminTriageNotes,
        x.ReviewedBySuperAdminUserId,
        x.AdminDecisionNotes,
        x.FinancialDecisionType,
        x.CompensationAmount,
        x.CancellationFeeAmount,
        x.DecisionCurrency,
        x.PostReversalLoadOutcome,
        x.EscrowDispositionOperationId,
        x.RequestVersion,
        x.CreatedAtUtc,
        x.UpdatedAtUtc,
        publicLoadNumber,
        routeLabel,
        award?.AgreedFreightAmount ?? 0m,
        award?.TotalOwnerEscrowAmount ?? 0m,
        x.DecisionCurrency ?? award?.LoadCurrency,
        requestedByDisplayName,
        counterpartyDisplayName,
        x.IsWithinFreeReversalWindow,
        x.SuggestedCompensationRateSnapshot,
        isSelfOwnedRequest);

    internal static LoadDisputeDto MapDispute(
        LoadDispute x,
        string? publicLoadNumber = null,
        string? routeLabel = null,
        LoadAward? award = null,
        string? raisedByDisplayName = null,
        string? againstDisplayName = null,
        bool isSelfOwnedDispute = false) => new(
        x.DisputeId,
        x.DisputeCode,
        x.LoadId,
        x.AwardId,
        x.EscrowOperationId,
        x.DisputeCategory,
        x.DisputeStatus,
        x.RaisedByAccountId,
        x.RaisedByRole,
        x.ClaimSummary,
        x.InvestigatedByAdminUserId,
        x.AdminInvestigationNotes,
        x.RecommendedOutcome,
        x.RecommendedOwnerAmount,
        x.RecommendedProviderAmount,
        x.ResolvedBySuperAdminUserId,
        x.FinalOutcome,
        x.FinalOwnerRefundAmount,
        x.FinalProviderReleaseAmount,
        x.ResolutionCurrency,
        x.ResolutionNotes,
        x.EscrowDispositionOperationId,
        x.ConcurrencyVersion,
        x.CreatedAtUtc,
        x.UpdatedAtUtc,
        publicLoadNumber,
        routeLabel,
        award?.TotalOwnerEscrowAmount ?? 0m,
        raisedByDisplayName,
        againstDisplayName,
        isSelfOwnedDispute);
}
