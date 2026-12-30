using System.Security.Cryptography;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Execution.Application.Abstractions;
using Hamoola.Modules.Execution.Application.Features.Execution;
using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Domain.Claims;
using Hamoola.Modules.Execution.Domain.Delivery;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Execution.Application.Features.Claims;

/// <summary>
/// Manages independent PH09 <c>PostClosureClaim</c> workflows (DEC-PROD-013 &amp; DEC-PROD-014).
/// Never reopens ePOD/OTP or reverses settled freight payouts; enforces automatic attachment LegalHold.
/// </summary>
internal sealed class PostClosureClaimsService(
    IExecutionDbContext db,
    ICurrentActorContext actor,
    IMarketplaceExecutionGateway marketplaceGateway,
    ITransportLoadOperationsGateway transportGateway,
    IGovernancePolicyReader governancePolicyReader,
    IAccountDisplayReader accountDisplayReader,
    IFileStorageService fileStorage,
    TimeProvider timeProvider,
    INotificationPublisher? notifications = null)
{
    public async Task<Result<PostClosureClaimDto>> FileClaimAsync(
        Guid loadId,
        FilePostClosureClaimRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var assignment = await db.LoadAssignments
            .OrderByDescending(a => a.CreatedAtUtc)
            .FirstOrDefaultAsync(a => a.LoadId == loadId, ct);
        if (assignment is null)
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
        }

        var callerAccount = actor.AccountId.Value;
        string filedRole;
        Guid againstAccount;
        if (callerAccount == assignment.OwnerAccountId)
        {
            filedRole = "LoadOwner";
            againstAccount = assignment.ProviderAccountId;
        }
        else if (callerAccount == assignment.ProviderAccountId)
        {
            filedRole = "WinningProvider";
            againstAccount = assignment.OwnerAccountId;
        }
        else
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
        }

        if (assignment.ExecutionStatus != "Completed" || !assignment.CompletedAtUtc.HasValue)
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Execution.Claims.NotCompleted", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var settings = (await governancePolicyReader.GetPublishingContextAsync(ct)).SystemSettings;
        var deadline = assignment.CompletedAtUtc.Value.AddHours(Math.Max(1, settings.DisputeClaimWindowHours));
        if (nowUtc > deadline)
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Execution.Claims.WindowExpired", ErrorKind.Conflict));
        }

        var awardCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, ct);
        var currency = awardCtx?.CurrencyCode ?? "YER";

        var claimRes = PostClosureClaim.File(
            assignment.AssignmentId,
            assignment.LoadId,
            assignment.AwardId,
            assignment.PublicLoadNumber,
            callerAccount,
            actor.ActorUserId.Value,
            filedRole,
            againstAccount,
            request.ClaimCategory,
            request.ClaimSummary,
            request.ClaimedAmount,
            currency,
            nowUtc);

        if (!claimRes.IsSuccess)
        {
            return Result<PostClosureClaimDto>.Failure(claimRes.Error!);
        }

        var claim = claimRes.Value!;
        db.PostClosureClaims.Add(claim);

        // Apply LegalHold to ePOD evidence files inside Execution AND load attachments in TransportRequests (DEC-PROD-014).
        var proof = await db.DeliveryProofs.FirstOrDefaultAsync(p => p.AssignmentId == assignment.AssignmentId, ct);
        proof?.ApplyLegalHoldToEvidenceFiles(nowUtc);

        db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
            assignment.AssignmentId,
            assignment.LoadId,
            "PostClosureClaimFiled",
            assignment.ExecutionStatus,
            assignment.ExecutionStatus,
            actor.ActorUserId,
            actor.AccountId,
            filedRole,
            nowUtc,
            eventCode: claim.ClaimCategory,
            eventNotes: $"{claim.ClaimCode}: {claim.ClaimSummary}"));

        await db.SaveChangesAsync(ct);

        await transportGateway.SetLoadAttachmentsLegalHoldAsync(
            assignment.LoadId,
            isLocked: true,
            disputeId: claim.ClaimId,
            actorUserId: actor.ActorUserId.Value,
            reason: $"Post-closure claim {claim.ClaimCode} ({claim.ClaimCategory})",
            ct);

        if (notifications is not null)
        {
            var cpPortal = againstAccount == assignment.OwnerAccountId
                ? NotificationPortalScopes.ShipperWeb
                : NotificationPortalScopes.PartnerWeb;
            var cpRoute = cpPortal == NotificationPortalScopes.ShipperWeb
                ? $"/loads/active/{assignment.LoadId}"
                : $"/execution/{assignment.LoadId}";

            await notifications.PublishBatchAsync(
            [
                new NotificationPublishRequest(
                    PortalScope: cpPortal,
                    RecipientAccountId: againstAccount,
                    RecipientStaffId: null,
                    TargetStaffRole: null,
                    Category: NotificationCategories.Disputes,
                    Severity: NotificationSeverities.Critical,
                    EventCode: "Execution.PostClosureClaimFiled",
                    TitleAr: $"مطالبة ما بعد الإغلاق ({claim.ClaimCode})",
                    TitleEn: $"Post-Closure Claim Filed ({claim.ClaimCode})",
                    BodyAr: "تم تسجيل مطالبة ما بعد الإغلاق وتطبيق الحفظ القانوني على مستندات الرحلة لحين المراجعة الإدارية.",
                    BodyEn: "A post-closure claim was filed and a legal hold was applied to trip attachments pending admin review.",
                    ActionRoute: cpRoute,
                    EntityType: "PostClosureClaim",
                    EntityId: claim.ClaimId,
                    DedupeKey: $"claim-filed:{claim.ClaimId:N}:counterparty"),
                new NotificationPublishRequest(
                    PortalScope: NotificationPortalScopes.AdminWeb,
                    RecipientAccountId: null,
                    RecipientStaffId: null,
                    TargetStaffRole: NotificationStaffRoles.SuperAdmin,
                    Category: NotificationCategories.Disputes,
                    Severity: NotificationSeverities.Critical,
                    EventCode: "Execution.PostClosureClaimFiled",
                    TitleAr: $"مطالبة جديدة بعد الإغلاق ({claim.ClaimCode})",
                    TitleEn: $"New Post-Closure Claim ({claim.ClaimCode})",
                    BodyAr: "تم فتح مطالبة ما بعد الإغلاق وتفعيل الحفظ القانوني للمرفقات. افتح برج متابعة التنفيذ للتحقيق.",
                    BodyEn: "A post-closure claim was filed with LegalHold enabled. Open Execution Control Tower to investigate.",
                    ActionRoute: "/operations/execution",
                    EntityType: "PostClosureClaim",
                    EntityId: claim.ClaimId,
                    DedupeKey: $"claim-filed:{claim.ClaimId:N}:admin"),
            ], ct);
        }

        return Result<PostClosureClaimDto>.Success(await MapClaimAsync(claim, ct));
    }

    public async Task<Result<DeliveryEvidenceFileDto>> UploadClaimEvidenceAsync(
        Guid claimId,
        string originalFileName,
        string declaredMimeType,
        ReadOnlyMemory<byte> content,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<DeliveryEvidenceFileDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var claim = await db.PostClosureClaims.FirstOrDefaultAsync(c => c.ClaimId == claimId, ct);
        if (claim is null)
        {
            return Result<DeliveryEvidenceFileDto>.Failure(
                new DomainError("Execution.Claims.NotFound", ErrorKind.NotFound));
        }

        if (!IsAdminRole()
            && claim.FiledByAccountId != actor.AccountId.Value
            && claim.AgainstAccountId != actor.AccountId.Value)
        {
            return Result<DeliveryEvidenceFileDto>.Failure(
                new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
        }

        if (content.Length == 0
            || content.Length > fileStorage.MaxFileSizeBytes
            || !fileStorage.IsAllowedDocumentPayload(content.Span, declaredMimeType, out var normalizedMime, out _))
        {
            return Result<DeliveryEvidenceFileDto>.Failure(
                new DomainError("Execution.Delivery.InvalidFile", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var fileId = Guid.CreateVersion7();
        var hash = Convert.ToHexString(SHA256.HashData(content.Span));

        var stored = await fileStorage.SaveVerificationDocumentAsync(
            actor.ActorUserId.Value,
            claim.ClaimId,
            $"claim_{fileId:N}",
            normalizedMime,
            content,
            ct);

        var fileRef = new DeliveryEvidenceFileRef(
            fileId,
            string.IsNullOrWhiteSpace(originalFileName) ? $"claim-{fileId:N}" : Path.GetFileName(originalFileName.Trim()),
            stored.MimeType,
            stored.SizeBytes,
            stored.StorageKey,
            hash,
            nowUtc,
            actor.ActorUserId.Value,
            LegalHoldActive: true);

        claim.AddEvidenceFile(fileRef, nowUtc);
        await db.SaveChangesAsync(ct);

        return Result<DeliveryEvidenceFileDto>.Success(new DeliveryEvidenceFileDto(
            fileRef.FileId,
            fileRef.FileName,
            fileRef.MimeType,
            fileRef.FileSizeBytes,
            fileRef.UploadedAtUtc,
            fileRef.LegalHoldActive));
    }

    public async Task<Result<(IReadOnlyList<PostClosureClaimDto> Items, PaginationMeta Meta)>> ListAdminClaimsAsync(
        string? status,
        string? search,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        if (!IsAdminRole())
        {
            return Result<(IReadOnlyList<PostClosureClaimDto>, PaginationMeta)>.Failure(
                new DomainError("Execution.Access.AdminRequired", ErrorKind.Forbidden));
        }

        var query = db.PostClosureClaims.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "All", StringComparison.OrdinalIgnoreCase))
        {
            var s = status.Trim();
            query = query.Where(c => c.ClaimStatus == s);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var q = search.Trim();
            query = query.Where(c =>
                c.ClaimCode.Contains(q)
                || c.PublicLoadNumber.Contains(q)
                || c.ClaimSummary.Contains(q));
        }

        var (p, ps) = PaginationMeta.Normalize(page, pageSize);
        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderByDescending(c => c.CreatedAtUtc)
            .Skip((p - 1) * ps)
            .Take(ps)
            .ToListAsync(ct);

        var items = await MapClaimsBatchAsync(rows, ct);
        return Result<(IReadOnlyList<PostClosureClaimDto>, PaginationMeta)>.Success(
            (items, new PaginationMeta(p, ps, total, p * ps < total)));
    }

    public async Task<Result<PostClosureClaimDto>> GetAdminClaimByIdAsync(Guid claimId, CancellationToken ct = default)
    {
        if (!IsAdminRole())
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Execution.Access.AdminRequired", ErrorKind.Forbidden));
        }

        var claim = await db.PostClosureClaims.AsNoTracking().FirstOrDefaultAsync(c => c.ClaimId == claimId, ct);
        if (claim is null)
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Execution.Claims.NotFound", ErrorKind.NotFound));
        }

        return Result<PostClosureClaimDto>.Success(await MapClaimAsync(claim, ct));
    }

    public async Task<Result<PostClosureClaimDto>> InvestigateClaimAsync(
        Guid claimId,
        InvestigatePostClosureClaimRequest request,
        CancellationToken ct = default)
    {
        if (!IsAdminRole() || !actor.ActorUserId.HasValue)
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Execution.Access.AdminRequired", ErrorKind.Forbidden));
        }

        var claim = await db.PostClosureClaims.FirstOrDefaultAsync(c => c.ClaimId == claimId, ct);
        if (claim is null)
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Execution.Claims.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var invRes = claim.RecordInvestigation(
            actor.ActorUserId.Value,
            request.InvestigationNotes,
            request.PreliminaryLiableParty,
            nowUtc);
        if (!invRes.IsSuccess)
        {
            return Result<PostClosureClaimDto>.Failure(invRes.Error!);
        }

        db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
            claim.AssignmentId,
            claim.LoadId,
            "PostClosureClaimUpdated",
            null,
            claim.ClaimStatus,
            actor.ActorUserId,
            actor.AccountId,
            actor.IsInRole(HamoolaActorRoles.SuperAdmin) ? "SuperAdmin" : "Admin",
            nowUtc,
            eventCode: claim.ClaimCode,
            eventNotes: request.InvestigationNotes));

        await db.SaveChangesAsync(ct);
        return Result<PostClosureClaimDto>.Success(await MapClaimAsync(claim, ct));
    }

    public async Task<Result<PostClosureClaimDto>> DecideClaimAsync(
        Guid claimId,
        DecidePostClosureClaimRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.IsInRole(HamoolaActorRoles.SuperAdmin) || !actor.ActorUserId.HasValue)
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Execution.Access.SuperAdminRequired", ErrorKind.Forbidden));
        }

        var claim = await db.PostClosureClaims.FirstOrDefaultAsync(c => c.ClaimId == claimId, ct);
        if (claim is null)
        {
            return Result<PostClosureClaimDto>.Failure(
                new DomainError("Execution.Claims.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var decRes = claim.FinalizeDecision(
            actor.ActorUserId.Value,
            request.OutcomeStatus,
            request.LiableParty,
            request.ApprovedCompensationAmount,
            request.SettlementChannel,
            request.SecurityDepositCaseId,
            request.DecisionNotes,
            nowUtc);

        if (!decRes.IsSuccess)
        {
            return Result<PostClosureClaimDto>.Failure(decRes.Error!);
        }

        // Propagate confirmed fault attribution to LoadAssignment for DEC-PROD-012 reliability accuracy.
        var assignment = await db.LoadAssignments.FirstOrDefaultAsync(a => a.AssignmentId == claim.AssignmentId, ct);
        if (assignment is not null && request.LiableParty is "Provider" or "Owner" or "Shared" or "ForceMajeure")
        {
            assignment.SetFaultAttribution(request.LiableParty, nowUtc);
        }

        db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
            claim.AssignmentId,
            claim.LoadId,
            "PostClosureClaimUpdated",
            null,
            claim.ClaimStatus,
            actor.ActorUserId,
            actor.AccountId,
            "SuperAdmin",
            nowUtc,
            eventCode: claim.ClaimCode,
            eventNotes: $"{claim.ClaimStatus} ({claim.LiableParty}): {request.DecisionNotes}"));

        await db.SaveChangesAsync(ct);

        if (notifications is not null)
        {
            var ownerAndProvider = await db.LoadAssignments.AsNoTracking()
                .Where(a => a.AssignmentId == claim.AssignmentId)
                .Select(a => new { a.OwnerAccountId, a.ProviderAccountId })
                .FirstOrDefaultAsync(ct);

            if (ownerAndProvider is not null)
            {
                await notifications.PublishBatchAsync(
                [
                    new NotificationPublishRequest(
                        PortalScope: NotificationPortalScopes.ShipperWeb,
                        RecipientAccountId: ownerAndProvider.OwnerAccountId,
                        RecipientStaffId: null,
                        TargetStaffRole: null,
                        Category: NotificationCategories.Disputes,
                        Severity: NotificationSeverities.Info,
                        EventCode: "Execution.PostClosureClaimDecided",
                        TitleAr: $"قرار المطالبة ({claim.ClaimCode})",
                        TitleEn: $"Claim Decision Issued ({claim.ClaimCode})",
                        BodyAr: "أصدرت الإدارة العليا القرار النهائي بشأن مطالبة ما بعد الإغلاق على حمولتك.",
                        BodyEn: "SuperAdmin issued a final decision on the post-closure claim for your shipment.",
                        ActionRoute: $"/loads/active/{claim.LoadId}",
                        EntityType: "PostClosureClaim",
                        EntityId: claim.ClaimId,
                        DedupeKey: $"claim-decided:{claim.ClaimId:N}:owner"),
                    new NotificationPublishRequest(
                        PortalScope: NotificationPortalScopes.PartnerWeb,
                        RecipientAccountId: ownerAndProvider.ProviderAccountId,
                        RecipientStaffId: null,
                        TargetStaffRole: null,
                        Category: NotificationCategories.Disputes,
                        Severity: NotificationSeverities.Info,
                        EventCode: "Execution.PostClosureClaimDecided",
                        TitleAr: $"قرار المطالبة ({claim.ClaimCode})",
                        TitleEn: $"Claim Decision Issued ({claim.ClaimCode})",
                        BodyAr: "أصدرت الإدارة العليا القرار النهائي بشأن مطالبة ما بعد الإغلاق على الرحلة.",
                        BodyEn: "SuperAdmin issued a final decision on the post-closure claim for this trip.",
                        ActionRoute: $"/execution/{claim.LoadId}",
                        EntityType: "PostClosureClaim",
                        EntityId: claim.ClaimId,
                        DedupeKey: $"claim-decided:{claim.ClaimId:N}:provider"),
                ], ct);
            }
        }

        return Result<PostClosureClaimDto>.Success(await MapClaimAsync(claim, ct));
    }

    private async Task<PostClosureClaimDto> MapClaimAsync(PostClosureClaim claim, CancellationToken ct)
    {
        var list = await MapClaimsBatchAsync([claim], ct);
        return list[0];
    }

    private async Task<IReadOnlyList<PostClosureClaimDto>> MapClaimsBatchAsync(
        IReadOnlyList<PostClosureClaim> rows,
        CancellationToken ct)
    {
        if (rows.Count == 0) return [];

        var accountIds = rows.SelectMany(r => new[] { r.FiledByAccountId, r.AgainstAccountId }).Distinct().ToArray();
        var names = await accountDisplayReader.GetAccountSummariesAsync(accountIds, ct);

        return rows.Select(c => new PostClosureClaimDto(
            c.ClaimId,
            c.ClaimCode,
            c.AssignmentId,
            c.LoadId,
            c.AwardId,
            c.PublicLoadNumber,
            c.FiledByAccountId,
            c.FiledByRole,
            c.AgainstAccountId,
            names.TryGetValue(c.FiledByAccountId, out var f) ? f.DisplayName : null,
            names.TryGetValue(c.AgainstAccountId, out var a) ? a.DisplayName : null,
            c.ClaimCategory,
            c.ClaimSummary,
            c.ClaimedAmount,
            c.CurrencyCode,
            c.ParseEvidenceFiles().Select(ef => new DeliveryEvidenceFileDto(
                ef.FileId, ef.FileName, ef.MimeType, ef.FileSizeBytes, ef.UploadedAtUtc, ef.LegalHoldActive)).ToList(),
            c.ClaimStatus,
            c.LegalHoldApplied,
            c.InvestigationNotes,
            c.InvestigatedAtUtc,
            c.LiableParty,
            c.ApprovedCompensationAmount,
            c.SettlementChannel,
            c.SecurityDepositCaseId,
            c.DecisionNotes,
            c.DecidedAtUtc,
            c.ConcurrencyVersion,
            c.CreatedAtUtc,
            c.UpdatedAtUtc)).ToList();
    }

    private bool IsAdminRole() =>
        actor.IsAuthenticated && actor.IsInRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.FinanceAdmin);
}
