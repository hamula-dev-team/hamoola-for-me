namespace Hamoola.Modules.Administration.Domain.Enums;

public enum AdminEmploymentStatus
{
    Active = 1,
    OnLeave = 2,
    Suspended = 3,
    Terminated = 4
}

public static class AdminEnumCodec
{
    public static string ToDatabaseValue(AdminEmploymentStatus status) => status switch
    {
        AdminEmploymentStatus.Active => "ACTIVE",
        AdminEmploymentStatus.OnLeave => "ON_LEAVE",
        AdminEmploymentStatus.Suspended => "SUSPENDED",
        AdminEmploymentStatus.Terminated => "TERMINATED",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null)
    };

    public static AdminEmploymentStatus ParseEmploymentStatusFromDatabase(string raw)
        => TryParseEmploymentStatus(raw, out var parsed)
            ? parsed
            : throw new InvalidOperationException($"Unsupported admin employment status '{raw}'.");

    public static bool TryParseEmploymentStatus(string? raw, out AdminEmploymentStatus status)
    {
        switch (raw?.Trim().ToUpperInvariant())
        {
            case "ACTIVE":
                status = AdminEmploymentStatus.Active;
                return true;
            case "ON_LEAVE":
                status = AdminEmploymentStatus.OnLeave;
                return true;
            case "SUSPENDED":
                status = AdminEmploymentStatus.Suspended;
                return true;
            case "TERMINATED":
                status = AdminEmploymentStatus.Terminated;
                return true;
            default:
                status = default;
                return false;
        }
    }
}
