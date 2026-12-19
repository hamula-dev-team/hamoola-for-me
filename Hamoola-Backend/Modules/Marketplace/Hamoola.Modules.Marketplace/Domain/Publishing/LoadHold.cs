using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Marketplace.Domain.Publishing;

/// <summary>
/// Concurrent operational, financial, or CR-compliance hold mapped to <c>marketplace.load_holds</c>.
/// Multiple active holds across distinct categories/reasons coexist independently without overwriting each other.
/// </summary>
public sealed class LoadHold
{
    private LoadHold() { }

    public Guid HoldId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid? PublishingCycleId { get; private set; }
    public string HoldCategory { get; private set; } = null!;
    public string ReasonCode { get; private set; } = null!;
    public string ReasonNotes { get; private set; } = null!;
    public string SourceSystem { get; private set; } = "Administration";
    public string? ExternalReferenceId { get; private set; }
    public bool IsActive { get; private set; } = true;
    public Guid PlacedByActorUserId { get; private set; }
    public string PlacedByRole { get; private set; } = null!;
    public DateTimeOffset PlacedAtUtc { get; private set; }
    public Guid? LiftedByActorUserId { get; private set; }
    public string? LiftedByRole { get; private set; }
    public DateTimeOffset? LiftedAtUtc { get; private set; }
    public string? LiftNotes { get; private set; }
    public int ConcurrencyVersion { get; private set; } = 1;

    public static Result<LoadHold> Place(
        Guid loadId,
        Guid? publishingCycleId,
        string holdCategory,
        string reasonCode,
        string reasonNotes,
        string sourceSystem,
        Guid placedByActorUserId,
        string placedByRole,
        DateTimeOffset nowUtc,
        string? externalReferenceId = null)
    {
        var category = holdCategory.Trim();
        if (category is not ("Operational" or "Financial" or "Compliance_CR"))
        {
            return Result<LoadHold>.Failure(
                new DomainError("Marketplace.Holds.InvalidCategory", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(reasonCode) || string.IsNullOrWhiteSpace(reasonNotes))
        {
            return Result<LoadHold>.Failure(
                new DomainError("Marketplace.Holds.ReasonRequired", ErrorKind.Validation));
        }

        return Result<LoadHold>.Success(new LoadHold
        {
            HoldId = Guid.CreateVersion7(),
            LoadId = loadId,
            PublishingCycleId = publishingCycleId,
            HoldCategory = category,
            ReasonCode = reasonCode.Trim(),
            ReasonNotes = reasonNotes.Trim(),
            SourceSystem = sourceSystem.Trim(),
            ExternalReferenceId = string.IsNullOrWhiteSpace(externalReferenceId) ? null : externalReferenceId.Trim(),
            IsActive = true,
            PlacedByActorUserId = placedByActorUserId,
            PlacedByRole = placedByRole.Trim(),
            PlacedAtUtc = nowUtc,
            ConcurrencyVersion = 1,
        });
    }

    public Result Lift(
        int expectedVersion,
        Guid liftedByActorUserId,
        string liftedByRole,
        string liftNotes,
        DateTimeOffset nowUtc)
    {
        if (!IsActive)
        {
            return Result.Failure(
                new DomainError("Marketplace.Holds.AlreadyLifted", ErrorKind.Conflict));
        }

        if (ConcurrencyVersion != expectedVersion)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(liftNotes))
        {
            return Result.Failure(
                new DomainError("Marketplace.Holds.LiftNotesRequired", ErrorKind.Validation));
        }

        IsActive = false;
        LiftedByActorUserId = liftedByActorUserId;
        LiftedByRole = liftedByRole.Trim();
        LiftedAtUtc = nowUtc;
        LiftNotes = liftNotes.Trim();
        ConcurrencyVersion++;

        return Result.Success();
    }
}
