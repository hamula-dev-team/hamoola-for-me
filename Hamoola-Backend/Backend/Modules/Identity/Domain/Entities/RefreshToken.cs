namespace Hamoola.Identity.Domain.Entities;

public class RefreshToken
{
    public Guid Id { get; set; }

    public Guid SessionId { get; set; }

    public byte[] TokenHash { get; set; } = [];

    public Guid TokenFamilyId { get; set; }

    public Guid? ReplacedByTokenId { get; set; }

    public DateTimeOffset? RotatedAtUtc { get; set; }

    public bool IsRevoked { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; }

    public DateTimeOffset ExpiresAtUtc { get; set; }

    public DateTimeOffset? RevokedAtUtc { get; set; }

    public UserSession? Session { get; set; }
}

