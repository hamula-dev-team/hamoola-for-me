using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.Escrow;

/// <summary>
/// SuperAdmin financial disposition operation mapped to <c>finance.escrow_disposition_operations</c>.
/// Enforces <c>UNIQUE(source_decision_type, source_decision_id)</c> and links directly to Ledger <c>EscrowDisposition</c>.
/// </summary>
public sealed class EscrowDispositionOperation
{
    public static readonly HashSet<string> AllowedSourceTypes = new(StringComparer.Ordinal)
    {
        "LoadReversalRequest",
        "LoadDispute",
        "AwardValidityReview",
    };

    public static readonly HashSet<string> AllowedDispositionTypes = new(StringComparer.Ordinal)
    {
        "NoFinancialImpact",
        "FullRefundToOwner",
        "FullReleaseToProvider",
        "SplitSettlement",
    };

    private readonly List<EscrowDispositionAllocation> _allocations = [];

    private EscrowDispositionOperation() { }

    public Guid DispositionOperationId { get; private set; }
    public Guid EscrowOperationId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid LoadAwardId { get; private set; }
    public string SourceDecisionType { get; private set; } = null!;
    public Guid SourceDecisionId { get; private set; }
    public string DispositionType { get; private set; } = null!;
    public string DispositionStatus { get; private set; } = "Pending";

    public string CurrencyCode { get; private set; } = null!;
    public decimal TotalEscrowAmount { get; private set; }
    public decimal OwnerRefundAmount { get; private set; }
    public decimal ProviderPayoutAmount { get; private set; }
    public decimal PlatformFeeRetainedAmount { get; private set; }

    public Guid? LedgerCommitId { get; private set; }
    public Guid? CompensationSagaId { get; private set; }
    public Guid DecidedBySuperAdminUserId { get; private set; }
    public string DecisionNotes { get; private set; } = null!;
    public int AttemptCount { get; private set; }
    public DateTimeOffset? CompletedAtUtc { get; private set; }
    public int ConcurrencyVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public IReadOnlyList<EscrowDispositionAllocation> Allocations => _allocations;

    public static Result<EscrowDispositionOperation> Create(
        Guid escrowOperationId,
        Guid loadId,
        Guid loadAwardId,
        string sourceDecisionType,
        Guid sourceDecisionId,
        string dispositionType,
        string currencyCode,
        decimal totalEscrowAmount,
        decimal ownerRefundAmount,
        decimal providerPayoutAmount,
        decimal platformFeeRetainedAmount,
        Guid decidedBySuperAdminUserId,
        string decisionNotes,
        DateTimeOffset nowUtc)
    {
        var source = sourceDecisionType.Trim();
        if (!AllowedSourceTypes.Contains(source))
        {
            return Result<EscrowDispositionOperation>.Failure(
                new DomainError("Finance.Escrow.InvalidDispositionSource", ErrorKind.Validation));
        }

        var type = dispositionType.Trim();
        if (!AllowedDispositionTypes.Contains(type))
        {
            return Result<EscrowDispositionOperation>.Failure(
                new DomainError("Finance.Escrow.InvalidDispositionType", ErrorKind.Validation));
        }

        var currency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (currency is null)
        {
            return Result<EscrowDispositionOperation>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(decisionNotes))
        {
            return Result<EscrowDispositionOperation>.Failure(
                new DomainError("Finance.Escrow.DecisionNotesRequired", ErrorKind.Validation));
        }

        var total = decimal.Round(totalEscrowAmount, 4, MidpointRounding.AwayFromZero);
        var refund = decimal.Round(ownerRefundAmount, 4, MidpointRounding.AwayFromZero);
        var payout = decimal.Round(providerPayoutAmount, 4, MidpointRounding.AwayFromZero);
        var fee = decimal.Round(platformFeeRetainedAmount, 4, MidpointRounding.AwayFromZero);

        if (total <= 0m || refund < 0m || payout < 0m || fee < 0m || (refund + payout + fee) > total)
        {
            return Result<EscrowDispositionOperation>.Failure(
                new DomainError("Finance.Escrow.InvalidDispositionAmounts", ErrorKind.Unprocessable));
        }

        return Result<EscrowDispositionOperation>.Success(new EscrowDispositionOperation
        {
            DispositionOperationId = Guid.CreateVersion7(),
            EscrowOperationId = escrowOperationId,
            LoadId = loadId,
            LoadAwardId = loadAwardId,
            SourceDecisionType = source,
            SourceDecisionId = sourceDecisionId,
            DispositionType = type,
            DispositionStatus = "Pending",
            CurrencyCode = currency,
            TotalEscrowAmount = total,
            OwnerRefundAmount = refund,
            ProviderPayoutAmount = payout,
            PlatformFeeRetainedAmount = fee,
            DecidedBySuperAdminUserId = decidedBySuperAdminUserId,
            DecisionNotes = decisionNotes.Trim(),
            AttemptCount = 0,
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public void AddAllocation(
        string beneficiaryRole,
        Guid? beneficiaryAccountId,
        Guid? walletId,
        decimal amount,
        DateTimeOffset nowUtc)
    {
        if (amount <= 0m) return;
        _allocations.Add(EscrowDispositionAllocation.Create(
            DispositionOperationId,
            beneficiaryRole,
            beneficiaryAccountId,
            walletId,
            amount,
            CurrencyCode,
            nowUtc));
    }

    public void MarkCompleted(Guid? ledgerCommitId, DateTimeOffset nowUtc)
    {
        DispositionStatus = "Completed";
        LedgerCommitId = ledgerCommitId;
        AttemptCount++;
        CompletedAtUtc = nowUtc;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }
}

/// <summary>Per-beneficiary allocation row mapped to <c>finance.escrow_disposition_allocations</c>.</summary>
public sealed class EscrowDispositionAllocation
{
    private EscrowDispositionAllocation() { }

    public Guid AllocationId { get; private set; }
    public Guid DispositionOperationId { get; private set; }
    public string BeneficiaryRole { get; private set; } = null!;
    public Guid? BeneficiaryAccountId { get; private set; }
    public Guid? WalletId { get; private set; }
    public decimal AllocatedAmount { get; private set; }
    public string CurrencyCode { get; private set; } = null!;
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static EscrowDispositionAllocation Create(
        Guid dispositionOperationId,
        string beneficiaryRole,
        Guid? beneficiaryAccountId,
        Guid? walletId,
        decimal allocatedAmount,
        string currencyCode,
        DateTimeOffset nowUtc)
        => new()
        {
            AllocationId = Guid.CreateVersion7(),
            DispositionOperationId = dispositionOperationId,
            BeneficiaryRole = beneficiaryRole.Trim(),
            BeneficiaryAccountId = beneficiaryAccountId,
            WalletId = walletId,
            AllocatedAmount = decimal.Round(allocatedAmount, 4, MidpointRounding.AwayFromZero),
            CurrencyCode = currencyCode.Trim().ToUpperInvariant(),
            CreatedAtUtc = nowUtc,
        };
}
