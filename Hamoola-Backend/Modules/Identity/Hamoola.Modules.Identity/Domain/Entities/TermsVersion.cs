using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Represents a versioned legal Terms and Conditions document in <c>identity.terms_versions</c>.
/// </summary>
public sealed class TermsVersion
{
    private TermsVersion() { }

    public Guid Id { get; private set; }
    public UserRole TargetRole { get; private set; }
    public string VersionCode { get; private set; } = string.Empty;
    public string TitleAr { get; private set; } = string.Empty;
    public string TitleEn { get; private set; } = string.Empty;
    public string ContentAr { get; private set; } = string.Empty;
    public string ContentEn { get; private set; } = string.Empty;
    public bool IsActive { get; private set; }
    public DateTimeOffset PublishedAt { get; private set; }
    public Guid? CreatedByStaffId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
}
