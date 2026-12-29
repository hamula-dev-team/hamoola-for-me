using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Finance.Domain.Wallets;

/// <summary>
/// Operational wallet balance projection mapped to <c>finance.wallets</c> (17 columns).
/// Authoritative balance truth always resides in append-only <c>finance.ledger_entries</c>.
/// </summary>
public sealed class Wallet
{
    private Wallet() { }

    public Guid WalletId { get; private set; }
    public Guid OwnerAccountId { get; private set; }
    public string CurrencyCode { get; private set; } = null!;
    public decimal AvailableBalance { get; private set; }
    public decimal HeldBalance { get; private set; }
    public decimal SecurityDepositBalance { get; private set; }
    public decimal SecurityDepositLockedAmount { get; private set; }
    /// <summary>
    /// DEPRECATED (R1 Option C): legacy mixed shortfall field retained temporarily under Expand-then-Contract.
    /// Replenishment window truth moves to <see cref="ReplenishmentStartedAtUtc"/>/<see cref="ReplenishmentDueAtUtc"/>
    /// and uncovered claims remain on <c>finance.security_deposit_cases.shortfall_amount</c>.
    /// Existing read/write paths stay intact until T2/T3 switch consumers.
    /// </summary>
    public decimal SecurityDepositShortfallAmount { get; private set; }
    public DateTimeOffset? ReplenishmentStartedAtUtc { get; private set; }
    public DateTimeOffset? ReplenishmentDueAtUtc { get; private set; }
    public decimal SecurityDepositFreeBalance => SecurityDepositBalance - SecurityDepositLockedAmount;
    public string WalletStatus { get; private set; } = "Active";

    public DateTimeOffset? FrozenAtUtc { get; private set; }
    public Guid? FrozenByActorUserId { get; private set; }
    public string? FreezeReason { get; private set; }
    public DateTimeOffset? ClosedAtUtc { get; private set; }
    public Guid? ClosedByActorUserId { get; private set; }
    public string? CloseReason { get; private set; }

    public long LastAppliedLedgerSequence { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public int ConcurrencyVersion { get; private set; } = 1;
    public DateTimeOffset BalanceUpdatedAtUtc { get; private set; }

    public static Result<Wallet> CreateActive(
        Guid ownerAccountId,
        string currencyCode,
        DateTimeOffset nowUtc)
    {
        var normalized = NormalizeCurrencyCode(currencyCode);
        if (normalized is null)
        {
            return Result<Wallet>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        return Result<Wallet>.Success(new Wallet
        {
            WalletId = Guid.CreateVersion7(),
            OwnerAccountId = ownerAccountId,
            CurrencyCode = normalized,
            AvailableBalance = 0m,
            HeldBalance = 0m,
            SecurityDepositBalance = 0m,
            SecurityDepositLockedAmount = 0m,
            SecurityDepositShortfallAmount = 0m,
            WalletStatus = "Active",
            LastAppliedLedgerSequence = 0,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            ConcurrencyVersion = 1,
            BalanceUpdatedAtUtc = nowUtc,
        });
    }

    /// <summary>
    /// Applies a single ledger entry delta to the specified balance bucket (<c>Available</c> or <c>Held</c>).
    /// For liability/wallet normal-credit accounts, <c>Credit</c> increases balance and <c>Debit</c> decreases it.
    /// </summary>
    public Result ApplyLedgerDelta(
        string balanceBucket,
        string entrySide,
        decimal amount,
        long ledgerSequence,
        DateTimeOffset nowUtc,
        bool allowDebitWhenFrozen = false)
    {
        if (amount <= 0m)
        {
            return Result.Failure(
                new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        if (WalletStatus == "Closed")
        {
            return Result.Failure(
                new DomainError("Finance.Wallets.AlreadyClosed", ErrorKind.Conflict));
        }

        if (WalletStatus == "Frozen" && entrySide == "Debit" && !allowDebitWhenFrozen)
        {
            return Result.Failure(
                new DomainError("Finance.Wallets.FrozenForDebit", ErrorKind.Conflict));
        }

        var delta = entrySide switch
        {
            "Credit" => amount,
            "Debit" => -amount,
            _ => 0m,
        };

        if (delta == 0m)
        {
            return Result.Failure(
                new DomainError("Finance.Ledger.InvalidBucketOrSide", ErrorKind.Validation));
        }

        if (balanceBucket == "Available")
        {
            var next = AvailableBalance + delta;
            if (next < 0m)
            {
                return Result.Failure(
                    new DomainError("Finance.Wallets.InsufficientAvailableBalance", ErrorKind.Unprocessable));
            }
            AvailableBalance = next;
        }
        else if (balanceBucket == "Held")
        {
            var next = HeldBalance + delta;
            if (next < 0m)
            {
                return Result.Failure(
                    new DomainError("Finance.Wallets.InsufficientHeldBalance", ErrorKind.Unprocessable));
            }
            HeldBalance = next;
        }
        else if (balanceBucket == "SecurityDeposit")
        {
            var next = SecurityDepositBalance + delta;
            if (next < 0m)
            {
                return Result.Failure(
                    new DomainError("Finance.Wallets.InsufficientSecurityDepositBalance", ErrorKind.Unprocessable));
            }
            if (entrySide == "Debit" && next < SecurityDepositLockedAmount)
            {
                return Result.Failure(
                    new DomainError("Finance.Wallets.SecurityDepositLocked", ErrorKind.Unprocessable));
            }
            SecurityDepositBalance = next;
        }
        else
        {
            return Result.Failure(
                new DomainError("Finance.Ledger.InvalidBucketOrSide", ErrorKind.Validation));
        }

        if (ledgerSequence > LastAppliedLedgerSequence)
        {
            LastAppliedLedgerSequence = ledgerSequence;
        }

        BalanceUpdatedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    public Result LockSecurityDepositForCase(decimal amount, DateTimeOffset nowUtc)
    {
        if (amount <= 0m)
        {
            return Result.Failure(new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        if (WalletStatus == "Closed")
        {
            return Result.Failure(new DomainError("Finance.Wallets.AlreadyClosed", ErrorKind.Conflict));
        }

        if (SecurityDepositFreeBalance < amount)
        {
            return Result.Failure(new DomainError("Finance.Wallets.InsufficientSecurityDepositBalance", ErrorKind.Unprocessable));
        }

        SecurityDepositLockedAmount += amount;
        BalanceUpdatedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    public Result ReleaseSecurityDepositLock(decimal amount, DateTimeOffset nowUtc)
    {
        if (amount <= 0m)
        {
            return Result.Failure(new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        if (SecurityDepositLockedAmount < amount)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidLockRelease", ErrorKind.Conflict));
        }

        SecurityDepositLockedAmount -= amount;
        BalanceUpdatedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    public Result RecordSecurityDepositShortfall(decimal amount, DateTimeOffset nowUtc)
    {
        if (amount <= 0m)
        {
            return Result.Failure(new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        SecurityDepositShortfallAmount += amount;
        BalanceUpdatedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    public void ReduceSecurityDepositShortfall(decimal amount, DateTimeOffset nowUtc)
    {
        if (amount <= 0m || SecurityDepositShortfallAmount <= 0m) return;
        SecurityDepositShortfallAmount = Math.Max(0m, SecurityDepositShortfallAmount - amount);
        BalanceUpdatedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
    }

    /// <summary>
    /// Starts a single active wallet-level replenishment grace window if none is currently recorded.
    /// Never extends or overwrites an existing active or expired window (Option C).
    /// </summary>
    public bool StartReplenishmentWindowIfInactive(int graceHours, DateTimeOffset nowUtc)
    {
        if (ReplenishmentStartedAtUtc.HasValue || ReplenishmentDueAtUtc.HasValue)
        {
            return false;
        }

        ReplenishmentStartedAtUtc = nowUtc;
        ReplenishmentDueAtUtc = nowUtc.AddHours(Math.Max(0, graceHours));
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return true;
    }

    /// <summary>
    /// Clears the wallet-level replenishment window once the required minimum is met or waived.
    /// Does not affect historical uncovered claims on <c>finance.security_deposit_cases</c>.
    /// </summary>
    public bool ClearReplenishmentWindow(DateTimeOffset nowUtc)
    {
        if (!ReplenishmentStartedAtUtc.HasValue && !ReplenishmentDueAtUtc.HasValue)
        {
            return false;
        }

        ReplenishmentStartedAtUtc = null;
        ReplenishmentDueAtUtc = null;
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return true;
    }

    public Result Freeze(
        int expectedConcurrencyVersion,
        Guid actorUserId,
        string reason,
        DateTimeOffset nowUtc)
    {
        if (ConcurrencyVersion != expectedConcurrencyVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (WalletStatus == "Closed")
        {
            return Result.Failure(new DomainError("Finance.Wallets.AlreadyClosed", ErrorKind.Conflict));
        }

        if (WalletStatus == "Frozen")
        {
            return Result.Failure(new DomainError("Finance.Wallets.AlreadyFrozen", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reason))
        {
            return Result.Failure(new DomainError("Finance.Wallets.ReasonRequired", ErrorKind.Validation));
        }

        WalletStatus = "Frozen";
        FrozenAtUtc = nowUtc;
        FrozenByActorUserId = actorUserId;
        FreezeReason = reason.Trim();
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    public Result Unfreeze(
        int expectedConcurrencyVersion,
        string reason,
        DateTimeOffset nowUtc)
    {
        if (ConcurrencyVersion != expectedConcurrencyVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (WalletStatus == "Closed")
        {
            return Result.Failure(new DomainError("Finance.Wallets.AlreadyClosed", ErrorKind.Conflict));
        }

        if (WalletStatus != "Frozen")
        {
            return Result.Failure(new DomainError("Finance.Wallets.NotFrozen", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reason))
        {
            return Result.Failure(new DomainError("Finance.Wallets.ReasonRequired", ErrorKind.Validation));
        }

        WalletStatus = "Active";
        FrozenAtUtc = null;
        FrozenByActorUserId = null;
        FreezeReason = null;
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    public Result Close(
        int expectedConcurrencyVersion,
        Guid actorUserId,
        string reason,
        DateTimeOffset nowUtc)
    {
        if (ConcurrencyVersion != expectedConcurrencyVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (WalletStatus == "Closed")
        {
            return Result.Failure(new DomainError("Finance.Wallets.AlreadyClosed", ErrorKind.Conflict));
        }

        if (AvailableBalance > 0m || HeldBalance > 0m || SecurityDepositBalance > 0m || SecurityDepositLockedAmount > 0m || SecurityDepositShortfallAmount > 0m)
        {
            return Result.Failure(
                new DomainError("Finance.Wallets.CannotCloseWithNonZeroBalance", ErrorKind.Unprocessable));
        }

        if (string.IsNullOrWhiteSpace(reason))
        {
            return Result.Failure(new DomainError("Finance.Wallets.ReasonRequired", ErrorKind.Validation));
        }

        WalletStatus = "Closed";
        ClosedAtUtc = nowUtc;
        ClosedByActorUserId = actorUserId;
        CloseReason = reason.Trim();
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    public static string? NormalizeCurrencyCode(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var code = raw.Trim().ToUpperInvariant();
        return code.Length == 3 && code.All(ch => ch is >= 'A' and <= 'Z')
            ? code
            : null;
    }
}
