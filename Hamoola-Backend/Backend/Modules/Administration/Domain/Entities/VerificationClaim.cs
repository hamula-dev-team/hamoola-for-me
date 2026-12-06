using Hamoola.Administration.Domain.Enums;

namespace Hamoola.Administration.Domain.Entities;

public sealed class VerificationClaim
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid CaseId { get; set; }
    public Guid ReviewerId { get; set; }
    public string ReviewerName { get; set; } = string.Empty;
    public DateTimeOffset ClaimedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset ExpiresAtUtc { get; set; }
    public DateTimeOffset? ReleasedAtUtc { get; set; }
    public VerificationClaimStatus Status { get; set; } = VerificationClaimStatus.Active;
    public int ExtensionCount { get; set; } = 0;
    public string? ReleaseReason { get; set; }
    public uint ConcurrencyVersion { get; set; } = 1;

    public VerificationCase? Case { get; set; }
}

