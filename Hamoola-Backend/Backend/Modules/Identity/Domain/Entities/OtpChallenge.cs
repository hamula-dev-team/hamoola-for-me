
using Hamoola.Identity.Domain.Enums;

namespace Hamoola.Identity.Domain.Entities;

public class OtpChallenge
{
    public Guid Id { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public AccountType AccountType { get; set; }

    public string CodeHash { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public DateTime ExpiresAt { get; set; }

    public DateTime? UsedAt { get; set; }

    public int FailedAttempts { get; set; }

    public bool IsUsed { get; set; }
}
