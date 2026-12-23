using Hamoola.Modules.Verification.Domain.Enums;

namespace Hamoola.Modules.Verification.Domain.Entities;

public sealed class StaffQueueRestriction
{
    private StaffQueueRestriction()
    {
    }

    public Guid RequestId { get; private set; }
    public Guid StaffId { get; private set; }
    public DateTimeOffset? BlockedUntil { get; private set; }
    public QueueRestrictionReason ReasonCode { get; private set; }
    public QueueRestrictionReason? PendingNoticeType { get; private set; }
    public DateTimeOffset? NoticeCreatedAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
}
