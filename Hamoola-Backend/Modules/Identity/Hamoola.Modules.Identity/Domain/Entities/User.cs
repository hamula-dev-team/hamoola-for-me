using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Aggregate root representing a Hamoola external user in <c>identity.users</c>.
/// </summary>
public sealed class User
{
    private User() { }

    public Guid Id { get; private set; }
    public string CustomerCode { get; private set; } = string.Empty;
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
    public DateTimeOffset? OtpRateLimitResetAt { get; private set; }
    public string? PrimaryDeviceId { get; private set; }
    public uint RowVersion { get; private set; }

    public bool HasPassword => !string.IsNullOrWhiteSpace(PasswordHash);
    public string FullName => $"{FirstName} {SecondName} {ThirdName} {LastName}";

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

    public void AssignPrimaryDeviceIfUnset(string? deviceId)
    {
        if (string.IsNullOrWhiteSpace(PrimaryDeviceId) && !string.IsNullOrWhiteSpace(deviceId))
        {
            PrimaryDeviceId = deviceId.Trim();
        }
    }

    public void AssignPrimaryDevice(string deviceId)
    {
        PrimaryDeviceId = deviceId.Trim();
    }

    public void MarkPendingDeletion()
    {
        GlobalStatus = UserGlobalStatus.PendingDeletion;
    }

    public void CancelPendingDeletion()
    {
        GlobalStatus = UserGlobalStatus.Active;
    }

    public void LockAdmin(DateTimeOffset? lockedUntil)
    {
        if (GlobalStatus is not (UserGlobalStatus.Active or UserGlobalStatus.Locked))
        {
            throw new InvalidOperationException($"Cannot lock user in {GlobalStatus} state.");
        }

        GlobalStatus = UserGlobalStatus.Locked;
        LockedUntil = lockedUntil;
    }

    public void UnlockAdmin()
    {
        if (GlobalStatus != UserGlobalStatus.Locked)
        {
            throw new InvalidOperationException($"Cannot unlock user in {GlobalStatus} state.");
        }

        GlobalStatus = UserGlobalStatus.Active;
        LockedUntil = null;
        FailedLoginAttempts = 0;
    }

    public void ResetLoginLockout()
    {
        LockedUntil = null;
        FailedLoginAttempts = 0;
    }

    public void BanAdmin()
    {
        if (GlobalStatus == UserGlobalStatus.Deleted)
        {
            throw new InvalidOperationException("Cannot ban a deleted user.");
        }

        GlobalStatus = UserGlobalStatus.Banned;
    }

    public void UnbanAdmin()
    {
        if (GlobalStatus != UserGlobalStatus.Banned)
        {
            throw new InvalidOperationException($"Cannot unban user in {GlobalStatus} state.");
        }

        GlobalStatus = UserGlobalStatus.Active;
        LockedUntil = null;
        FailedLoginAttempts = 0;
    }

    public void ChangePhoneAdmin(string countryCode, string phoneNumber)
    {
        CountryCode = countryCode.Trim();
        PhoneNumber = phoneNumber.Trim();
    }

    public void SetPreferredLanguage(string language)
    {
        PreferredLanguage = NormalizeLanguage(language);
    }

    public void AnonymizeDeleted()
    {
        GlobalStatus = UserGlobalStatus.Deleted;
        PasswordHash = null;
        Email = null;
        EmailVerifiedAt = null;
        PrimaryDeviceId = null;
        LockedUntil = null;
        FailedLoginAttempts = 0;
        FirstName = "DELETED";
        SecondName = "DELETED";
        ThirdName = "DELETED";
        LastName = "DELETED";
        CountryCode = "+000";
        PhoneNumber = Id.ToString("N")[..12];
    }

    public bool CanAccessPortal(string portalCode)
    {
        var normalized = portalCode.Trim().ToUpperInvariant();
        return PrimaryRole switch
        {
            UserRole.Shipper => normalized is "SHIPPER_APP" or "SHIPPER_WEB",
            UserRole.Partner => normalized == "PARTNER_WEB",
            UserRole.Driver => normalized == "DRIVER_APP",
            _ => false
        };
    }

    public bool IsTemporarilyLocked(DateTimeOffset now)
        => LockedUntil.HasValue && LockedUntil.Value > now;

    public void SetPasswordHash(string passwordHash)
    {
        PasswordHash = passwordHash;
        FailedLoginAttempts = 0;
        LockedUntil = null;
    }

    public bool RecordFailedLogin(int maxFailedAttempts, TimeSpan lockoutDuration, DateTimeOffset now)
    {
        var effectiveNow = now < CreatedAt ? CreatedAt : now;

        // Clear any expired lockout window before counting the new attempt.
        if (LockedUntil.HasValue && LockedUntil.Value <= effectiveNow)
        {
            FailedLoginAttempts = 0;
            LockedUntil = null;
        }

        if (FailedLoginAttempts < short.MaxValue)
        {
            FailedLoginAttempts += 1;
        }

        if (FailedLoginAttempts >= Math.Max(1, maxFailedAttempts))
        {
            LockedUntil = effectiveNow.Add(lockoutDuration);
            return true;
        }

        return false;
    }

    public void RecordSuccessfulLogin(DateTimeOffset now)
    {
        var effectiveNow = now < CreatedAt ? CreatedAt : now;
        FailedLoginAttempts = 0;
        LockedUntil = null;
        LastLoginAt = effectiveNow;
    }

    public static bool IsStrongPassword(string? password, int minLength)
    {
        if (string.IsNullOrWhiteSpace(password))
        {
            return false;
        }

        var trimmed = password.Trim();
        if (trimmed.Length != password.Length || password.Length < Math.Max(6, minLength) || password.Length > 128)
        {
            return false;
        }

        foreach (var ch in password)
        {
            var isEnglishLetter = (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z');
            var isDigit = ch >= '0' && ch <= '9';
            if (!isEnglishLetter && !isDigit)
            {
                return false;
            }
        }

        return true;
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
