namespace Hamoola.Identity.Domain.Entities;

public class OtpSendLog
{
    public Guid Id { get; set; }

    public string PhoneNumber { get; set; } = string.Empty;

    public DateTimeOffset SentAtUtc { get; set; }
}

