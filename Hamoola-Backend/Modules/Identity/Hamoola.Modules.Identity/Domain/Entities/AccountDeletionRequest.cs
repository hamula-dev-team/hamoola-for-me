using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Represents a user-submitted account deletion request reviewed by AdminWeb staff in <c>identity.account_deletion_requests</c>.
/// </summary>
public sealed class AccountDeletionRequest
{
    private AccountDeletionRequest() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string? UserReason { get; private set; }
    public AccountDeletionRequestStatus Status { get; private set; }
    public DateTimeOffset RequestedAtUtc { get; private set; }
    public Guid? ReviewedByStaffId { get; private set; }
    public string? AdminReason { get; private set; }
    public DateTimeOffset? ReviewedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public User? User { get; private set; }

    public static AccountDeletionRequest CreatePending(Guid userId, string? userReason, DateTimeOffset now)
    {
        return new AccountDeletionRequest
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            UserReason = string.IsNullOrWhiteSpace(userReason) ? null : userReason.Trim(),
            Status = AccountDeletionRequestStatus.Pending,
            RequestedAtUtc = now
        };
    }

    public void Cancel(DateTimeOffset now)
    {
        Status = AccountDeletionRequestStatus.Cancelled;
        ReviewedAtUtc = now;
    }

    public void Reject(Guid staffId, string reason, DateTimeOffset now)
    {
        Status = AccountDeletionRequestStatus.Rejected;
        ReviewedByStaffId = staffId;
        AdminReason = reason.Trim();
        ReviewedAtUtc = now;
    }

    public void Approve(Guid staffId, string? note, DateTimeOffset now)
    {
        Status = AccountDeletionRequestStatus.Approved;
        ReviewedByStaffId = staffId;
        AdminReason = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        ReviewedAtUtc = now;
    }
}
