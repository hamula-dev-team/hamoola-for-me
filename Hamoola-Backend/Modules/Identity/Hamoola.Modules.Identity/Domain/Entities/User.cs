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

    public bool HasPassword => !string.IsNullOrWhiteSpace(PasswordHash);

    public static User CreateUnverified(
        string countryCode,
        string phoneNumber,
        UserRole primaryRole,
        string firstName,
        string secondName,
        string thirdName,
        string lastName,
        string preferredLanguage,
        DateTimeOffset now)
    {
        return new User
        {
            Id = Guid.CreateVersion7(),
            CountryCode = countryCode.Trim(),
            PhoneNumber = phoneNumber.Trim(),
            PasswordHash = null,
            IsPhoneVerified = false,
            GlobalStatus = UserGlobalStatus.Active,
            PreferredLanguage = NormalizeLanguage(preferredLanguage),
            PrimaryRole = primaryRole,
            FirstName = NormalizeName(firstName),
            SecondName = NormalizeName(secondName),
            ThirdName = NormalizeName(thirdName),
            LastName = NormalizeName(lastName),
            FailedLoginAttempts = 0
        };
    }

    public void UpdatePendingProfile(
        string firstName,
        string secondName,
        string thirdName,
        string lastName,
        string preferredLanguage,
        DateTimeOffset now)
    {
        FirstName = NormalizeName(firstName);
        SecondName = NormalizeName(secondName);
        ThirdName = NormalizeName(thirdName);
        LastName = NormalizeName(lastName);
        PreferredLanguage = NormalizeLanguage(preferredLanguage);
    }

    public void MarkPhoneVerified(DateTimeOffset now)
    {
        IsPhoneVerified = true;
    }

    public static bool AreValidNames(params string?[] names)
        => names.All(n => !string.IsNullOrWhiteSpace(n) && NormalizeName(n).Length is >= 2 and <= 50);

    public static string NormalizeName(string value)
    {
        var parts = value.Trim().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        return string.Join(' ', parts);
    }

    public static string NormalizeLanguage(string? language)
        => string.Equals(language?.Trim(), "en", StringComparison.OrdinalIgnoreCase) ? "en" : "ar";
}
