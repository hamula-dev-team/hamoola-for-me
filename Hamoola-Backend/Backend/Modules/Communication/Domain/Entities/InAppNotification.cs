namespace Hamoola.Communication.Domain.Entities;

public sealed class InAppNotification
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid RecipientUserId { get; set; }
    public string EventType { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public Guid? ReferenceId { get; set; }
    public string? ReferenceType { get; set; }
    public string IdempotencyKey { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTimeOffset? ReadAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
}
