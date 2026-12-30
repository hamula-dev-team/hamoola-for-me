using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Represents a configured Hamoola application portal in <c>identity.portals</c>.
/// </summary>
public sealed class Portal
{
    private Portal() { }

    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public PortalCategory PortalCategory { get; private set; }
    public PortalAuthMethod AllowedAuthMethod { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public uint RowVersion { get; private set; }

    public void ToggleActive() => IsActive = !IsActive;
}
