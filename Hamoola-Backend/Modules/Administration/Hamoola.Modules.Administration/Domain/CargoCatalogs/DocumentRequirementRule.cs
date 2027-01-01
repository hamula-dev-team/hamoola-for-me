namespace Hamoola.Modules.Administration.Domain.CargoCatalogs;

/// <summary>Declarative conditional rule linking a DocumentType to a cargo, route, permit, or vehicle trigger.</summary>
public sealed class DocumentRequirementRule
{
    public static readonly IReadOnlySet<string> AllowedTriggerKinds = new HashSet<string>(StringComparer.Ordinal)
    {
        "CargoCategory",
        "CargoHazardous",
        "PortPickup",
        "SpecialPermit",
        "TemperatureControl",
        "BodyType",
        "TrailerType",
    };

    public static readonly IReadOnlySet<string> RefRequiredTriggerKinds = new HashSet<string>(StringComparer.Ordinal)
    {
        "CargoCategory",
        "BodyType",
        "TrailerType",
    };

    public static readonly IReadOnlySet<string> AllowedRequirementStages = new HashSet<string>(StringComparer.Ordinal)
    {
        "Recommended",
        "RequiredBeforePublish",
        "RequiredBeforeDispatch",
    };

    private DocumentRequirementRule() { }

    public Guid RuleId { get; private set; }
    public Guid DocumentTypeId { get; private set; }
    public string TriggerKind { get; private set; } = string.Empty;
    public Guid? TriggerRefId { get; private set; }
    public string RequirementStage { get; private set; } = "Recommended";
    public string? NotesAr { get; private set; }
    public string? NotesEn { get; private set; }
    public bool IsActive { get; private set; }
    public bool IsArchived { get; private set; }
    public DateTimeOffset? ArchivedAtUtc { get; private set; }
    public Guid? ArchivedByActorId { get; private set; }
    public string? ArchiveReason { get; private set; }
    public int SortOrder { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static DocumentRequirementRule Create(
        Guid documentTypeId,
        string triggerKind,
        Guid? triggerRefId,
        string requirementStage,
        string? notesAr,
        string? notesEn,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        return new DocumentRequirementRule
        {
            RuleId = Guid.CreateVersion7(),
            DocumentTypeId = documentTypeId,
            TriggerKind = triggerKind.Trim(),
            TriggerRefId = RefRequiredTriggerKinds.Contains(triggerKind.Trim()) ? triggerRefId : null,
            RequirementStage = requirementStage.Trim(),
            NotesAr = string.IsNullOrWhiteSpace(notesAr) ? null : notesAr.Trim(),
            NotesEn = string.IsNullOrWhiteSpace(notesEn) ? null : notesEn.Trim(),
            IsActive = true,
            SortOrder = sortOrder,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void Update(
        Guid documentTypeId,
        string triggerKind,
        Guid? triggerRefId,
        string requirementStage,
        string? notesAr,
        string? notesEn,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        DocumentTypeId = documentTypeId;
        TriggerKind = triggerKind.Trim();
        TriggerRefId = RefRequiredTriggerKinds.Contains(TriggerKind) ? triggerRefId : null;
        RequirementStage = requirementStage.Trim();
        NotesAr = string.IsNullOrWhiteSpace(notesAr) ? null : notesAr.Trim();
        NotesEn = string.IsNullOrWhiteSpace(notesEn) ? null : notesEn.Trim();
        SortOrder = sortOrder;
        UpdatedAtUtc = nowUtc;
    }

    public void SetActive(bool isActive, DateTimeOffset nowUtc)
    {
        IsActive = isActive;
        UpdatedAtUtc = nowUtc;
    }

    public void Archive(Guid actorUserId, string? reason, DateTimeOffset nowUtc)
    {
        IsActive = false;
        IsArchived = true;
        ArchivedAtUtc = nowUtc;
        ArchivedByActorId = actorUserId;
        ArchiveReason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
        UpdatedAtUtc = nowUtc;
    }
}
