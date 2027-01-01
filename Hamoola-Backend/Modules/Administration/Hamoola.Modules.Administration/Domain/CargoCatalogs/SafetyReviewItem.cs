namespace Hamoola.Modules.Administration.Domain.CargoCatalogs;

/// <summary>Permission-gated Safety &amp; Dangerous Goods (DG) review queue item.</summary>
public sealed class SafetyReviewItem
{
    public const string TargetCargoSuggestion = "CARGO_ITEM_SUGGESTION";
    public const string TargetCargoItemType = "CARGO_ITEM_TYPE";
    public const string TargetLoad = "LOAD";

    public const string StatusOpen = "Open";
    public const string StatusApproved = "Approved";
    public const string StatusRejected = "Rejected";
    public const string StatusNeedsInfo = "NeedsInfo";

    public const string PriorityNormal = "Normal";
    public const string PriorityHigh = "High";
    public const string PriorityCritical = "Critical";

    private SafetyReviewItem() { }

    public Guid ReviewId { get; private set; }
    public string TargetType { get; private set; } = TargetCargoSuggestion;
    public Guid TargetId { get; private set; }
    public Guid? CargoCategoryId { get; private set; }
    public string TitleAr { get; private set; } = string.Empty;
    public string Status { get; private set; } = StatusOpen;
    public string Priority { get; private set; } = PriorityHigh;
    public DateTimeOffset? SlaDueAtUtc { get; private set; }
    public string? UnNumber { get; private set; }
    public string? HazardClass { get; private set; }
    public string? PackingGroup { get; private set; }
    public string? SdsDocumentRef { get; private set; }
    public string? DecisionNote { get; private set; }
    public string? InternalNote { get; private set; }
    public Guid? AssignedStaffId { get; private set; }
    public Guid? ResolvedByStaffId { get; private set; }
    public DateTimeOffset? ResolvedAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static SafetyReviewItem OpenForSuggestion(
        Guid suggestionId,
        Guid cargoCategoryId,
        string titleAr,
        string? internalNote,
        DateTimeOffset nowUtc)
        => new()
        {
            ReviewId = Guid.CreateVersion7(),
            TargetType = TargetCargoSuggestion,
            TargetId = suggestionId,
            CargoCategoryId = cargoCategoryId,
            TitleAr = titleAr.Trim(),
            Status = StatusOpen,
            Priority = PriorityHigh,
            SlaDueAtUtc = nowUtc.AddHours(24),
            DecisionNote = null,
            InternalNote = TrimOrNull(internalNote),
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };

    public void UpdateChecklist(
        string? unNumber,
        string? hazardClass,
        string? packingGroup,
        string? sdsDocumentRef,
        DateTimeOffset nowUtc)
    {
        UnNumber = TrimOrNull(unNumber)?.ToUpperInvariant();
        HazardClass = TrimOrNull(hazardClass);
        PackingGroup = TrimOrNull(packingGroup);
        SdsDocumentRef = TrimOrNull(sdsDocumentRef);
        UpdatedAtUtc = nowUtc;
    }

    public void Resolve(
        string nextStatus,
        string? decisionNote,
        Guid staffId,
        DateTimeOffset nowUtc,
        string? internalNote = null)
    {
        Status = nextStatus;
        DecisionNote = TrimOrNull(decisionNote);
        if (internalNote is not null)
        {
            InternalNote = TrimOrNull(internalNote);
        }
        ResolvedByStaffId = staffId;
        ResolvedAtUtc = nextStatus is StatusApproved or StatusRejected ? nowUtc : null;
        UpdatedAtUtc = nowUtc;
    }

    public void Reopen(string? internalNote, DateTimeOffset nowUtc)
    {
        Status = StatusOpen;
        Priority = PriorityHigh;
        SlaDueAtUtc = nowUtc.AddHours(24);
        InternalNote = TrimOrNull(internalNote) ?? InternalNote;
        ResolvedAtUtc = null;
        UpdatedAtUtc = nowUtc;
    }

    private static string? TrimOrNull(string? v)
        => string.IsNullOrWhiteSpace(v) ? null : v.Trim();
}

/// <summary>Append-only audit event for a <see cref="SafetyReviewItem"/>.</summary>
public sealed class SafetyReviewEvent
{
    private SafetyReviewEvent() { }

    public Guid EventId { get; private set; }
    public Guid ReviewId { get; private set; }
    public string EventType { get; private set; } = string.Empty;
    public Guid? ActorStaffId { get; private set; }
    public string? Note { get; private set; }
    public string PayloadJson { get; private set; } = "{}";
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static SafetyReviewEvent Create(
        Guid reviewId,
        string eventType,
        Guid? actorStaffId,
        string? note,
        string? payloadJson,
        DateTimeOffset nowUtc)
        => new()
        {
            EventId = Guid.CreateVersion7(),
            ReviewId = reviewId,
            EventType = eventType.Trim().ToUpperInvariant(),
            ActorStaffId = actorStaffId,
            Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim(),
            PayloadJson = string.IsNullOrWhiteSpace(payloadJson) ? "{}" : payloadJson.Trim(),
            CreatedAtUtc = nowUtc,
        };
}
