namespace Hamoola.Identity.Domain.Entities;

public class PhoneLockout
{
    public string PhoneNumber { get; set; } = string.Empty;

    public int LockoutLevel { get; set; } = 1;

    public DateTimeOffset LockedUntilUtc { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; }

    public DateTimeOffset UpdatedAtUtc { get; set; }
}

