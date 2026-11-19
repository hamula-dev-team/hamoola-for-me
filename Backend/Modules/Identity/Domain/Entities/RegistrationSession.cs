
using Hamoola.Identity.Domain.Enums;

namespace Hamoola.Identity.Domain.Entities;

public class RegistrationSession
{
    public Guid Id { get; set; }

    public string TokenHash { get; set; } = string.Empty;

    public string PhoneNumber { get; set; } = string.Empty;

    public AccountType AccountType { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime ExpiresAt { get; set; }

    public DateTime? UsedAt { get; set; }

    public DateTime? RevokedAt { get; set; }
}
