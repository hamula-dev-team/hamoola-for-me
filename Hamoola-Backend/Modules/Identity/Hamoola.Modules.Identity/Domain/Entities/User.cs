using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Aggregate root representing a Hamoola external user in <c>identity.users</c>.
/// </summary>
public sealed class User
{
    private User() { }

    public Guid Id { get; private set; }
    public string CountryCode { get; private set; } = "+967";
    public string PhoneNumber { get; private set; } = string.Empty;
    public string? PasswordHash { get; private set; }
    public bool IsPhoneVerified { get; private set; }
    public UserGlobalStatus GlobalStatus { get; private set; }
    public string PreferredLanguage { get; private set; } = "ar";
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public string? Email { get; private set; }
    public DateTimeOffset? EmailVerifiedAt { get; private set; }
    public UserRole PrimaryRole { get; private set; }
    public string FirstName { get; private set; } = string.Empty;
    public string SecondName { get; private set; } = string.Empty;
    public string ThirdName { get; private set; } = string.Empty;
    public string LastName { get; private set; } = string.Empty;
    public short FailedLoginAttempts { get; private set; }
    public DateTimeOffset? LockedUntil { get; private set; }
    public DateTimeOffset? LastLoginAt { get; private set; }
}
