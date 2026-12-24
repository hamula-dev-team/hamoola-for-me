using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.Transfers;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.Transfers;

/// <summary>
/// Manages customer bank/e-wallet accounts, wallet top-ups, and payouts backed by
/// balanced double-entry ledger commits with exact <c>AdminWeb</c> queue parity.
/// </summary>
internal sealed class TopUpsPayoutsService(
    IFinanceDbContext db,
    ICurrentActorContext actor,
    IAccountDisplayReader accountDisplayReader,
    DoubleEntryLedgerService ledgerService,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<UserFinancialAccountDto>>> ListMyFinancialAccountsAsync(CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<IReadOnlyList<UserFinancialAccountDto>>.Failure(guard.Error!);

        var accounts = await db.UserFinancialAccounts
            .AsNoTracking()
            .Where(a => a.OwnerAccountId == guard.Value.AccountId && a.IsActive)
            .OrderByDescending(a => a.CreatedAtUtc)
            .ToListAsync(ct);

        var providerIds = accounts.Select(a => a.FinancialProviderId).Distinct().ToList();
        var providers = await db.FinancialProviders
            .AsNoTracking()
            .Where(p => providerIds.Contains(p.ProviderId))
            .ToDictionaryAsync(p => p.ProviderId, ct);

        var dtos = accounts.Select(a =>
        {
            providers.TryGetValue(a.FinancialProviderId, out var p);
            return MapUserAccount(a, p);
        }).ToList();

        return Result<IReadOnlyList<UserFinancialAccountDto>>.Success(dtos);
    }

    public async Task<Result<UserFinancialAccountDto>> CreateMyFinancialAccountAsync(
        CreateUserFinancialAccountRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<UserFinancialAccountDto>.Failure(guard.Error!);

        var provider = await db.FinancialProviders
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProviderId == request.FinancialProviderId && p.IsActive, ct);
        if (provider is null)
        {
            return Result<UserFinancialAccountDto>.Failure(new DomainError("Finance.Providers.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var created = UserFinancialAccount.Create(
            guard.Value.AccountId,
            provider.ProviderId,
            request.CurrencyCode,
            request.IdentifierType,
            request.AccountAliasName,
            request.AccountHolderName,
            request.AccountNumberOrIdentifier,
            request.SupportsTopup,
            request.SupportsPayout,
            request.IsDefaultForTopup,
            nowUtc);

        if (!created.IsSuccess) return Result<UserFinancialAccountDto>.Failure(created.Error!);

        if (created.Value!.IsDefaultForTopup)
        {
            var prevDefaults = await db.UserFinancialAccounts
                .Where(a => a.OwnerAccountId == guard.Value.AccountId
                    && a.CurrencyCode == created.Value.CurrencyCode
                    && a.IsActive
                    && a.IsDefaultForTopup)
                .ToListAsync(ct);
            foreach (var prev in prevDefaults)
            {
                prev.SetDefaultForTopup(false, nowUtc);
            }
        }

        db.UserFinancialAccounts.Add(created.Value!);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            return Result<UserFinancialAccountDto>.Failure(
                new DomainError("Finance.Accounts.DuplicateIdentifier", ErrorKind.Conflict));
        }

        return Result<UserFinancialAccountDto>.Success(MapUserAccount(created.Value!, provider));
    }

    public async Task<Result<UserFinancialAccountDto>> UpdateMyFinancialAccountAsync(
        Guid accountId,
        UpdateUserFinancialAccountRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<UserFinancialAccountDto>.Failure(guard.Error!);

        var account = await db.UserFinancialAccounts
            .FirstOrDefaultAsync(a =>
                a.UserFinancialAccountId == accountId
                && a.OwnerAccountId == guard.Value.AccountId
                && a.IsActive, ct);
        if (account is null)
        {
            return Result<UserFinancialAccountDto>.Failure(new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        var res = account.UpdateProfile(
            request.AccountAliasName,
            request.SupportsTopup,
            request.SupportsPayout,
            timeProvider.GetUtcNow());
        if (!res.IsSuccess) return Result<UserFinancialAccountDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        var provider = await db.FinancialProviders
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProviderId == account.FinancialProviderId, ct);
        return Result<UserFinancialAccountDto>.Success(MapUserAccount(account, provider));
    }

    public async Task<Result<UserFinancialAccountDto>> SetMyDefaultFinancialAccountAsync(
        Guid accountId,
        SetDefaultUserFinancialAccountRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<UserFinancialAccountDto>.Failure(guard.Error!);

        var account = await db.UserFinancialAccounts
            .FirstOrDefaultAsync(a =>
                a.UserFinancialAccountId == accountId
                && a.OwnerAccountId == guard.Value.AccountId
                && a.IsActive, ct);
        if (account is null)
        {
            return Result<UserFinancialAccountDto>.Failure(new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();

        if (request.IsDefaultForTopup.HasValue)
        {
            if (request.IsDefaultForTopup.Value)
            {
                var others = await db.UserFinancialAccounts
                    .Where(a => a.OwnerAccountId == guard.Value.AccountId
                        && a.CurrencyCode == account.CurrencyCode
                        && a.IsActive
                        && a.IsDefaultForTopup
                        && a.UserFinancialAccountId != account.UserFinancialAccountId)
                    .ToListAsync(ct);
                foreach (var other in others) other.SetDefaultForTopup(false, nowUtc);
            }

            var topupRes = account.SetDefaultForTopup(request.IsDefaultForTopup.Value, nowUtc);
            if (!topupRes.IsSuccess) return Result<UserFinancialAccountDto>.Failure(topupRes.Error!);
        }

        if (request.IsDefaultForPayout.HasValue)
        {
            if (request.IsDefaultForPayout.Value)
            {
                var others = await db.UserFinancialAccounts
                    .Where(a => a.OwnerAccountId == guard.Value.AccountId
                        && a.CurrencyCode == account.CurrencyCode
                        && a.IsActive
                        && a.IsDefaultForPayout
                        && a.UserFinancialAccountId != account.UserFinancialAccountId)
                    .ToListAsync(ct);
                foreach (var other in others) other.SetDefaultForPayout(false, nowUtc);
            }

            var payoutRes = account.SetDefaultForPayout(request.IsDefaultForPayout.Value, nowUtc);
            if (!payoutRes.IsSuccess) return Result<UserFinancialAccountDto>.Failure(payoutRes.Error!);
        }

        await db.SaveChangesAsync(ct);
        var provider = await db.FinancialProviders
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProviderId == account.FinancialProviderId, ct);
        return Result<UserFinancialAccountDto>.Success(MapUserAccount(account, provider));
    }

    public async Task<Result<bool>> DeactivateMyFinancialAccountAsync(
        Guid accountId,
        CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<bool>.Failure(guard.Error!);

        var account = await db.UserFinancialAccounts
            .FirstOrDefaultAsync(a =>
                a.UserFinancialAccountId == accountId
                && a.OwnerAccountId == guard.Value.AccountId
                && a.IsActive, ct);
        if (account is null)
        {
            return Result<bool>.Failure(new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        var hasPendingPayout = await db.PayoutRequests
            .AsNoTracking()
            .AnyAsync(p => p.UserFinancialAccountId == account.UserFinancialAccountId
                && (p.PayoutStatus == "PendingFinanceReview" || p.PayoutStatus == "ApprovedProcessing"), ct);
        var hasPendingTopUp = await db.WalletTopUpRequests
            .AsNoTracking()
            .AnyAsync(t => t.UserFinancialAccountId == account.UserFinancialAccountId
                && t.TopupStatus == "PendingFinanceReview", ct);

        if (hasPendingPayout || hasPendingTopUp)
        {
            return Result<bool>.Failure(new DomainError("Finance.Accounts.InUseByPendingTransfer", ErrorKind.Conflict));
        }

        account.Deactivate(timeProvider.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return Result<bool>.Success(true);
    }

    public async Task<Result<IReadOnlyList<AdminUserFinancialAccountDto>>> ListUserFinancialAccountsForAdminAsync(
        string? verificationStatus,
        string? currencyCode,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<AdminUserFinancialAccountDto>>.Failure(guard.Error!);

        var query = db.UserFinancialAccounts
            .AsNoTracking()
            .Where(a => a.IsActive);

        if (!string.IsNullOrWhiteSpace(verificationStatus))
        {
            var status = verificationStatus.Trim();
            query = query.Where(a => a.VerificationStatus == status);
        }

        if (!string.IsNullOrWhiteSpace(currencyCode))
        {
            var cur = currencyCode.Trim().ToUpperInvariant();
            query = query.Where(a => a.CurrencyCode == cur);
        }

        var accounts = await query
            .OrderByDescending(a => a.VerificationStatus == "PendingVerification")
            .ThenByDescending(a => a.CreatedAtUtc)
            .Take(200)
            .ToListAsync(ct);

        var dtos = await MapAdminUserAccountsAsync(accounts, guard.Value, ct);
        return Result<IReadOnlyList<AdminUserFinancialAccountDto>>.Success(dtos);
    }

    public async Task<Result<AdminUserFinancialAccountDto>> VerifyUserFinancialAccountAsync(
        Guid accountId,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<AdminUserFinancialAccountDto>.Failure(guard.Error!);

        var account = await db.UserFinancialAccounts
            .FirstOrDefaultAsync(a => a.UserFinancialAccountId == accountId && a.IsActive, ct);
        if (account is null)
        {
            return Result<AdminUserFinancialAccountDto>.Failure(new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        if (account.OwnerAccountId == guard.Value
            || (actor.AccountId.HasValue && account.OwnerAccountId == actor.AccountId.Value))
        {
            return Result<AdminUserFinancialAccountDto>.Failure(
                new DomainError("Finance.Accounts.SelfReviewForbidden", ErrorKind.Forbidden));
        }

        account.Verify(guard.Value, timeProvider.GetUtcNow());
        await db.SaveChangesAsync(ct);

        var mapped = await MapAdminUserAccountsAsync([account], guard.Value, ct);
        return Result<AdminUserFinancialAccountDto>.Success(mapped[0]);
    }

    public async Task<Result<AdminUserFinancialAccountDto>> RejectUserFinancialAccountAsync(
        Guid accountId,
        RejectUserFinancialAccountRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<AdminUserFinancialAccountDto>.Failure(guard.Error!);

        var account = await db.UserFinancialAccounts
            .FirstOrDefaultAsync(a => a.UserFinancialAccountId == accountId && a.IsActive, ct);
        if (account is null)
        {
            return Result<AdminUserFinancialAccountDto>.Failure(new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        if (account.OwnerAccountId == guard.Value
            || (actor.AccountId.HasValue && account.OwnerAccountId == actor.AccountId.Value))
        {
            return Result<AdminUserFinancialAccountDto>.Failure(
                new DomainError("Finance.Accounts.SelfReviewForbidden", ErrorKind.Forbidden));
        }

        var rejectRes = account.Reject(guard.Value, request.RejectionReason, timeProvider.GetUtcNow());
        if (!rejectRes.IsSuccess) return Result<AdminUserFinancialAccountDto>.Failure(rejectRes.Error!);

        await db.SaveChangesAsync(ct);
        var mapped = await MapAdminUserAccountsAsync([account], guard.Value, ct);
        return Result<AdminUserFinancialAccountDto>.Success(mapped[0]);
    }

    private static UserFinancialAccountDto MapUserAccount(
        UserFinancialAccount a,
        Domain.Providers.FinancialProvider? p) => new(
        a.UserFinancialAccountId,
        a.OwnerAccountId,
        a.FinancialProviderId,
        p?.ProviderCode ?? string.Empty,
        p?.ProviderCategory ?? "Bank",
        p?.NameAr ?? string.Empty,
        p?.NameEn ?? string.Empty,
        p?.LogoUrl,
        a.CurrencyCode,
        a.IdentifierType,
        a.AccountAliasName,
        a.AccountHolderName,
        a.AccountNumberOrIdentifier,
        a.SupportsTopup,
        a.SupportsPayout,
        a.IsDefaultForTopup,
        a.IsDefaultForPayout,
        a.VerificationStatus,
        a.RejectionReason,
        a.VerifiedAtUtc,
        a.IsActive,
        a.UpdatedAtUtc);

    private async Task<IReadOnlyList<AdminUserFinancialAccountDto>> MapAdminUserAccountsAsync(
        IReadOnlyList<UserFinancialAccount> accounts,
        Guid currentAdminUserId,
        CancellationToken ct)
    {
        if (accounts.Count == 0) return [];
        var ownerIds = accounts.Select(a => a.OwnerAccountId).Distinct().ToList();
        var providerIds = accounts.Select(a => a.FinancialProviderId).Distinct().ToList();

        var owners = await accountDisplayReader.GetAccountSummariesAsync(ownerIds, ct);
        var providers = await db.FinancialProviders
            .AsNoTracking()
            .Where(p => providerIds.Contains(p.ProviderId))
            .ToDictionaryAsync(p => p.ProviderId, ct);

        return accounts.Select(a =>
        {
            owners.TryGetValue(a.OwnerAccountId, out var owner);
            providers.TryGetValue(a.FinancialProviderId, out var p);
            return new AdminUserFinancialAccountDto(
                a.UserFinancialAccountId,
                a.OwnerAccountId,
                owner?.DisplayName ?? a.OwnerAccountId.ToString("N")[..8],
                owner?.RoleLabel,
                a.FinancialProviderId,
                p?.ProviderCode ?? string.Empty,
                p?.ProviderCategory ?? "Bank",
                p?.NameAr ?? string.Empty,
                p?.NameEn ?? string.Empty,
                p?.LogoUrl,
                a.CurrencyCode,
                a.IdentifierType,
                a.AccountAliasName,
                a.AccountHolderName,
                a.AccountNumberOrIdentifier,
                a.SupportsTopup,
                a.SupportsPayout,
                a.IsDefaultForTopup,
                a.IsDefaultForPayout,
                a.VerificationStatus,
                a.RejectionReason,
                a.VerifiedAtUtc,
                a.VerifiedByFinanceAdminUserId,
                a.OwnerAccountId == currentAdminUserId || (actor.AccountId.HasValue && a.OwnerAccountId == actor.AccountId.Value),
                a.IsActive,
                a.CreatedAtUtc,
                a.UpdatedAtUtc);
        }).ToList();
    }

    public async Task<Result<IReadOnlyList<WalletTopUpRequestDto>>> ListMyTopUpsAsync(CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<IReadOnlyList<WalletTopUpRequestDto>>.Failure(guard.Error!);

        var items = await db.WalletTopUpRequests
            .AsNoTracking()
            .Where(t => t.OwnerAccountId == guard.Value.AccountId)
            .OrderByDescending(t => t.CreatedAtUtc)
            .Take(100)
            .ToListAsync(ct);

        var dtos = await MapTopUpsAsync(items, currentActorUserId: null, ct);
        return Result<IReadOnlyList<WalletTopUpRequestDto>>.Success(dtos);
    }

    public async Task<Result<WalletTopUpRequestDto>> SubmitMyTopUpAsync(
        SubmitTopUpRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(guard.Error!);

        if (!string.IsNullOrWhiteSpace(request.IdempotencyKey))
        {
            var trimmedKey = request.IdempotencyKey.Trim();
            var existing = await db.WalletTopUpRequests
                .AsNoTracking()
                .FirstOrDefaultAsync(t => t.OwnerAccountId == guard.Value.AccountId && t.IdempotencyKey == trimmedKey, ct);
            if (existing is not null)
            {
                var replayDtos = await MapTopUpsAsync([existing], currentActorUserId: null, ct);
                return Result<WalletTopUpRequestDto>.Success(replayDtos[0]);
            }
        }

        var platformAccount = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.PlatformAccountId == request.PlatformFinancialAccountId, ct);
        if (platformAccount is null || !platformAccount.IsActive || !platformAccount.IsAllowedForTopup)
        {
            return Result<WalletTopUpRequestDto>.Failure(
                new DomainError("Finance.Accounts.NotAllowedForTopUp", ErrorKind.Unprocessable));
        }

        if (!string.IsNullOrWhiteSpace(request.ExternalReferenceNumber))
        {
            var normalizedRef = request.ExternalReferenceNumber.Trim().ToUpperInvariant();
            var dupRef = await db.WalletTopUpRequests
                .AsNoTracking()
                .AnyAsync(t =>
                    t.PlatformFinancialAccountId == platformAccount.PlatformAccountId
                    && t.ExternalReferenceNumber != null
                    && t.ExternalReferenceNumber.Trim().ToUpper() == normalizedRef
                    && (t.TopupStatus == "PendingFinanceReview" || t.TopupStatus == "ApprovedCredited"), ct);
            if (dupRef)
            {
                return Result<WalletTopUpRequestDto>.Failure(
                    new DomainError("Finance.TopUps.DuplicateExternalReference", ErrorKind.Conflict));
            }
        }

        var activeConfig = await db.FinancialProviderConfigurations
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.FinancialProviderId == platformAccount.FinancialProviderId && c.IsCurrent && c.IsActive, ct);

        if (activeConfig is not null)
        {
            var boundsCheck = activeConfig.ValidateAmountBounds(request.Amount);
            if (!boundsCheck.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(boundsCheck.Error!);
        }

        var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            guard.Value.AccountId,
            platformAccount.CurrencyCode,
            guard.Value.ActorUserId,
            ct);
        if (!ensured.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(ensured.Error!);

        var created = WalletTopUpRequest.Create(
            ensured.Value.Wallet.WalletId,
            guard.Value.AccountId,
            guard.Value.ActorUserId,
            request.UserFinancialAccountId,
            platformAccount.PlatformAccountId,
            platformAccount.FinancialProviderId,
            activeConfig?.ProviderConfigId,
            request.TopupMethod,
            platformAccount.CurrencyCode,
            request.Amount,
            request.ExternalReferenceNumber,
            request.ReceiptAttachmentKey,
            request.SenderReferenceHint,
            request.UserNotes,
            request.IdempotencyKey,
            timeProvider.GetUtcNow());

        if (!created.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(created.Error!);

        db.WalletTopUpRequests.Add(created.Value!);
        await db.SaveChangesAsync(ct);

        var dtos = await MapTopUpsAsync([created.Value!], currentActorUserId: null, ct);
        return Result<WalletTopUpRequestDto>.Success(dtos[0]);
    }

    public async Task<Result<IReadOnlyList<WalletTopUpRequestDto>>> ListTopUpsForAdminAsync(CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<WalletTopUpRequestDto>>.Failure(guard.Error!);

        var items = await db.WalletTopUpRequests
            .AsNoTracking()
            .OrderByDescending(t => t.CreatedAtUtc)
            .Take(200)
            .ToListAsync(ct);

        var dtos = await MapTopUpsAsync(items, guard.Value, ct);
        return Result<IReadOnlyList<WalletTopUpRequestDto>>.Success(dtos);
    }

    public async Task<Result<WalletTopUpRequestDto>> ApproveTopUpAsync(
        Guid topupRequestId,
        ApproveTopUpRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(guard.Error!);

        var topup = await db.WalletTopUpRequests.FirstOrDefaultAsync(t => t.TopupRequestId == topupRequestId, ct);
        if (topup is null)
        {
            return Result<WalletTopUpRequestDto>.Failure(new DomainError("Finance.TopUps.NotFound", ErrorKind.NotFound));
        }

        if (topup.RequestedByActorUserId == guard.Value
            || (actor.AccountId.HasValue && topup.OwnerAccountId == actor.AccountId.Value))
        {
            return Result<WalletTopUpRequestDto>.Failure(
                new DomainError("Finance.TopUps.SelfReviewForbidden", ErrorKind.Forbidden));
        }

        if (topup.RequestVersion != request.RequestVersion)
        {
            return Result<WalletTopUpRequestDto>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var platformAccount = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.PlatformAccountId == topup.PlatformFinancialAccountId, ct);
        if (platformAccount is null)
        {
            return Result<WalletTopUpRequestDto>.Failure(new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            topup.OwnerAccountId,
            topup.CurrencyCode,
            guard.Value,
            ct);
        if (!ensured.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(ensured.Error!);

        var commitRes = await ledgerService.PostBalancedCommitAsync(
            new PostLedgerCommitCommand(
                IdempotencyScope: "WalletTopUp",
                IdempotencyKey: $"topup:{topup.TopupRequestId:N}",
                SourceOperationType: "WalletTopUpRequest",
                SourceOperationId: topup.TopupRequestId,
                CommitType: "WalletTopUp",
                CurrencyCode: topup.CurrencyCode,
                CreatedByActorUserId: guard.Value,
                Notes: request.ReviewNotes ?? "Top-up approved",
                Lines:
                [
                    new PostLedgerLineCommand(ensured.Value.LedgerAccount.LedgerAccountId, "Available", "Credit", topup.Amount, "Approved wallet top-up"),
                    new PostLedgerLineCommand(platformAccount.LinkedLedgerAccountId, "NotApplicable", "Debit", topup.Amount, "Platform account receipt"),
                ]),
            ct);

        if (!commitRes.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(commitRes.Error!);

        var approveRes = topup.Approve(
            request.RequestVersion,
            guard.Value,
            commitRes.Value!.LedgerCommitId,
            request.ReviewNotes,
            timeProvider.GetUtcNow());
        if (!approveRes.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(approveRes.Error!);

        await db.SaveChangesAsync(ct);
        var dtos = await MapTopUpsAsync([topup], guard.Value, ct);
        return Result<WalletTopUpRequestDto>.Success(dtos[0]);
    }

    public async Task<Result<WalletTopUpRequestDto>> RejectTopUpAsync(
        Guid topupRequestId,
        RejectTopUpRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(guard.Error!);

        var topup = await db.WalletTopUpRequests.FirstOrDefaultAsync(t => t.TopupRequestId == topupRequestId, ct);
        if (topup is null)
        {
            return Result<WalletTopUpRequestDto>.Failure(new DomainError("Finance.TopUps.NotFound", ErrorKind.NotFound));
        }

        if (topup.RequestedByActorUserId == guard.Value
            || (actor.AccountId.HasValue && topup.OwnerAccountId == actor.AccountId.Value))
        {
            return Result<WalletTopUpRequestDto>.Failure(
                new DomainError("Finance.TopUps.SelfReviewForbidden", ErrorKind.Forbidden));
        }

        var res = topup.Reject(request.RequestVersion, guard.Value, request.ReviewNotes, timeProvider.GetUtcNow());
        if (!res.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        var dtos = await MapTopUpsAsync([topup], guard.Value, ct);
        return Result<WalletTopUpRequestDto>.Success(dtos[0]);
    }

    public async Task<Result<IReadOnlyList<PayoutRequestDto>>> ListMyPayoutsAsync(CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<IReadOnlyList<PayoutRequestDto>>.Failure(guard.Error!);

        var items = await db.PayoutRequests
            .AsNoTracking()
            .Where(p => p.OwnerAccountId == guard.Value.AccountId)
            .OrderByDescending(p => p.CreatedAtUtc)
            .Take(100)
            .ToListAsync(ct);

        var dtos = await MapPayoutsAsync(items, currentActorUserId: null, ct);
        return Result<IReadOnlyList<PayoutRequestDto>>.Success(dtos);
    }

    public async Task<Result<PayoutRequestDto>> SubmitMyPayoutAsync(
        SubmitPayoutRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<PayoutRequestDto>.Failure(guard.Error!);

        if (!string.IsNullOrWhiteSpace(request.IdempotencyKey))
        {
            var trimmedKey = request.IdempotencyKey.Trim();
            var existing = await db.PayoutRequests
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.OwnerAccountId == guard.Value.AccountId && p.IdempotencyKey == trimmedKey, ct);
            if (existing is not null)
            {
                var replayDtos = await MapPayoutsAsync([existing], currentActorUserId: null, ct);
                return Result<PayoutRequestDto>.Success(replayDtos[0]);
            }
        }

        var beneficiary = await db.UserFinancialAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a =>
                a.UserFinancialAccountId == request.UserFinancialAccountId
                && a.OwnerAccountId == guard.Value.AccountId
                && a.IsActive, ct);

        if (beneficiary is null || !beneficiary.SupportsPayout || beneficiary.VerificationStatus != "Verified")
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Accounts.NotVerifiedForPayout", ErrorKind.Unprocessable));
        }

        var activeConfig = await db.FinancialProviderConfigurations
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.FinancialProviderId == beneficiary.FinancialProviderId && c.IsCurrent && c.IsActive, ct);

        if (activeConfig is not null)
        {
            var boundsCheck = activeConfig.ValidateAmountBounds(request.RequestedAmount);
            if (!boundsCheck.IsSuccess) return Result<PayoutRequestDto>.Failure(boundsCheck.Error!);
        }

        var providerFee = activeConfig?.CalculateFee(request.RequestedAmount) ?? 0m;
        if (request.RequestedAmount - providerFee <= 0m)
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Payouts.FeeExceedsAmount", ErrorKind.Unprocessable));
        }

        var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            guard.Value.AccountId,
            beneficiary.CurrencyCode,
            guard.Value.ActorUserId,
            ct);
        if (!ensured.IsSuccess) return Result<PayoutRequestDto>.Failure(ensured.Error!);

        var payoutId = Guid.CreateVersion7();
        var holdRes = await ledgerService.PostBalancedCommitAsync(
            new PostLedgerCommitCommand(
                IdempotencyScope: "PayoutHold",
                IdempotencyKey: $"payout-hold:{payoutId:N}",
                SourceOperationType: "PayoutRequest",
                SourceOperationId: payoutId,
                CommitType: "PayoutHold",
                CurrencyCode: beneficiary.CurrencyCode,
                CreatedByActorUserId: guard.Value.ActorUserId,
                Notes: "Funds reserved for payout request",
                Lines:
                [
                    new PostLedgerLineCommand(ensured.Value.LedgerAccount.LedgerAccountId, "Available", "Debit", request.RequestedAmount, "Reserve payout amount"),
                    new PostLedgerLineCommand(ensured.Value.LedgerAccount.LedgerAccountId, "Held", "Credit", request.RequestedAmount, "Payout hold bucket"),
                ]),
            ct);

        if (!holdRes.IsSuccess) return Result<PayoutRequestDto>.Failure(holdRes.Error!);

        var created = PayoutRequest.Create(
            payoutId,
            ensured.Value.Wallet.WalletId,
            guard.Value.AccountId,
            guard.Value.ActorUserId,
            beneficiary.UserFinancialAccountId,
            beneficiary.FinancialProviderId,
            providerConfigId: activeConfig?.ProviderConfigId,
            request.PayoutMethod,
            beneficiary.CurrencyCode,
            request.RequestedAmount,
            providerFeeAmount: providerFee,
            holdRes.Value!.LedgerCommitId,
            request.IdempotencyKey,
            timeProvider.GetUtcNow());

        if (!created.IsSuccess) return Result<PayoutRequestDto>.Failure(created.Error!);

        db.PayoutRequests.Add(created.Value!);
        await db.SaveChangesAsync(ct);

        var dtos = await MapPayoutsAsync([created.Value!], currentActorUserId: null, ct);
        return Result<PayoutRequestDto>.Success(dtos[0]);
    }

    public async Task<Result<IReadOnlyList<PayoutRequestDto>>> ListPayoutsForAdminAsync(CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<PayoutRequestDto>>.Failure(guard.Error!);

        var items = await db.PayoutRequests
            .AsNoTracking()
            .OrderByDescending(p => p.CreatedAtUtc)
            .Take(200)
            .ToListAsync(ct);

        var dtos = await MapPayoutsAsync(items, guard.Value, ct);
        return Result<IReadOnlyList<PayoutRequestDto>>.Success(dtos);
    }

    public async Task<Result<PayoutRequestDto>> HoldPayoutForProcessingAsync(
        Guid payoutRequestId,
        HoldPayoutForProcessingRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<PayoutRequestDto>.Failure(guard.Error!);

        var payout = await db.PayoutRequests.FirstOrDefaultAsync(p => p.PayoutRequestId == payoutRequestId, ct);
        if (payout is null)
        {
            return Result<PayoutRequestDto>.Failure(new DomainError("Finance.Payouts.NotFound", ErrorKind.NotFound));
        }

        if (payout.RequestedByActorUserId == guard.Value
            || (actor.AccountId.HasValue && payout.OwnerAccountId == actor.AccountId.Value))
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Payouts.SelfReviewForbidden", ErrorKind.Forbidden));
        }

        var platAccount = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.PlatformAccountId == request.PlatformFinancialAccountId, ct);
        if (platAccount is null || !platAccount.IsActive || !platAccount.IsAllowedForPayoutSource)
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Accounts.NotAllowedForPayout", ErrorKind.Unprocessable));
        }

        var res = payout.HoldForProcessing(
            request.RequestVersion,
            guard.Value,
            platAccount.PlatformAccountId,
            request.ReviewNotes,
            timeProvider.GetUtcNow());
        if (!res.IsSuccess) return Result<PayoutRequestDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        var dtos = await MapPayoutsAsync([payout], guard.Value, ct);
        return Result<PayoutRequestDto>.Success(dtos[0]);
    }

    public async Task<Result<PayoutRequestDto>> DisbursePayoutAsync(
        Guid payoutRequestId,
        DisbursePayoutRequest request,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<PayoutRequestDto>.Failure(guard.Error!);

        var payout = await db.PayoutRequests.FirstOrDefaultAsync(p => p.PayoutRequestId == payoutRequestId, ct);
        if (payout is null)
        {
            return Result<PayoutRequestDto>.Failure(new DomainError("Finance.Payouts.NotFound", ErrorKind.NotFound));
        }

        if (payout.RequestedByActorUserId == guard.Value
            || (actor.AccountId.HasValue && payout.OwnerAccountId == actor.AccountId.Value))
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Payouts.SelfReviewForbidden", ErrorKind.Forbidden));
        }

        if (payout.RequestVersion != request.RequestVersion)
        {
            return Result<PayoutRequestDto>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var platAccount = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.PlatformAccountId == request.PlatformFinancialAccountId, ct);
        if (platAccount is null || !platAccount.IsActive || !platAccount.IsAllowedForPayoutSource)
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Accounts.NotAllowedForPayout", ErrorKind.Unprocessable));
        }

        var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            payout.OwnerAccountId,
            payout.CurrencyCode,
            guard.Value,
            ct);
        if (!ensured.IsSuccess) return Result<PayoutRequestDto>.Failure(ensured.Error!);

        var settleLines = new List<PostLedgerLineCommand>
        {
            new(ensured.Value.LedgerAccount.LedgerAccountId, "Held", "Debit", payout.RequestedAmount, "Settle held payout"),
            new(platAccount.LinkedLedgerAccountId, "NotApplicable", "Credit", payout.NetDisbursementAmount, "Platform disbursement"),
        };

        if (payout.ProviderFeeAmount > 0m)
        {
            var feeAccountRes = await ledgerService.EnsureSystemLedgerAccountAsync(
                DoubleEntryLedgerService.PlatformFeeRevenueCode,
                "Platform Fee Revenue",
                payout.CurrencyCode,
                "Credit",
                guard.Value,
                ct);
            if (!feeAccountRes.IsSuccess) return Result<PayoutRequestDto>.Failure(feeAccountRes.Error!);

            settleLines.Add(new(
                feeAccountRes.Value!.LedgerAccountId,
                "NotApplicable",
                "Credit",
                payout.ProviderFeeAmount,
                "Provider payout fee"));
        }

        var settleRes = await ledgerService.PostBalancedCommitAsync(
            new PostLedgerCommitCommand(
                IdempotencyScope: "PayoutSettled",
                IdempotencyKey: $"payout-settle:{payout.PayoutRequestId:N}",
                SourceOperationType: "PayoutRequest",
                SourceOperationId: payout.PayoutRequestId,
                CommitType: "PayoutSettled",
                CurrencyCode: payout.CurrencyCode,
                CreatedByActorUserId: guard.Value,
                Notes: request.ReviewNotes ?? $"Disbursed ref {request.ExternalPayoutReference.Trim()}",
                Lines: settleLines,
                AllowDebitWhenFrozen: true),
            ct);

        if (!settleRes.IsSuccess) return Result<PayoutRequestDto>.Failure(settleRes.Error!);

        var res = payout.MarkDisbursed(
            request.RequestVersion,
            guard.Value,
            platAccount.PlatformAccountId,
            settleRes.Value!.LedgerCommitId,
            request.ExternalPayoutReference,
            request.PayoutReceiptAttachmentKey,
            request.ReviewNotes,
            timeProvider.GetUtcNow());
        if (!res.IsSuccess) return Result<PayoutRequestDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        var dtos = await MapPayoutsAsync([payout], guard.Value, ct);
        return Result<PayoutRequestDto>.Success(dtos[0]);
    }

    public Task<Result<PayoutRequestDto>> RejectPayoutAsync(
        Guid payoutRequestId,
        FailOrRejectPayoutRequest request,
        CancellationToken ct = default)
        => ReleasePayoutAsync(payoutRequestId, request, isFailure: false, ct);

    public Task<Result<PayoutRequestDto>> FailPayoutAsync(
        Guid payoutRequestId,
        FailOrRejectPayoutRequest request,
        CancellationToken ct = default)
        => ReleasePayoutAsync(payoutRequestId, request, isFailure: true, ct);

    private async Task<Result<PayoutRequestDto>> ReleasePayoutAsync(
        Guid payoutRequestId,
        FailOrRejectPayoutRequest request,
        bool isFailure,
        CancellationToken ct)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<PayoutRequestDto>.Failure(guard.Error!);

        var payout = await db.PayoutRequests.FirstOrDefaultAsync(p => p.PayoutRequestId == payoutRequestId, ct);
        if (payout is null)
        {
            return Result<PayoutRequestDto>.Failure(new DomainError("Finance.Payouts.NotFound", ErrorKind.NotFound));
        }

        if (payout.RequestedByActorUserId == guard.Value
            || (actor.AccountId.HasValue && payout.OwnerAccountId == actor.AccountId.Value))
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Payouts.SelfReviewForbidden", ErrorKind.Forbidden));
        }

        if (payout.RequestVersion != request.RequestVersion)
        {
            return Result<PayoutRequestDto>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
            payout.OwnerAccountId,
            payout.CurrencyCode,
            guard.Value,
            ct);
        if (!ensured.IsSuccess) return Result<PayoutRequestDto>.Failure(ensured.Error!);

        var releaseCommitRes = await ledgerService.PostBalancedCommitAsync(
            new PostLedgerCommitCommand(
                IdempotencyScope: "PayoutReleasedBack",
                IdempotencyKey: $"payout-release:{payout.PayoutRequestId:N}",
                SourceOperationType: "PayoutRequest",
                SourceOperationId: payout.PayoutRequestId,
                CommitType: "PayoutReleasedBack",
                CurrencyCode: payout.CurrencyCode,
                CreatedByActorUserId: guard.Value,
                Notes: request.ReviewNotes.Trim(),
                Lines:
                [
                    new PostLedgerLineCommand(ensured.Value.LedgerAccount.LedgerAccountId, "Held", "Debit", payout.RequestedAmount, "Release payout hold"),
                    new PostLedgerLineCommand(ensured.Value.LedgerAccount.LedgerAccountId, "Available", "Credit", payout.RequestedAmount, "Return funds to available"),
                ],
                AllowDebitWhenFrozen: true),
            ct);

        if (!releaseCommitRes.IsSuccess) return Result<PayoutRequestDto>.Failure(releaseCommitRes.Error!);

        var transition = isFailure
            ? payout.MarkFailed(request.RequestVersion, guard.Value, releaseCommitRes.Value!.LedgerCommitId, request.ReviewNotes, timeProvider.GetUtcNow())
            : payout.Reject(request.RequestVersion, guard.Value, releaseCommitRes.Value!.LedgerCommitId, request.ReviewNotes, timeProvider.GetUtcNow());

        if (!transition.IsSuccess) return Result<PayoutRequestDto>.Failure(transition.Error!);

        await db.SaveChangesAsync(ct);
        var dtos = await MapPayoutsAsync([payout], guard.Value, ct);
        return Result<PayoutRequestDto>.Success(dtos[0]);
    }

    private Result<Guid> EnsureFinanceAdmin()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<Guid>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (!actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
        {
            return Result<Guid>.Failure(new DomainError("Finance.Access.FinanceAdminRequired", ErrorKind.Forbidden));
        }

        return Result<Guid>.Success(actor.ActorUserId.Value);
    }

    private Result<(Guid ActorUserId, Guid AccountId)> EnsureCustomerAccess()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<(Guid, Guid)>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
        {
            return Result<(Guid, Guid)>.Failure(new DomainError("Finance.Access.FleetDriverForbidden", ErrorKind.Forbidden));
        }

        return Result<(Guid, Guid)>.Success((actor.ActorUserId.Value, actor.AccountId ?? actor.ActorUserId.Value));
    }

    private async Task<IReadOnlyList<WalletTopUpRequestDto>> MapTopUpsAsync(
        IReadOnlyList<WalletTopUpRequest> items,
        Guid? currentActorUserId,
        CancellationToken ct)
    {
        if (items.Count == 0) return [];
        var ownerIds = items.Select(i => i.OwnerAccountId).Distinct().ToList();
        var platIds = items.Select(i => i.PlatformFinancialAccountId).Distinct().ToList();
        var providerIds = items.Select(i => i.FinancialProviderId).Distinct().ToList();
        var userAccIds = items.Where(i => i.UserFinancialAccountId.HasValue).Select(i => i.UserFinancialAccountId!.Value).Distinct().ToList();

        var owners = await accountDisplayReader.GetAccountSummariesAsync(ownerIds, ct);
        var plats = await db.PlatformFinancialAccounts.AsNoTracking().Where(p => platIds.Contains(p.PlatformAccountId)).ToDictionaryAsync(p => p.PlatformAccountId, ct);
        var providers = await db.FinancialProviders.AsNoTracking().Where(p => providerIds.Contains(p.ProviderId)).ToDictionaryAsync(p => p.ProviderId, ct);
        var userAccs = userAccIds.Count == 0
            ? []
            : await db.UserFinancialAccounts.AsNoTracking().Where(u => userAccIds.Contains(u.UserFinancialAccountId)).ToDictionaryAsync(u => u.UserFinancialAccountId, ct);

        return items.Select(t =>
        {
            owners.TryGetValue(t.OwnerAccountId, out var owner);
            plats.TryGetValue(t.PlatformFinancialAccountId, out var plat);
            providers.TryGetValue(t.FinancialProviderId, out var prov);
            var userAcc = t.UserFinancialAccountId.HasValue ? userAccs.GetValueOrDefault(t.UserFinancialAccountId.Value) : null;

            return new WalletTopUpRequestDto(
                t.TopupRequestId,
                $"TOP-{t.TopupRequestId.ToString("N")[..6].ToUpperInvariant()}",
                t.WalletId,
                t.OwnerAccountId,
                t.RequestedByActorUserId,
                owner?.DisplayName ?? t.OwnerAccountId.ToString("N")[..8],
                owner?.RoleLabel,
                t.UserFinancialAccountId,
                userAcc?.AccountNumberOrIdentifier,
                userAcc?.IdentifierType,
                t.PlatformFinancialAccountId,
                plat?.AccountDisplayNameAr ?? "—",
                plat?.AccountDisplayNameEn ?? "—",
                plat?.AccountNumberOrIdentifier ?? "—",
                plat?.IdentifierType,
                t.FinancialProviderId,
                prov?.ProviderCode ?? string.Empty,
                prov?.ProviderCategory ?? "Bank",
                prov?.NameAr ?? "—",
                prov?.NameEn ?? "—",
                prov?.LogoUrl,
                t.TopupMethod,
                t.CurrencyCode,
                t.Amount,
                t.ExternalReferenceNumber,
                t.ReceiptAttachmentKey,
                null,
                t.SenderReferenceHint,
                t.UserNotes,
                t.TopupStatus,
                t.ReviewedByFinanceAdminUserId,
                t.ReviewedAtUtc,
                t.ReviewNotes,
                t.CreditLedgerCommitId,
                t.CreditedAtUtc,
                currentActorUserId.HasValue && (t.RequestedByActorUserId == currentActorUserId.Value || (actor.AccountId.HasValue && t.OwnerAccountId == actor.AccountId.Value)),
                t.RequestVersion,
                t.CreatedAtUtc,
                t.UpdatedAtUtc);
        }).ToList();
    }

    private async Task<IReadOnlyList<PayoutRequestDto>> MapPayoutsAsync(
        IReadOnlyList<PayoutRequest> items,
        Guid? currentActorUserId,
        CancellationToken ct)
    {
        if (items.Count == 0) return [];
        var ownerIds = items.Select(i => i.OwnerAccountId).Distinct().ToList();
        var userAccIds = items.Select(i => i.UserFinancialAccountId).Distinct().ToList();
        var platIds = items.Where(i => i.PlatformFinancialAccountId.HasValue).Select(i => i.PlatformFinancialAccountId!.Value).Distinct().ToList();
        var providerIds = items.Select(i => i.FinancialProviderId).Distinct().ToList();

        var owners = await accountDisplayReader.GetAccountSummariesAsync(ownerIds, ct);
        var userAccs = await db.UserFinancialAccounts.AsNoTracking().Where(u => userAccIds.Contains(u.UserFinancialAccountId)).ToDictionaryAsync(u => u.UserFinancialAccountId, ct);
        var plats = platIds.Count == 0
            ? []
            : await db.PlatformFinancialAccounts.AsNoTracking().Where(p => platIds.Contains(p.PlatformAccountId)).ToDictionaryAsync(p => p.PlatformAccountId, ct);
        var providers = await db.FinancialProviders.AsNoTracking().Where(p => providerIds.Contains(p.ProviderId)).ToDictionaryAsync(p => p.ProviderId, ct);

        return items.Select(p =>
        {
            owners.TryGetValue(p.OwnerAccountId, out var owner);
            userAccs.TryGetValue(p.UserFinancialAccountId, out var userAcc);
            var plat = p.PlatformFinancialAccountId.HasValue ? plats.GetValueOrDefault(p.PlatformFinancialAccountId.Value) : null;
            providers.TryGetValue(p.FinancialProviderId, out var prov);

            return new PayoutRequestDto(
                p.PayoutRequestId,
                $"PAY-{p.PayoutRequestId.ToString("N")[..6].ToUpperInvariant()}",
                p.WalletId,
                p.OwnerAccountId,
                p.RequestedByActorUserId,
                owner?.DisplayName ?? p.OwnerAccountId.ToString("N")[..8],
                owner?.RoleLabel,
                p.UserFinancialAccountId,
                userAcc?.AccountHolderName ?? "—",
                userAcc?.AccountNumberOrIdentifier ?? "—",
                userAcc?.IdentifierType ?? "BankAccountNumber",
                p.PlatformFinancialAccountId,
                plat?.AccountDisplayNameAr,
                plat?.AccountDisplayNameEn,
                plat?.AccountNumberOrIdentifier,
                p.FinancialProviderId,
                prov?.ProviderCode ?? string.Empty,
                prov?.ProviderCategory ?? "Bank",
                prov?.NameAr ?? "—",
                prov?.NameEn ?? "—",
                prov?.LogoUrl,
                p.PayoutMethod,
                p.CurrencyCode,
                p.RequestedAmount,
                p.ProviderFeeAmount,
                p.NetDisbursementAmount,
                p.PayoutStatus,
                p.HoldLedgerCommitId,
                p.SettlementLedgerCommitId,
                p.ReversalLedgerCommitId,
                p.ExternalPayoutReference,
                p.PayoutReceiptAttachmentKey,
                null,
                p.ReviewedByFinanceAdminUserId,
                p.ReviewedAtUtc,
                p.ReviewNotes,
                p.DisbursedAtUtc,
                currentActorUserId.HasValue && (p.RequestedByActorUserId == currentActorUserId.Value || (actor.AccountId.HasValue && p.OwnerAccountId == actor.AccountId.Value)),
                p.RequestVersion,
                p.CreatedAtUtc,
                p.UpdatedAtUtc);
        }).ToList();
    }
}
