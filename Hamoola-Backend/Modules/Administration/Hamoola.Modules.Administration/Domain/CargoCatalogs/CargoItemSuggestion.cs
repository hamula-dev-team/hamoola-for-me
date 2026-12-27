namespace Hamoola.Modules.Administration.Domain.CargoCatalogs;

/// <summary>Zero-PII shipper-submitted cargo item type suggestion awaiting admin moderation.</summary>
public sealed class CargoItemSuggestion
{
    public const string StatusPending = "Pending";
    public const string StatusNeedsClarification = "NeedsClarification";
    public const string StatusApproved = "Approved";
    public const string StatusMatchedExisting = "MatchedExisting";
    public const string StatusRejected = "Rejected";
    public const string StatusReferredToSafety = "ReferredToSafety";

    private CargoItemSuggestion() { }

    public Guid SuggestionId { get; private set; }
    public Guid CargoCategoryId { get; private set; }
    public string ProposedName { get; private set; } = string.Empty;
    public string NormalizedName { get; private set; } = string.Empty;
    public string? ShortDescription { get; private set; }
    public string SubmittedAccountType { get; private set; } = "SHIPPER_INDIVIDUAL";
    public int OccurrenceCount { get; private set; }
    public string Status { get; private set; } = StatusPending;
    public Guid? MatchedItemTypeId { get; private set; }
    public string? AdminResolutionNote { get; private set; }
    public Guid? ReviewedByStaffId { get; private set; }
    public DateTimeOffset? ReviewedAtUtc { get; private set; }
    public DateTimeOffset FirstSeenAtUtc { get; private set; }
    public DateTimeOffset LastSeenAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static CargoItemSuggestion CreatePending(
        Guid cargoCategoryId,
        string proposedName,
        string normalizedName,
        string? shortDescription,
        string submittedAccountType,
        DateTimeOffset nowUtc)
    {
        return new CargoItemSuggestion
        {
            SuggestionId = Guid.CreateVersion7(),
            CargoCategoryId = cargoCategoryId,
            ProposedName = proposedName.Trim(),
            NormalizedName = normalizedName,
            ShortDescription = string.IsNullOrWhiteSpace(shortDescription) ? null : shortDescription.Trim(),
            SubmittedAccountType = submittedAccountType,
            OccurrenceCount = 1,
            Status = StatusPending,
            FirstSeenAtUtc = nowUtc,
            LastSeenAtUtc = nowUtc,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void RecordDuplicateOccurrence(string? shortDescription, DateTimeOffset nowUtc)
    {
        OccurrenceCount += 1;
        LastSeenAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
        if (string.IsNullOrWhiteSpace(ShortDescription) && !string.IsNullOrWhiteSpace(shortDescription))
        {
            ShortDescription = shortDescription.Trim();
        }
    }

    public void Resolve(
        string nextStatus,
        Guid? matchedItemTypeId,
        string? adminNote,
        Guid staffId,
        DateTimeOffset nowUtc)
    {
        Status = nextStatus;
        MatchedItemTypeId = matchedItemTypeId;
        AdminResolutionNote = string.IsNullOrWhiteSpace(adminNote) ? null : adminNote.Trim();
        ReviewedByStaffId = staffId;
        ReviewedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }
}
