namespace Hamoola.Identity.Domain.Entities;

public class ProvisioningRequest
{
    public Guid ProvisioningRequestId { get; set; }

    public Guid RegistrationBindingId { get; set; }

    public Guid IdentityUserId { get; set; }

    public byte[] RequestFingerprint { get; set; } = [];

    public string PhoneNumberE164 { get; set; } = string.Empty;

    public DateTimeOffset CreatedAtUtc { get; set; }
}

