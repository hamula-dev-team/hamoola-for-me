namespace Hamoola.Modules.TransportRequests.Domain.Loads;

/// <summary>
/// Immutable per-cycle snapshot of a triggered document requirement rule captured at Publish / Republish (1C.1 / DEC-PROD-026).
/// Ensures later Administration edits or rule archival never retroactively change a previously published load's requirements.
/// </summary>
public sealed class LoadDocumentRequirementSnapshot
{
    private LoadDocumentRequirementSnapshot() { }

    public Guid SnapshotId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid? PublishingCycleId { get; private set; }
    public int CycleNumber { get; private set; }
    public Guid RuleId { get; private set; }
    public Guid DocumentTypeId { get; private set; }
    public string DocumentTypeCode { get; private set; } = string.Empty;
    public string? DocumentTypeNameAr { get; private set; }
    public string? DocumentTypeNameEn { get; private set; }
    public string TriggerKind { get; private set; } = string.Empty;
    public Guid? TriggerRefId { get; private set; }
    public string RequirementStage { get; private set; } = string.Empty;
    public string? NotesAr { get; private set; }
    public string? NotesEn { get; private set; }
    public bool VisibleToIndividualShipper { get; private set; } = true;
    public DateTimeOffset CapturedAtUtc { get; private set; }

    public static LoadDocumentRequirementSnapshot Capture(
        Guid loadId,
        Guid? publishingCycleId,
        int cycleNumber,
        Guid ruleId,
        Guid documentTypeId,
        string documentTypeCode,
        string? documentTypeNameAr,
        string? documentTypeNameEn,
        string triggerKind,
        Guid? triggerRefId,
        string requirementStage,
        string? notesAr,
        string? notesEn,
        bool visibleToIndividualShipper,
        DateTimeOffset capturedAtUtc) => new()
        {
            SnapshotId = Guid.CreateVersion7(),
            LoadId = loadId,
            PublishingCycleId = publishingCycleId,
            CycleNumber = Math.Max(1, cycleNumber),
            RuleId = ruleId,
            DocumentTypeId = documentTypeId,
            DocumentTypeCode = documentTypeCode.Trim(),
            DocumentTypeNameAr = string.IsNullOrWhiteSpace(documentTypeNameAr) ? null : documentTypeNameAr.Trim(),
            DocumentTypeNameEn = string.IsNullOrWhiteSpace(documentTypeNameEn) ? null : documentTypeNameEn.Trim(),
            TriggerKind = triggerKind.Trim(),
            TriggerRefId = triggerRefId,
            RequirementStage = requirementStage.Trim(),
            NotesAr = string.IsNullOrWhiteSpace(notesAr) ? null : notesAr.Trim(),
            NotesEn = string.IsNullOrWhiteSpace(notesEn) ? null : notesEn.Trim(),
            VisibleToIndividualShipper = visibleToIndividualShipper,
            CapturedAtUtc = capturedAtUtc,
        };
}
