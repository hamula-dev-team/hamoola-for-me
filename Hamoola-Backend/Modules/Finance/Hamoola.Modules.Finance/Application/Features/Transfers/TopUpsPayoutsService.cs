using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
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
    AccountProofStorageService proofStorage,
    TimeProvider timeProvider,
    IFinanceTransactionRunner? transactionRunner = null,
    TransferReceiptStorageService? receiptStorage = null,
    IGovernancePolicyReader? governanceReader = null,
    INotificationPublisher? notifications = null,
    IVerificationOperationalEligibilityReader? verificationEligibilityReader = null)
{
    private Task<T> RunInTransactionAsync<T>(Func<CancellationToken, Task<T>> action, CancellationToken ct)
        => transactionRunner is not null ? transactionRunner.ExecuteAsync(action, ct) : action(ct);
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
            nowUtc,
            ownershipRelation: request.OwnershipRelation ?? "RegisteredOwner",
            proofAttachmentKey: request.ProofAttachmentKey,
            proofDocumentType: request.ProofDocumentType,
            actorUserId: guard.Value.ActorUserId);

        if (!created.IsSuccess) return Result<UserFinancialAccountDto>.Failure(created.Error!);

        // Proof of ownership is required for banks/e-wallets; remittance uses 4-part name + verified phone.
        var requiresProofFile = request.IdentifierType != "RemittanceRecipient";
        if (requiresProofFile && string.IsNullOrWhiteSpace(request.ProofAttachmentKey))
        {
            return Result<UserFinancialAccountDto>.Failure(
                new DomainError("Finance.Accounts.ProofRequired", ErrorKind.Validation));
        }

        if (!string.IsNullOrWhiteSpace(request.ProofAttachmentKey)
            && !proofStorage.Exists(request.ProofAttachmentKey))
        {
            return Result<UserFinancialAccountDto>.Failure(
                new DomainError("Finance.Accounts.ProofNotFound", ErrorKind.Validation));
        }

        var normalizedIdent = created.Value!.AccountNumberOrIdentifier.Trim().ToUpperInvariant();
        var duplicateExists = await db.UserFinancialAccounts
            .AsNoTracking()
            .AnyAsync(a =>
                a.OwnerAccountId == guard.Value.AccountId
                && a.FinancialProviderId == provider.ProviderId
                && a.CurrencyCode == created.Value.CurrencyCode
                && a.IsActive
                && a.AccountNumberOrIdentifier.Trim().ToUpper() == normalizedIdent, ct);
        if (duplicateExists)
        {
            return Result<UserFinancialAccountDto>.Failure(
                new DomainError("Finance.Accounts.DuplicateIdentifier", ErrorKind.Conflict));
        }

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
            timeProvider.GetUtcNow(),
            guard.Value.ActorUserId);
        if (!res.IsSuccess) return Result<UserFinancialAccountDto>.Failure(res.Error!);

        await db.SaveChangesAsync(ct);
        var provider = await db.FinancialProviders
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProviderId == account.FinancialProviderId, ct);
        return Result<UserFinancialAccountDto>.Success(MapUserAccount(account, provider));
    }

    public async Task<Result<UserFinancialAccountDto>> ResubmitMyFinancialAccountAsync(
        Guid accountId,
        ResubmitUserFinancialAccountRequest request,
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

        if (account.IdentifierType != "RemittanceRecipient"
            && string.IsNullOrWhiteSpace(request.ProofAttachmentKey)
            && string.IsNullOrWhiteSpace(account.ProofAttachmentKey))
        {
            return Result<UserFinancialAccountDto>.Failure(
                new DomainError("Finance.Accounts.ProofRequired", ErrorKind.Validation));
        }

        if (!string.IsNullOrWhiteSpace(request.ProofAttachmentKey)
            && !proofStorage.Exists(request.ProofAttachmentKey))
        {
            return Result<UserFinancialAccountDto>.Failure(
                new DomainError("Finance.Accounts.ProofNotFound", ErrorKind.Validation));
        }

        var reopenRes = account.ReopenForReview(
            guard.Value.ActorUserId,
            timeProvider.GetUtcNow(),
            request.ProofAttachmentKey,
            request.ProofDocumentType,
            request.OwnershipRelation);
        if (!reopenRes.IsSuccess) return Result<UserFinancialAccountDto>.Failure(reopenRes.Error!);

        await db.SaveChangesAsync(ct);
        var provider = await db.FinancialProviders
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProviderId == account.FinancialProviderId, ct);
        return Result<UserFinancialAccountDto>.Success(MapUserAccount(account, provider));
    }

    public async Task<Result<UploadAccountProofResultDto>> UploadMyAccountProofAsync(
        Stream content,
        string fileName,
        long contentLength,
        CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<UploadAccountProofResultDto>.Failure(guard.Error!);

        return await proofStorage.SaveProofAsync(content, fileName, contentLength, ct);
    }

    public async Task<Result<UploadTransferReceiptResultDto>> UploadMyTopUpReceiptAsync(
        Stream content,
        string fileName,
        long contentLength,
        CancellationToken ct = default)
    {
        var guard = EnsureCustomerAccess();
        if (!guard.IsSuccess) return Result<UploadTransferReceiptResultDto>.Failure(guard.Error!);
        if (receiptStorage is null)
        {
            return Result<UploadTransferReceiptResultDto>.Failure(
                new DomainError("Finance.Transfers.ReceiptNotFound", ErrorKind.Unprocessable));
        }

        return await receiptStorage.SaveReceiptAsync(content, fileName, contentLength, ct);
    }

    public async Task<Result<UploadTransferReceiptResultDto>> UploadPayoutVoucherForAdminAsync(
        Stream content,
        string fileName,
        long contentLength,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<UploadTransferReceiptResultDto>.Failure(guard.Error!);
        if (receiptStorage is null)
        {
            return Result<UploadTransferReceiptResultDto>.Failure(
                new DomainError("Finance.Transfers.ReceiptNotFound", ErrorKind.Unprocessable));
        }

        return await receiptStorage.SaveReceiptAsync(content, fileName, contentLength, ct);
    }

    public async Task<Result<(Stream Stream, string ContentType)>> OpenTopUpReceiptAsync(
        Guid topupRequestId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<(Stream, string)>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
        {
            return Result<(Stream, string)>.Failure(new DomainError("Finance.Access.FleetDriverForbidden", ErrorKind.Forbidden));
        }

        var topup = await db.WalletTopUpRequests
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.TopupRequestId == topupRequestId, ct);
        if (topup is null || string.IsNullOrWhiteSpace(topup.ReceiptAttachmentKey) || receiptStorage is null)
        {
            return Result<(Stream, string)>.Failure(new DomainError("Finance.Transfers.ReceiptNotFound", ErrorKind.NotFound));
        }

        var isFinanceStaff = actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin);
        var ownerId = actor.AccountId ?? actor.ActorUserId.Value;
        if (!isFinanceStaff && topup.OwnerAccountId != ownerId)
        {
            return Result<(Stream, string)>.Failure(new DomainError("Finance.Access.FinanceAdminRequired", ErrorKind.Forbidden));
        }

        return receiptStorage.OpenReceipt(topup.ReceiptAttachmentKey);
    }

    public async Task<Result<(Stream Stream, string ContentType)>> OpenPayoutReceiptAsync(
        Guid payoutRequestId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<(Stream, string)>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
        {
            return Result<(Stream, string)>.Failure(new DomainError("Finance.Access.FleetDriverForbidden", ErrorKind.Forbidden));
        }

        var payout = await db.PayoutRequests
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.PayoutRequestId == payoutRequestId, ct);
        if (payout is null || string.IsNullOrWhiteSpace(payout.PayoutReceiptAttachmentKey) || receiptStorage is null)
        {
            return Result<(Stream, string)>.Failure(new DomainError("Finance.Transfers.ReceiptNotFound", ErrorKind.NotFound));
        }

        var isFinanceStaff = actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin);
        var ownerId = actor.AccountId ?? actor.ActorUserId.Value;
        if (!isFinanceStaff && payout.OwnerAccountId != ownerId)
        {
            return Result<(Stream, string)>.Failure(new DomainError("Finance.Access.FinanceAdminRequired", ErrorKind.Forbidden));
        }

        return receiptStorage.OpenReceipt(payout.PayoutReceiptAttachmentKey);
    }

    public async Task<Result<(Stream Stream, string ContentType)>> OpenAccountProofAsync(
        Guid accountId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<(Stream, string)>.Failure(new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
        {
            return Result<(Stream, string)>.Failure(new DomainError("Finance.Access.FleetDriverForbidden", ErrorKind.Forbidden));
        }

        var account = await db.UserFinancialAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.UserFinancialAccountId == accountId, ct);
        if (account is null || string.IsNullOrWhiteSpace(account.ProofAttachmentKey))
        {
            return Result<(Stream, string)>.Failure(new DomainError("Finance.Accounts.ProofNotFound", ErrorKind.NotFound));
        }

        var isFinanceStaff = actor.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin);
        var ownerId = actor.AccountId ?? actor.ActorUserId.Value;
        if (!isFinanceStaff && account.OwnerAccountId != ownerId)
        {
            return Result<(Stream, string)>.Failure(new DomainError("Finance.Access.FinanceAdminRequired", ErrorKind.Forbidden));
        }

        return proofStorage.OpenProof(account.ProofAttachmentKey);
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

        var activeCount = await db.UserFinancialAccounts
            .AsNoTracking()
            .CountAsync(a => a.OwnerAccountId == guard.Value.AccountId && a.IsActive, ct);
        if (activeCount <= 1)
        {
            return Result<bool>.Failure(new DomainError("Finance.Accounts.MinimumOneRequired", ErrorKind.Unprocessable));
        }

        account.Deactivate(timeProvider.GetUtcNow(), guard.Value.ActorUserId);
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

    public async Task<Result<IReadOnlyList<UserFinancialProfileSummaryDto>>> ListUserFinancialProfilesForAdminAsync(
        string? readinessStatus,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<IReadOnlyList<UserFinancialProfileSummaryDto>>.Failure(guard.Error!);

        var accounts = await db.UserFinancialAccounts
            .AsNoTracking()
            .Where(a => a.IsActive)
            .OrderByDescending(a => a.UpdatedAtUtc)
            .Take(500)
            .ToListAsync(ct);

        var mappedAccounts = await MapAdminUserAccountsAsync(accounts, guard.Value, ct);
        var summaries = mappedAccounts
            .GroupBy(a => a.OwnerAccountId)
            .Select(g => BuildProfileSummary(g.Key, g.ToList()))
            .OrderByDescending(s => s.PendingCount > 0)
            .ThenByDescending(s => s.HasDuplicateAlert || s.HasNameMismatchAlert)
            .ThenByDescending(s => s.LatestUpdatedAtUtc)
            .ToList();

        if (!string.IsNullOrWhiteSpace(readinessStatus) && !string.Equals(readinessStatus, "ALL", StringComparison.OrdinalIgnoreCase))
        {
            summaries = summaries
                .Where(s => string.Equals(s.ReadinessStatus, readinessStatus.Trim(), StringComparison.OrdinalIgnoreCase))
                .ToList();
        }

        return Result<IReadOnlyList<UserFinancialProfileSummaryDto>>.Success(summaries);
    }

    public async Task<Result<UserFinancialProfileDetailDto>> GetUserFinancialProfileDetailAsync(
        Guid ownerAccountId,
        CancellationToken ct = default)
    {
        var guard = EnsureFinanceAdmin();
        if (!guard.IsSuccess) return Result<UserFinancialProfileDetailDto>.Failure(guard.Error!);

        var accounts = await db.UserFinancialAccounts
            .AsNoTracking()
            .Where(a => a.OwnerAccountId == ownerAccountId && a.IsActive)
            .OrderByDescending(a => a.VerificationStatus == "PendingVerification")
            .ThenByDescending(a => a.IsDefaultForPayout)
            .ThenByDescending(a => a.UpdatedAtUtc)
            .ToListAsync(ct);

        if (accounts.Count == 0)
        {
            var owners = await accountDisplayReader.GetAccountSummariesAsync([ownerAccountId], ct);
            owners.TryGetValue(ownerAccountId, out var owner);
            var emptySummary = new UserFinancialProfileSummaryDto(
                ownerAccountId,
                owner?.DisplayName ?? ownerAccountId.ToString("N")[..8],
                owner?.RoleLabel,
                owner?.IsCrValid,
                ReadinessStatus: "NoAccount",
                TotalActiveAccounts: 0,
                VerifiedCount: 0,
                PendingCount: 0,
                RejectedCount: 0,
                DisabledCount: 0,
                HasDuplicateAlert: false,
                HasNameMismatchAlert: false,
                PrimaryProviderCode: null,
                PrimaryProviderCategory: null,
                PrimaryProviderNameAr: null,
                PrimaryProviderNameEn: null,
                PrimaryProviderLogoUrl: null,
                PrimaryCurrencyCode: null,
                LatestUpdatedAtUtc: null);
            return Result<UserFinancialProfileDetailDto>.Success(new UserFinancialProfileDetailDto(emptySummary, []));
        }

        var mapped = await MapAdminUserAccountsAsync(accounts, guard.Value, ct);
        return Result<UserFinancialProfileDetailDto>.Success(
            new UserFinancialProfileDetailDto(BuildProfileSummary(ownerAccountId, mapped), mapped));
    }

    public async Task<Result<AdminUserFinancialAccountDto>> VerifyUserFinancialAccountAsync(
        Guid accountId,
        VerifyUserFinancialAccountRequest? request = null,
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

        if (request is not null
            && (!request.NameMatched || !request.IdentifierMatched || !request.ProofAuthenticAndUnique))
        {
            return Result<AdminUserFinancialAccountDto>.Failure(
                new DomainError("Finance.Accounts.VerifyChecklistRequired", ErrorKind.Validation));
        }

        var method = !string.IsNullOrWhiteSpace(request?.VerificationMethod)
            ? request!.VerificationMethod!
            : account.IdentifierType == "RemittanceRecipient"
                ? "PhoneAndIdentityMatch"
                : "DocumentProof";

        var verifyRes = account.Verify(guard.Value, timeProvider.GetUtcNow(), method, request?.VerificationNotes);
        if (!verifyRes.IsSuccess) return Result<AdminUserFinancialAccountDto>.Failure(verifyRes.Error!);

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

    public async Task<Result<AdminUserFinancialAccountDto>> DisableUserFinancialAccountAsync(
        Guid accountId,
        DisableUserFinancialAccountRequest request,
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

        var disableRes = account.Disable(guard.Value, request.DisableReason, timeProvider.GetUtcNow());
        if (!disableRes.IsSuccess) return Result<AdminUserFinancialAccountDto>.Failure(disableRes.Error!);

        await db.SaveChangesAsync(ct);
        var mapped = await MapAdminUserAccountsAsync([account], guard.Value, ct);
        return Result<AdminUserFinancialAccountDto>.Success(mapped[0]);
    }

    public async Task<Result<AdminUserFinancialAccountDto>> ReopenUserFinancialAccountAsync(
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

        var reopenRes = account.ReopenForReview(guard.Value, timeProvider.GetUtcNow());
        if (!reopenRes.IsSuccess) return Result<AdminUserFinancialAccountDto>.Failure(reopenRes.Error!);

        await db.SaveChangesAsync(ct);
        var mapped = await MapAdminUserAccountsAsync([account], guard.Value, ct);
        return Result<AdminUserFinancialAccountDto>.Success(mapped[0]);
    }

    private static UserFinancialProfileSummaryDto BuildProfileSummary(
        Guid ownerAccountId,
        IReadOnlyList<AdminUserFinancialAccountDto> accounts)
    {
        var first = accounts[0];
        var primary = accounts.FirstOrDefault(a => a.IsDefaultForPayout)
            ?? accounts.FirstOrDefault(a => a.IsDefaultForTopup)
            ?? accounts.FirstOrDefault(a => a.VerificationStatus == "Verified")
            ?? first;

        var verified = accounts.Count(a => a.VerificationStatus == "Verified");
        var pending = accounts.Count(a => a.VerificationStatus == "PendingVerification");
        var rejected = accounts.Count(a => a.VerificationStatus == "Rejected");
        var disabled = accounts.Count(a => a.VerificationStatus == "Disabled");

        var readiness = verified > 0
            ? "VerifiedReady"
            : pending > 0
                ? "PendingOnly"
                : disabled > 0 || rejected > 0
                    ? "AllDisabledOrRejected"
                    : "NoAccount";

        return new UserFinancialProfileSummaryDto(
            ownerAccountId,
            first.OwnerDisplayName,
            first.OwnerRoleLabel,
            first.OwnerIsCrValid,
            readiness,
            accounts.Count,
            verified,
            pending,
            rejected,
            disabled,
            accounts.Any(a => a.HasCrossUserDuplicateIdentifier),
            accounts.Any(a => a.NameMatchStatus == "Mismatch"),
            primary.ProviderCode,
            primary.ProviderCategory,
            primary.ProviderNameAr,
            primary.ProviderNameEn,
            primary.ProviderLogoUrl,
            primary.CurrencyCode,
            accounts.Max(a => a.UpdatedAtUtc));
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
        a.UpdatedAtUtc,
        a.OwnershipRelation,
        a.VerificationMethod,
        a.ProofAttachmentKey,
        a.ProofDocumentType,
        string.IsNullOrWhiteSpace(a.ProofAttachmentKey) ? null : $"/api/v1/finance/accounts/{a.UserFinancialAccountId}/proof",
        a.ProofSubmittedAtUtc,
        a.DisableReason,
        a.DisabledAtUtc,
        a.PayoutEligibleAfterUtc);

    private async Task<IReadOnlyList<AdminUserFinancialAccountDto>> MapAdminUserAccountsAsync(
        IReadOnlyList<UserFinancialAccount> accounts,
        Guid currentAdminUserId,
        CancellationToken ct)
    {
        if (accounts.Count == 0) return [];
        var ownerIds = accounts.Select(a => a.OwnerAccountId).Distinct().ToList();
        var providerIds = accounts.Select(a => a.FinancialProviderId).Distinct().ToList();
        var normalizedIds = accounts.Select(a => a.AccountNumberOrIdentifier.Trim().ToUpperInvariant()).Distinct().ToList();

        var owners = await accountDisplayReader.GetAccountSummariesAsync(ownerIds, ct);
        var providers = await db.FinancialProviders
            .AsNoTracking()
            .Where(p => providerIds.Contains(p.ProviderId))
            .ToDictionaryAsync(p => p.ProviderId, ct);

        // Cross-user duplicate identifier lookup (fraud/shared-account indicator)
        var dupCandidates = await db.UserFinancialAccounts
            .AsNoTracking()
            .Where(x => x.IsActive
                && providerIds.Contains(x.FinancialProviderId)
                && normalizedIds.Contains(x.AccountNumberOrIdentifier.Trim().ToUpper()))
            .Select(x => new
            {
                x.FinancialProviderId,
                x.CurrencyCode,
                NormId = x.AccountNumberOrIdentifier.Trim().ToUpper(),
                x.OwnerAccountId,
            })
            .ToListAsync(ct);

        var dupSet = dupCandidates
            .GroupBy(x => (x.FinancialProviderId, x.CurrencyCode, x.NormId))
            .Where(g => g.Select(x => x.OwnerAccountId).Distinct().Count() > 1)
            .Select(g => g.Key)
            .ToHashSet();

        return accounts.Select(a =>
        {
            owners.TryGetValue(a.OwnerAccountId, out var owner);
            providers.TryGetValue(a.FinancialProviderId, out var p);
            var key = (a.FinancialProviderId, a.CurrencyCode, a.AccountNumberOrIdentifier.Trim().ToUpperInvariant());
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
                a.UpdatedAtUtc,
                a.OwnershipRelation,
                a.VerificationMethod,
                a.ProofAttachmentKey,
                a.ProofDocumentType,
                string.IsNullOrWhiteSpace(a.ProofAttachmentKey) ? null : $"/api/v1/finance/accounts/{a.UserFinancialAccountId}/proof",
                a.ProofSubmittedAtUtc,
                a.VerificationNotes,
                a.DisableReason,
                a.DisabledAtUtc,
                a.DisabledByActorUserId,
                a.PayoutEligibleAfterUtc,
                ArabicNameMatcher.EvaluateMatch(owner?.DisplayName, a.AccountHolderName),
                dupSet.Contains(key),
                owner?.IsCrValid);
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

        if (governanceReader is not null)
        {
            var policyErr = await CheckActorFinanceCapabilityAsync(isTopup: true, ct);
            if (policyErr is not null) return Result<WalletTopUpRequestDto>.Failure(policyErr);
        }

        if (verificationEligibilityReader is not null)
        {
            var eligibility = await verificationEligibilityReader.CheckOperationalEligibilityAsync(guard.Value.AccountId, ct);
            if (eligibility.HasExpiredMandatoryDocument)
            {
                return Result<WalletTopUpRequestDto>.Failure(
                    DomainError.Forbidden(VerificationCrossModuleErrorCodes.AccountVerificationDocumentExpired));
            }
        }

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

        var provider = await db.FinancialProviders
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProviderId == platformAccount.FinancialProviderId, ct);
        if (provider is null || !provider.IsActive
            || (request.TopupMethod != "AutomatedGateway" && !provider.SupportsManualReceiptTopup))
        {
            return Result<WalletTopUpRequestDto>.Failure(
                new DomainError("Finance.Providers.ManualTopUpDisabled", ErrorKind.Unprocessable));
        }

        if (request.TopupMethod != "AutomatedGateway"
            && receiptStorage is not null
            && !receiptStorage.Exists(request.ReceiptAttachmentKey))
        {
            return Result<WalletTopUpRequestDto>.Failure(
                new DomainError("Finance.Transfers.ReceiptNotFound", ErrorKind.Validation));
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

        if (request.UserFinancialAccountId.HasValue)
        {
            var senderAcc = await db.UserFinancialAccounts
                .AsNoTracking()
                .FirstOrDefaultAsync(a =>
                    a.UserFinancialAccountId == request.UserFinancialAccountId.Value
                    && a.OwnerAccountId == guard.Value.AccountId
                    && a.IsActive, ct);
            if (senderAcc is null || !senderAcc.SupportsTopup || senderAcc.VerificationStatus == "Disabled")
            {
                return Result<WalletTopUpRequestDto>.Failure(
                    new DomainError("Finance.Accounts.NotAllowedForTopUp", ErrorKind.Unprocessable));
            }
            if (!string.Equals(senderAcc.CurrencyCode, platformAccount.CurrencyCode, StringComparison.OrdinalIgnoreCase))
            {
                return Result<WalletTopUpRequestDto>.Failure(
                    new DomainError("Finance.Accounts.CurrencyMismatch", ErrorKind.Unprocessable));
            }
        }

        var activeConfig = await ResolveActiveConfigAsync(platformAccount.FinancialProviderId, platformAccount.CurrencyCode, ct);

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

        if (!request.ReceiptVerifiedInStatement
            || !request.AmountAndCurrencyMatched
            || !request.ReferenceMatchedAndUnused)
        {
            return Result<WalletTopUpRequestDto>.Failure(
                new DomainError("Finance.TopUps.ChecklistIncomplete", ErrorKind.Unprocessable));
        }

        var platformAccount = await db.PlatformFinancialAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.PlatformAccountId == topup.PlatformFinancialAccountId, ct);
        if (platformAccount is null)
        {
            return Result<WalletTopUpRequestDto>.Failure(new DomainError("Finance.Accounts.NotFound", ErrorKind.NotFound));
        }

        var txRes = await RunInTransactionAsync(async innerCt =>
        {
            var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
                topup.OwnerAccountId,
                topup.CurrencyCode,
                guard.Value,
                innerCt);
            if (!ensured.IsSuccess) return Result<bool>.Failure(ensured.Error!);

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
                innerCt);

            if (!commitRes.IsSuccess) return Result<bool>.Failure(commitRes.Error!);

            var approveRes = topup.Approve(
                request.RequestVersion,
                guard.Value,
                commitRes.Value!.LedgerCommitId,
                request.ReviewNotes,
                timeProvider.GetUtcNow());
            if (!approveRes.IsSuccess) return Result<bool>.Failure(approveRes.Error!);

            await db.SaveChangesAsync(innerCt);
            return Result<bool>.Success(true);
        }, ct);

        if (!txRes.IsSuccess) return Result<WalletTopUpRequestDto>.Failure(txRes.Error!);
        var dtos = await MapTopUpsAsync([topup], guard.Value, ct);
        await PublishFinanceAccountNotificationAsync(
            topup.OwnerAccountId,
            NotificationSeverities.Success,
            "Finance.TopUpApproved",
            "تمت الموافقة على طلب شحن المحفظة",
            "Wallet Top-Up Request Approved",
            "تمت مراجعة طلب شحن محفظتك وإضافة المبلغ إلى الرصيد المتاح. افتح صفحة المحفظة لعرض التفاصيل.",
            "Your wallet top-up request was approved and credited. Open your wallet page to review details.",
            "TopUp",
            topup.TopupRequestId,
            $"topup-approved:{topup.TopupRequestId:N}",
            ct);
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
        await PublishFinanceAccountNotificationAsync(
            topup.OwnerAccountId,
            NotificationSeverities.Warning,
            "Finance.TopUpRejected",
            "تم رفض طلب شحن المحفظة",
            "Wallet Top-Up Request Declined",
            "تعذر اعتماد طلب شحن المحفظة. افتح صفحة المحفظة لمراجعة سبب الرفض وإعادة التقديم عند الحاجة.",
            "Your wallet top-up request could not be approved. Open your wallet page to review the reason.",
            "TopUp",
            topup.TopupRequestId,
            $"topup-rejected:{topup.TopupRequestId:N}",
            ct);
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

        if (governanceReader is not null)
        {
            var policyErr = await CheckActorFinanceCapabilityAsync(isTopup: false, ct);
            if (policyErr is not null) return Result<PayoutRequestDto>.Failure(policyErr);
        }

        if (verificationEligibilityReader is not null)
        {
            var eligibility = await verificationEligibilityReader.CheckOperationalEligibilityAsync(guard.Value.AccountId, ct);
            if (eligibility.HasExpiredMandatoryDocument)
            {
                return Result<PayoutRequestDto>.Failure(
                    DomainError.Forbidden(VerificationCrossModuleErrorCodes.AccountVerificationDocumentExpired));
            }
        }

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

        if (beneficiary.PayoutEligibleAfterUtc.HasValue && beneficiary.PayoutEligibleAfterUtc.Value > timeProvider.GetUtcNow())
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Accounts.PayoutCoolingOff", ErrorKind.Unprocessable));
        }

        var payoutProvider = await db.FinancialProviders
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProviderId == beneficiary.FinancialProviderId, ct);
        if (payoutProvider is null || !payoutProvider.IsActive
            || (request.PayoutMethod != "AutomatedGateway" && !payoutProvider.SupportsManualPayout))
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Providers.ManualPayoutDisabled", ErrorKind.Unprocessable));
        }

        var activeConfig = await ResolveActiveConfigAsync(beneficiary.FinancialProviderId, beneficiary.CurrencyCode, ct);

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

        var createdRes = await RunInTransactionAsync(async innerCt =>
        {
            var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
                guard.Value.AccountId,
                beneficiary.CurrencyCode,
                guard.Value.ActorUserId,
                innerCt);
            if (!ensured.IsSuccess) return Result<PayoutRequest>.Failure(ensured.Error!);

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
                innerCt);

            if (!holdRes.IsSuccess) return Result<PayoutRequest>.Failure(holdRes.Error!);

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

            if (!created.IsSuccess) return Result<PayoutRequest>.Failure(created.Error!);

            db.PayoutRequests.Add(created.Value!);
            await db.SaveChangesAsync(innerCt);
            return Result<PayoutRequest>.Success(created.Value!);
        }, ct);

        if (!createdRes.IsSuccess) return Result<PayoutRequestDto>.Failure(createdRes.Error!);

        var dtos = await MapPayoutsAsync([createdRes.Value!], currentActorUserId: null, ct);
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

        if (!string.Equals(platAccount.CurrencyCode, payout.CurrencyCode, StringComparison.OrdinalIgnoreCase))
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Accounts.CurrencyMismatch", ErrorKind.Unprocessable));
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

        if (!string.Equals(platAccount.CurrencyCode, payout.CurrencyCode, StringComparison.OrdinalIgnoreCase))
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Accounts.CurrencyMismatch", ErrorKind.Unprocessable));
        }

        if (string.IsNullOrWhiteSpace(request.ExternalPayoutReference))
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Payouts.ExternalReferenceRequired", ErrorKind.Validation));
        }

        var normalizedOutRef = request.ExternalPayoutReference.Trim().ToUpperInvariant();
        var dupOutRef = await db.PayoutRequests
            .AsNoTracking()
            .AnyAsync(p =>
                p.PayoutRequestId != payoutRequestId
                && p.PlatformFinancialAccountId == platAccount.PlatformAccountId
                && p.ExternalPayoutReference != null
                && p.ExternalPayoutReference.Trim().ToUpper() == normalizedOutRef
                && p.PayoutStatus == "Disbursed", ct);
        if (dupOutRef)
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Payouts.DuplicateExternalReference", ErrorKind.Conflict));
        }

        if (!string.IsNullOrWhiteSpace(request.PayoutReceiptAttachmentKey)
            && receiptStorage is not null
            && !request.PayoutReceiptAttachmentKey.Trim().StartsWith("https://", StringComparison.OrdinalIgnoreCase)
            && !request.PayoutReceiptAttachmentKey.Trim().StartsWith("http://", StringComparison.OrdinalIgnoreCase)
            && !receiptStorage.Exists(request.PayoutReceiptAttachmentKey))
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Transfers.ReceiptNotFound", ErrorKind.Validation));
        }

        Result<bool> txRes;
        try
        {
            txRes = await RunInTransactionAsync(async innerCt =>
            {
                var treasurySums = await db.LedgerEntries
                    .AsNoTracking()
                    .Where(e => e.LedgerAccountId == platAccount.LinkedLedgerAccountId)
                    .GroupBy(e => e.EntrySide)
                    .Select(g => new { Side = g.Key, Total = g.Sum(x => x.Amount) })
                    .ToListAsync(innerCt);

                var currentTreasuryBalance = treasurySums.Sum(x => x.Side == "Debit" ? x.Total : -x.Total);
                if (currentTreasuryBalance < payout.NetDisbursementAmount)
                {
                    return Result<bool>.Failure(
                        new DomainError("Finance.Payouts.InsufficientTreasuryBalance", ErrorKind.Unprocessable));
                }

                var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
                    payout.OwnerAccountId,
                    payout.CurrencyCode,
                    guard.Value,
                    innerCt);
                if (!ensured.IsSuccess) return Result<bool>.Failure(ensured.Error!);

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
                        innerCt);
                    if (!feeAccountRes.IsSuccess) return Result<bool>.Failure(feeAccountRes.Error!);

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
                    innerCt);

                if (!settleRes.IsSuccess) return Result<bool>.Failure(settleRes.Error!);

                var res = payout.MarkDisbursed(
                    request.RequestVersion,
                    guard.Value,
                    platAccount.PlatformAccountId,
                    settleRes.Value!.LedgerCommitId,
                    request.ExternalPayoutReference,
                    request.PayoutReceiptAttachmentKey,
                    request.ReviewNotes,
                    timeProvider.GetUtcNow());
                if (!res.IsSuccess) return Result<bool>.Failure(res.Error!);

                await db.SaveChangesAsync(innerCt);
                return Result<bool>.Success(true);
            }, ct);
        }
        catch (DbUpdateException)
        {
            return Result<PayoutRequestDto>.Failure(
                new DomainError("Finance.Payouts.DuplicateExternalReference", ErrorKind.Conflict));
        }

        if (!txRes.IsSuccess) return Result<PayoutRequestDto>.Failure(txRes.Error!);
        var dtos = await MapPayoutsAsync([payout], guard.Value, ct);
        await PublishFinanceAccountNotificationAsync(
            payout.OwnerAccountId,
            NotificationSeverities.Success,
            "Finance.PayoutDisbursed",
            "تم صرف طلب السحب المالي",
            "Payout Request Disbursed",
            "تم تنفيذ التحويل المالي لطلب السحب الخاص بك. افتح صفحة المحفظة لمراجعة الإيصال والمرجع.",
            "Your payout transfer has been completed. Open your wallet page to review the receipt and reference.",
            "Payout",
            payout.PayoutRequestId,
            $"payout-disbursed:{payout.PayoutRequestId:N}",
            ct);
        return Result<PayoutRequestDto>.Success(dtos[0]);
    }

    private async Task PublishFinanceAccountNotificationAsync(
        Guid ownerAccountId,
        string severity,
        string eventCode,
        string titleAr,
        string titleEn,
        string bodyAr,
        string bodyEn,
        string entityType,
        Guid entityId,
        string dedupeKey,
        CancellationToken ct)
    {
        if (notifications is null) return;
        var summaries = await accountDisplayReader.GetAccountSummariesAsync([ownerAccountId], ct);
        var roleLabel = summaries.GetValueOrDefault(ownerAccountId)?.RoleLabel ?? string.Empty;
        var isPartner = roleLabel.Contains("Partner", StringComparison.OrdinalIgnoreCase)
                        || roleLabel.Contains("Driver", StringComparison.OrdinalIgnoreCase);

        await notifications.PublishAsync(new NotificationPublishRequest(
            PortalScope: isPartner ? NotificationPortalScopes.PartnerWeb : NotificationPortalScopes.ShipperWeb,
            RecipientAccountId: ownerAccountId,
            RecipientStaffId: null,
            TargetStaffRole: null,
            Category: NotificationCategories.Finance,
            Severity: severity,
            EventCode: eventCode,
            TitleAr: titleAr,
            TitleEn: titleEn,
            BodyAr: bodyAr,
            BodyEn: bodyEn,
            ActionRoute: "/wallet",
            EntityType: entityType,
            EntityId: entityId,
            DedupeKey: dedupeKey), ct);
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

        if (string.IsNullOrWhiteSpace(request.ReviewNotes))
        {
            return Result<PayoutRequestDto>.Failure(new DomainError("Finance.Wallets.ReasonRequired", ErrorKind.Validation));
        }

        var txRes = await RunInTransactionAsync(async innerCt =>
        {
            var ensured = await ledgerService.EnsureWalletWithLedgerAccountAsync(
                payout.OwnerAccountId,
                payout.CurrencyCode,
                guard.Value,
                innerCt);
            if (!ensured.IsSuccess) return Result<bool>.Failure(ensured.Error!);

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
                innerCt);

            if (!releaseCommitRes.IsSuccess) return Result<bool>.Failure(releaseCommitRes.Error!);

            var transition = isFailure
                ? payout.MarkFailed(request.RequestVersion, guard.Value, releaseCommitRes.Value!.LedgerCommitId, request.ReviewNotes, timeProvider.GetUtcNow())
                : payout.Reject(request.RequestVersion, guard.Value, releaseCommitRes.Value!.LedgerCommitId, request.ReviewNotes, timeProvider.GetUtcNow());

            if (!transition.IsSuccess) return Result<bool>.Failure(transition.Error!);

            await db.SaveChangesAsync(innerCt);
            return Result<bool>.Success(true);
        }, ct);

        if (!txRes.IsSuccess) return Result<PayoutRequestDto>.Failure(txRes.Error!);
        var dtos = await MapPayoutsAsync([payout], guard.Value, ct);
        return Result<PayoutRequestDto>.Success(dtos[0]);
    }

    private async Task<Domain.Providers.FinancialProviderConfiguration?> ResolveActiveConfigAsync(
        Guid providerId,
        string currencyCode,
        CancellationToken ct)
    {
        var candidates = await db.FinancialProviderConfigurations
            .AsNoTracking()
            .Where(c => c.FinancialProviderId == providerId && c.IsCurrent && c.IsActive)
            .ToListAsync(ct);

        return candidates.FirstOrDefault(c => string.Equals(c.CurrencyCode, currencyCode, StringComparison.OrdinalIgnoreCase))
            ?? candidates.FirstOrDefault(c => c.CurrencyCode is null);
    }

    private async Task<DomainError?> CheckActorFinanceCapabilityAsync(bool isTopup, CancellationToken ct)
    {
        string? roleCode;
        if (actor.IsInRole(HamoolaActorRoles.IndependentDriver))
        {
            roleCode = "IndependentDriver";
        }
        else if (actor.IsInRole(HamoolaActorRoles.PartnerDispatcher))
        {
            roleCode = "TransportPartner";
        }
        else if (actor.IsInRole(HamoolaActorRoles.ShipperOwner))
        {
            var acctType = actor.AccountType?.Trim();
            roleCode = string.Equals(acctType, "SHIPPER_INDIVIDUAL", StringComparison.OrdinalIgnoreCase)
                || string.Equals(acctType, "Individual", StringComparison.OrdinalIgnoreCase)
                || string.Equals(acctType, "IndividualShipper", StringComparison.OrdinalIgnoreCase)
                ? "IndividualShipper"
                : "CommercialShipper";
        }
        else
        {
            roleCode = null;
        }
        if (roleCode is null) return null;

        var gov = await governanceReader!.GetPublishingContextAsync(ct);
        var policy = gov.ActorPolicies.FirstOrDefault(a => a.ActorRoleCode == roleCode);
        if (policy is null) return null;
        if (!policy.IsActive)
        {
            return new DomainError("Finance.Access.ActorPolicyDisabled", ErrorKind.Forbidden);
        }
        if (isTopup && !policy.CanTopupWallet)
        {
            return new DomainError("Finance.TopUps.DisabledByPolicy", ErrorKind.Forbidden);
        }
        if (!isTopup && !policy.CanWithdrawPayout)
        {
            return new DomainError("Finance.Payouts.DisabledByPolicy", ErrorKind.Forbidden);
        }
        return null;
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
        var walletIds = items.Select(i => i.WalletId).Distinct().ToList();
        var platIds = items.Select(i => i.PlatformFinancialAccountId).Distinct().ToList();
        var providerIds = items.Select(i => i.FinancialProviderId).Distinct().ToList();
        var userAccIds = items.Where(i => i.UserFinancialAccountId.HasValue).Select(i => i.UserFinancialAccountId!.Value).Distinct().ToList();

        var owners = await accountDisplayReader.GetAccountSummariesAsync(ownerIds, ct);
        var wallets = await db.Wallets.AsNoTracking().Where(w => walletIds.Contains(w.WalletId)).ToDictionaryAsync(w => w.WalletId, ct);
        var plats = await db.PlatformFinancialAccounts.AsNoTracking().Where(p => platIds.Contains(p.PlatformAccountId)).ToDictionaryAsync(p => p.PlatformAccountId, ct);
        var providers = await db.FinancialProviders.AsNoTracking().Where(p => providerIds.Contains(p.ProviderId)).ToDictionaryAsync(p => p.ProviderId, ct);
        var userAccs = userAccIds.Count == 0
            ? []
            : await db.UserFinancialAccounts.AsNoTracking().Where(u => userAccIds.Contains(u.UserFinancialAccountId)).ToDictionaryAsync(u => u.UserFinancialAccountId, ct);

        return items.Select(t =>
        {
            owners.TryGetValue(t.OwnerAccountId, out var owner);
            wallets.TryGetValue(t.WalletId, out var wallet);
            plats.TryGetValue(t.PlatformFinancialAccountId, out var plat);
            providers.TryGetValue(t.FinancialProviderId, out var prov);
            var userAcc = t.UserFinancialAccountId.HasValue ? userAccs.GetValueOrDefault(t.UserFinancialAccountId.Value) : null;
            var previewUrl = !string.IsNullOrWhiteSpace(t.ReceiptAttachmentKey) && receiptStorage is not null && receiptStorage.Exists(t.ReceiptAttachmentKey)
                ? $"/api/v1/finance/topups/{t.TopupRequestId}/receipt"
                : null;

            return new WalletTopUpRequestDto(
                t.TopupRequestId,
                $"TOP-{t.TopupRequestId.ToString("N")[^6..].ToUpperInvariant()}",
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
                previewUrl,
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
                t.UpdatedAtUtc,
                wallet?.AvailableBalance ?? 0m,
                wallet?.HeldBalance ?? 0m);
        }).ToList();
    }

    private async Task<IReadOnlyList<PayoutRequestDto>> MapPayoutsAsync(
        IReadOnlyList<PayoutRequest> items,
        Guid? currentActorUserId,
        CancellationToken ct)
    {
        if (items.Count == 0) return [];
        var ownerIds = items.Select(i => i.OwnerAccountId).Distinct().ToList();
        var walletIds = items.Select(i => i.WalletId).Distinct().ToList();
        var userAccIds = items.Select(i => i.UserFinancialAccountId).Distinct().ToList();
        var platIds = items.Where(i => i.PlatformFinancialAccountId.HasValue).Select(i => i.PlatformFinancialAccountId!.Value).Distinct().ToList();
        var providerIds = items.Select(i => i.FinancialProviderId).Distinct().ToList();

        var owners = await accountDisplayReader.GetAccountSummariesAsync(ownerIds, ct);
        var wallets = await db.Wallets.AsNoTracking().Where(w => walletIds.Contains(w.WalletId)).ToDictionaryAsync(w => w.WalletId, ct);
        var userAccs = await db.UserFinancialAccounts.AsNoTracking().Where(u => userAccIds.Contains(u.UserFinancialAccountId)).ToDictionaryAsync(u => u.UserFinancialAccountId, ct);
        var plats = platIds.Count == 0
            ? []
            : await db.PlatformFinancialAccounts.AsNoTracking().Where(p => platIds.Contains(p.PlatformAccountId)).ToDictionaryAsync(p => p.PlatformAccountId, ct);
        var providers = await db.FinancialProviders.AsNoTracking().Where(p => providerIds.Contains(p.ProviderId)).ToDictionaryAsync(p => p.ProviderId, ct);

        return items.Select(p =>
        {
            owners.TryGetValue(p.OwnerAccountId, out var owner);
            wallets.TryGetValue(p.WalletId, out var wallet);
            userAccs.TryGetValue(p.UserFinancialAccountId, out var userAcc);
            var plat = p.PlatformFinancialAccountId.HasValue ? plats.GetValueOrDefault(p.PlatformFinancialAccountId.Value) : null;
            providers.TryGetValue(p.FinancialProviderId, out var prov);

            string? voucherPreviewUrl = null;
            if (!string.IsNullOrWhiteSpace(p.PayoutReceiptAttachmentKey))
            {
                var rawKey = p.PayoutReceiptAttachmentKey.Trim();
                if (rawKey.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
                    || rawKey.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
                {
                    voucherPreviewUrl = rawKey;
                }
                else if (receiptStorage is not null && receiptStorage.Exists(rawKey))
                {
                    voucherPreviewUrl = $"/api/v1/finance/payouts/{p.PayoutRequestId}/receipt";
                }
            }

            return new PayoutRequestDto(
                p.PayoutRequestId,
                $"PAY-{p.PayoutRequestId.ToString("N")[^6..].ToUpperInvariant()}",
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
                voucherPreviewUrl,
                p.ReviewedByFinanceAdminUserId,
                p.ReviewedAtUtc,
                p.ReviewNotes,
                p.DisbursedAtUtc,
                currentActorUserId.HasValue && (p.RequestedByActorUserId == currentActorUserId.Value || (actor.AccountId.HasValue && p.OwnerAccountId == actor.AccountId.Value)),
                p.RequestVersion,
                p.CreatedAtUtc,
                p.UpdatedAtUtc,
                wallet?.AvailableBalance ?? 0m,
                wallet?.HeldBalance ?? 0m);
        }).ToList();
    }
}
