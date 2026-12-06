namespace Hamoola.Administration.Domain.Entities;

public sealed class SystemSetting
{
    public string Key { get; init; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public Guid UpdatedByUserId { get; set; }
}
