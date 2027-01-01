using System.Text.Encodings.Web;
using System.Text.Json;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Marketplace.Domain.Publishing;

/// <summary>
/// Competitive OpenBidding offer mapped to <c>marketplace.bids</c> with <see cref="BidVersion"/>
/// optimistic concurrency and strict bidder-type vehicle constraints.
/// </summary>
public sealed class Bid
{
    private static readonly JsonSerializerOptions SnapshotJsonOptions = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    private Bid() { }

    public Guid BidId { get; private set; }
    public Guid PublishingCycleId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid BidderAccountId { get; private set; }
    public Guid SubmittedByActorUserId { get; private set; }
    public string BidderType { get; private set; } = null!;
    public string SubmittedInPhase { get; private set; } = null!;
    public bool IsNetworkMemberAtSubmission { get; private set; }

    public string BidStatus { get; private set; } = "Pending";
    public int BidVersion { get; private set; } = 1;
    public decimal OfferedAmount { get; private set; }
    public string LoadCurrency { get; private set; } = null!;

    public Guid? ProposedVehicleId { get; private set; }
    public Guid? ProposedTruckTypeId { get; private set; }
    public Guid? ProposedBodyTypeId { get; private set; }
    public Guid? ProposedTrailerTypeId { get; private set; }
    public string? ProposedVehicleSummary { get; private set; }
    public string? DriverNotes { get; private set; }

    public bool IsEdited { get; private set; }
    public DateTimeOffset? LastRevisedAtUtc { get; private set; }
    public DateTimeOffset? WithdrawnAtUtc { get; private set; }
    public string? WithdrawalReason { get; private set; }
    public DateTimeOffset? DecidedAtUtc { get; private set; }
    public Guid? DecidedByActorUserId { get; private set; }
    public string? ModerationReason { get; private set; }
    public string? IdempotencyKey { get; private set; }
    public bool DisclosureAcknowledged { get; private set; }
    public DateTimeOffset? DisclosureAcknowledgedAtUtc { get; private set; }
    public string? DisclosureSnapshotHash { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<Bid> Submit(
        Guid publishingCycleId,
        Guid loadId,
        Guid bidderAccountId,
        Guid submittedByActorUserId,
        string bidderType,
        string submittedInPhase,
        bool isNetworkMemberAtSubmission,
        decimal offeredAmount,
        string loadCurrency,
        Guid? proposedVehicleId,
        Guid? proposedTruckTypeId,
        Guid? proposedBodyTypeId,
        Guid? proposedTrailerTypeId,
        string? proposedVehicleSummary,
        string? driverNotes,
        string? idempotencyKey,
        DateTimeOffset nowUtc,
        bool disclosureAcknowledged = false,
        string? disclosureSnapshotHash = null)
    {
        var type = bidderType.Trim();
        if (type is not ("IndependentDriver" or "TransportPartner"))
        {
            return Result<Bid>.Failure(
                new DomainError("Marketplace.Bids.InvalidBidderType", ErrorKind.Validation));
        }

        var phase = submittedInPhase.Trim();
        if (phase is not ("PrivateNetwork" or "OpenMarketplace"))
        {
            return Result<Bid>.Failure(
                new DomainError("Marketplace.Bids.InvalidPhase", ErrorKind.Validation));
        }

        if (offeredAmount <= 0m)
        {
            return Result<Bid>.Failure(
                new DomainError("Marketplace.Bids.AmountMustBePositive", ErrorKind.Unprocessable));
        }

        if (type == "IndependentDriver" && proposedVehicleId is null)
        {
            return Result<Bid>.Failure(
                new DomainError("Marketplace.Bids.VehicleRequiredForDriver", ErrorKind.Unprocessable));
        }

        if (type == "TransportPartner" && proposedVehicleId is not null)
        {
            return Result<Bid>.Failure(
                new DomainError("Marketplace.Bids.VehicleForbiddenForPartner", ErrorKind.Unprocessable));
        }

        var normalizedDisclosureHash = disclosureAcknowledged ? TrimOrNull(disclosureSnapshotHash) : null;
        if (disclosureAcknowledged && normalizedDisclosureHash is null)
        {
            return Result<Bid>.Failure(
                new DomainError("Marketplace.Disclosure.SnapshotHashRequired", ErrorKind.Unprocessable));
        }

        return Result<Bid>.Success(new Bid
        {
            BidId = Guid.CreateVersion7(),
            PublishingCycleId = publishingCycleId,
            LoadId = loadId,
            BidderAccountId = bidderAccountId,
            SubmittedByActorUserId = submittedByActorUserId,
            BidderType = type,
            SubmittedInPhase = phase,
            IsNetworkMemberAtSubmission = isNetworkMemberAtSubmission,
            BidStatus = "Pending",
            BidVersion = 1,
            OfferedAmount = decimal.Round(offeredAmount, 2, MidpointRounding.AwayFromZero),
            LoadCurrency = loadCurrency.Trim().ToUpperInvariant(),
            ProposedVehicleId = proposedVehicleId,
            ProposedTruckTypeId = proposedTruckTypeId,
            ProposedBodyTypeId = proposedBodyTypeId,
            ProposedTrailerTypeId = proposedTrailerTypeId,
            ProposedVehicleSummary = TrimOrNull(proposedVehicleSummary),
            DriverNotes = TrimOrNull(driverNotes),
            IsEdited = false,
            IdempotencyKey = TrimOrNull(idempotencyKey),
            DisclosureAcknowledged = disclosureAcknowledged,
            DisclosureAcknowledgedAtUtc = disclosureAcknowledged ? nowUtc : null,
            DisclosureSnapshotHash = normalizedDisclosureHash,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public Result<BidRevisionHistory> Revise(
        int expectedBidVersion,
        int nextRevisionNumber,
        decimal newOfferedAmount,
        Guid? newProposedTruckTypeId,
        Guid? newProposedBodyTypeId,
        Guid? newProposedTrailerTypeId,
        string? newProposedVehicleSummary,
        string? newDriverNotes,
        string? changeReason,
        Guid revisedByActorUserId,
        DateTimeOffset nowUtc)
    {
        if (BidStatus != "Pending")
        {
            return Result<BidRevisionHistory>.Failure(
                new DomainError("Marketplace.Bids.NotPending", ErrorKind.Conflict));
        }

        if (BidVersion != expectedBidVersion)
        {
            return Result<BidRevisionHistory>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var normalizedAmount = decimal.Round(newOfferedAmount, 2, MidpointRounding.AwayFromZero);
        if (normalizedAmount <= 0m)
        {
            return Result<BidRevisionHistory>.Failure(
                new DomainError("Marketplace.Bids.AmountMustBePositive", ErrorKind.Unprocessable));
        }

        var trimmedSummary = TrimOrNull(newProposedVehicleSummary);
        var trimmedNotes = TrimOrNull(newDriverNotes);

        var changedFields = new List<string>();
        if (OfferedAmount != normalizedAmount) changedFields.Add(nameof(OfferedAmount));
        if (ProposedTruckTypeId != newProposedTruckTypeId) changedFields.Add(nameof(ProposedTruckTypeId));
        if (ProposedBodyTypeId != newProposedBodyTypeId) changedFields.Add(nameof(ProposedBodyTypeId));
        if (ProposedTrailerTypeId != newProposedTrailerTypeId) changedFields.Add(nameof(ProposedTrailerTypeId));
        if (!string.Equals(ProposedVehicleSummary, trimmedSummary, StringComparison.Ordinal))
            changedFields.Add(nameof(ProposedVehicleSummary));
        if (!string.Equals(DriverNotes, trimmedNotes, StringComparison.Ordinal))
            changedFields.Add(nameof(DriverNotes));

        if (changedFields.Count == 0)
        {
            return Result<BidRevisionHistory>.Failure(
                new DomainError("Marketplace.Bids.NoChangesDetected", ErrorKind.Unprocessable));
        }

        var previousVersion = BidVersion;
        var previousAmount = OfferedAmount;
        var prevJson = BuildSnapshotJson();

        OfferedAmount = normalizedAmount;
        ProposedTruckTypeId = newProposedTruckTypeId;
        ProposedBodyTypeId = newProposedBodyTypeId;
        ProposedTrailerTypeId = newProposedTrailerTypeId;
        ProposedVehicleSummary = trimmedSummary;
        DriverNotes = trimmedNotes;
        IsEdited = true;
        LastRevisedAtUtc = nowUtc;
        BidVersion++;
        UpdatedAtUtc = nowUtc;

        var newJson = BuildSnapshotJson();

        var revision = BidRevisionHistory.Create(
            bidId: BidId,
            publishingCycleId: PublishingCycleId,
            revisionNumber: nextRevisionNumber,
            previousVersion: previousVersion,
            newVersion: BidVersion,
            previousAmount: previousAmount,
            newAmount: OfferedAmount,
            changedFields: changedFields.ToArray(),
            previousSnapshotJson: prevJson,
            newSnapshotJson: newJson,
            changeReason: TrimOrNull(changeReason),
            revisedByActorUserId: revisedByActorUserId,
            revisedAtUtc: nowUtc);

        return Result<BidRevisionHistory>.Success(revision);
    }

    public Result Withdraw(
        int expectedBidVersion,
        string? withdrawalReason,
        DateTimeOffset nowUtc)
    {
        if (BidStatus != "Pending")
        {
            return Result.Failure(
                new DomainError("Marketplace.Bids.NotPending", ErrorKind.Conflict));
        }

        if (BidVersion != expectedBidVersion)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        BidStatus = "Withdrawn";
        WithdrawnAtUtc = nowUtc;
        WithdrawalReason = TrimOrNull(withdrawalReason);
        BidVersion++;
        UpdatedAtUtc = nowUtc;

        return Result.Success();
    }

    public Result DisqualifyByAdmin(
        int expectedBidVersion,
        Guid adminActorUserId,
        string moderationReason,
        DateTimeOffset nowUtc)
    {
        if (BidStatus != "Pending")
        {
            return Result.Failure(
                new DomainError("Marketplace.Bids.NotPending", ErrorKind.Conflict));
        }

        if (BidVersion != expectedBidVersion)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(moderationReason))
        {
            return Result.Failure(
                new DomainError("Marketplace.Bids.ModerationReasonRequired", ErrorKind.Validation));
        }

        BidStatus = "DisqualifiedByAdmin";
        DecidedAtUtc = nowUtc;
        DecidedByActorUserId = adminActorUserId;
        ModerationReason = moderationReason.Trim();
        BidVersion++;
        UpdatedAtUtc = nowUtc;

        return Result.Success();
    }

    public Result AcceptForAward(
        int expectedBidVersion,
        Guid decidedByActorUserId,
        DateTimeOffset nowUtc)
    {
        if (BidStatus != "Pending")
        {
            return Result.Failure(
                new DomainError("Marketplace.Bids.NotPending", ErrorKind.Conflict));
        }

        if (BidVersion != expectedBidVersion)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        BidStatus = "Accepted";
        DecidedAtUtc = nowUtc;
        DecidedByActorUserId = decidedByActorUserId;
        BidVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public void MarkRejectedByAnotherAward(Guid decidedByActorUserId, DateTimeOffset nowUtc)
    {
        if (BidStatus != "Pending") return;
        BidStatus = "Rejected";
        DecidedAtUtc = nowUtc;
        DecidedByActorUserId = decidedByActorUserId;
        BidVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public Result RejectByOwner(
        int expectedBidVersion,
        Guid decidedByActorUserId,
        string? rejectionReason,
        DateTimeOffset nowUtc)
    {
        if (BidStatus != "Pending")
        {
            return Result.Failure(
                new DomainError("Marketplace.Bids.NotPending", ErrorKind.Conflict));
        }

        if (BidVersion != expectedBidVersion)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        BidStatus = "Rejected";
        DecidedAtUtc = nowUtc;
        DecidedByActorUserId = decidedByActorUserId;
        ModerationReason = TrimOrNull(rejectionReason);
        BidVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public void MarkExpiredOrClosed(DateTimeOffset nowUtc)
    {
        if (BidStatus != "Pending") return;
        BidStatus = "ExpiredOrClosed";
        DecidedAtUtc = nowUtc;
        BidVersion++;
        UpdatedAtUtc = nowUtc;
    }

    private string BuildSnapshotJson() => JsonSerializer.Serialize(new
    {
        bidVersion = BidVersion,
        offeredAmount = OfferedAmount,
        loadCurrency = LoadCurrency,
        proposedTruckTypeId = ProposedTruckTypeId,
        proposedBodyTypeId = ProposedBodyTypeId,
        proposedTrailerTypeId = ProposedTrailerTypeId,
        proposedVehicleSummary = ProposedVehicleSummary,
        driverNotes = DriverNotes,
    }, SnapshotJsonOptions);

    private static string? TrimOrNull(string? v) =>
        string.IsNullOrWhiteSpace(v) ? null : v.Trim();
}
