namespace Hamoola.Modules.Administration.Domain.Governance;

/// <summary>Append-only audit record in <c>administration.system_settings_audit_log</c>.</summary>
public sealed class SystemSettingsAuditLog
{
    private SystemSettingsAuditLog() { }

    public Guid AuditId { get; private set; }
    public int SettingsVersion { get; private set; }
    public int? PreviousSettingsVersion { get; private set; }
    public string[] ChangedFields { get; private set; } = [];
    public string PreviousSnapshotJson { get; private set; } = "{}";
    public string NewSnapshotJson { get; private set; } = "{}";
    public string ChangeReason { get; private set; } = string.Empty;
    public Guid ChangedByActorUserId { get; private set; }
    public string ChangedByRole { get; private set; } = string.Empty;
    public DateTimeOffset ChangedAtUtc { get; private set; }

    public static SystemSettingsAuditLog Create(
        int settingsVersion,
        int? previousSettingsVersion,
        string[] changedFields,
        string previousSnapshotJson,
        string newSnapshotJson,
        string changeReason,
        Guid changedByActorUserId,
        string changedByRole,
        DateTimeOffset changedAtUtc)
    {
        return new SystemSettingsAuditLog
        {
            AuditId = Guid.CreateVersion7(),
            SettingsVersion = settingsVersion,
            PreviousSettingsVersion = previousSettingsVersion,
            ChangedFields = changedFields,
            PreviousSnapshotJson = previousSnapshotJson,
            NewSnapshotJson = newSnapshotJson,
            ChangeReason = changeReason.Trim(),
            ChangedByActorUserId = changedByActorUserId,
            ChangedByRole = changedByRole.Trim(),
            ChangedAtUtc = changedAtUtc,
        };
    }
}
