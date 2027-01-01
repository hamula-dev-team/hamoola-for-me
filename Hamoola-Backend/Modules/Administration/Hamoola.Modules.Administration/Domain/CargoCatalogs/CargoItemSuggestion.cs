namespace Hamoola.Modules.Administration.Domain.CargoCatalogs;

/// <summary>
/// Shipper-submitted cargo item suggestion with privacy-safe AdminWeb moderation.
/// Account ID is stored solely for "My Suggestions" tracking and in-app notifications;
/// AdminWeb moderation never exposes submitter PII (name, phone, email).
/// </summary>
public sealed class CargoItemSuggestion
{
    public const string StatusPending = "Pending";
    public const string StatusNeedsClarification = "NeedsClarification";
    public const string StatusApproved = "Approved";
    public const string StatusMatchedExisting = "MatchedExisting";
    public const string StatusRejected = "Rejected";
    public const string StatusReferredToSafety = "ReferredToSafety";
    public const string StatusWithdrawn = "Withdrawn";

    private CargoItemSuggestion() { }

    public Guid SuggestionId { get; private set; }
    public Guid CargoCategoryId { get; private set; }
    public string ProposedName { get; private set; } = string.Empty;
    public string NormalizedName { get; private set; } = string.Empty;
    public string? ShortDescription { get; private set; }
    public string SubmittedAccountType { get; private set; } = "SHIPPER_INDIVIDUAL";
    public Guid? SubmittedByAccountId { get; private set; }
    public int OccurrenceCount { get; private set; }
    public string Status { get; private set; } = StatusPending;
    public Guid? MatchedItemTypeId { get; private set; }
    public string? AdminResolutionNote { get; private set; }
    public string? ClarificationRequestNote { get; private set; }
    public string? InternalAdminNote { get; private set; }
    public Guid? ReviewedByStaffId { get; private set; }
    public DateTimeOffset? ReviewedAtUtc { get; private set; }
    public DateTimeOffset? LastRejectedAtUtc { get; private set; }
    public int AppealCount { get; private set; }
    public string? AppealJustification { get; private set; }
    public string? LastClarificationReply { get; private set; }
    public DateTimeOffset? LastClarifiedAtUtc { get; private set; }
    public DateTimeOffset? OwnerHiddenAtUtc { get; private set; }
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
        DateTimeOffset nowUtc,
        Guid? submittedByAccountId = null)
    {
        return new CargoItemSuggestion
        {
            SuggestionId = Guid.CreateVersion7(),
            CargoCategoryId = cargoCategoryId,
            ProposedName = proposedName.Trim(),
            NormalizedName = normalizedName,
            ShortDescription = string.IsNullOrWhiteSpace(shortDescription) ? null : shortDescription.Trim(),
            SubmittedAccountType = submittedAccountType,
            SubmittedByAccountId = submittedByAccountId,
            OccurrenceCount = 1,
            Status = StatusPending,
            AppealCount = 0,
            FirstSeenAtUtc = nowUtc,
            LastSeenAtUtc = nowUtc,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void RecordDuplicateOccurrence(DateTimeOffset nowUtc)
    {
        OccurrenceCount += 1;
        LastSeenAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }

    public void ReopenForAppeal(string justification, DateTimeOffset nowUtc)
    {
        Status = StatusPending;
        AppealCount += 1;
        AppealJustification = justification.Trim();
        OccurrenceCount += 1;
        LastSeenAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }

    public void Resolve(
        string nextStatus,
        Guid? matchedItemTypeId,
        string? adminNote,
        Guid staffId,
        DateTimeOffset nowUtc,
        string? internalAdminNote = null,
        bool preserveUserNoteWhenNull = false)
    {
        Status = nextStatus;
        MatchedItemTypeId = matchedItemTypeId;
        if (string.Equals(nextStatus, StatusNeedsClarification, StringComparison.Ordinal))
        {
            if (!preserveUserNoteWhenNull || !string.IsNullOrWhiteSpace(adminNote))
            {
                ClarificationRequestNote = string.IsNullOrWhiteSpace(adminNote) ? null : adminNote.Trim();
            }
        }
        else if (!preserveUserNoteWhenNull || !string.IsNullOrWhiteSpace(adminNote))
        {
            AdminResolutionNote = string.IsNullOrWhiteSpace(adminNote) ? null : adminNote.Trim();
        }
        if (internalAdminNote is not null)
        {
            InternalAdminNote = string.IsNullOrWhiteSpace(internalAdminNote) ? null : internalAdminNote.Trim();
        }
        ReviewedByStaffId = staffId;
        ReviewedAtUtc = nowUtc;
        if (string.Equals(nextStatus, StatusRejected, StringComparison.Ordinal))
        {
            LastRejectedAtUtc = nowUtc;
        }
        UpdatedAtUtc = nowUtc;
    }

    public void SubmitClarification(
        string reply,
        Guid? newCargoCategoryId,
        string? newShortDescription,
        DateTimeOffset nowUtc)
    {
        LastClarificationReply = reply.Trim();
        LastClarifiedAtUtc = nowUtc;
        if (newCargoCategoryId.HasValue && newCargoCategoryId.Value != Guid.Empty)
        {
            CargoCategoryId = newCargoCategoryId.Value;
        }
        if (newShortDescription is not null)
        {
            ShortDescription = string.IsNullOrWhiteSpace(newShortDescription) ? null : newShortDescription.Trim();
        }
        Status = StatusPending;
        UpdatedAtUtc = nowUtc;
        LastSeenAtUtc = nowUtc;
    }

    public void ReassignCategory(
        Guid newCargoCategoryId,
        string? internalAdminNote,
        Guid staffId,
        DateTimeOffset nowUtc,
        string? userFacingNote = null)
    {
        CargoCategoryId = newCargoCategoryId;
        if (!string.IsNullOrWhiteSpace(internalAdminNote))
        {
            InternalAdminNote = internalAdminNote.Trim();
        }
        if (!string.IsNullOrWhiteSpace(userFacingNote))
        {
            AdminResolutionNote = userFacingNote.Trim();
        }
        ReviewedByStaffId = staffId;
        ReviewedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }

    public void Withdraw(DateTimeOffset nowUtc)
    {
        Status = StatusWithdrawn;
        UpdatedAtUtc = nowUtc;
    }

    public void HideForOwner(DateTimeOffset nowUtc)
    {
        OwnerHiddenAtUtc ??= nowUtc;
        UpdatedAtUtc = nowUtc;
    }
}
