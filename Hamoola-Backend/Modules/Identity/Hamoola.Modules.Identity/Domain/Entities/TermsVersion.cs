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

    public static TermsVersion CreateActive(
        UserRole targetRole,
        string versionCode,
        string titleAr,
        string titleEn,
        string contentAr,
        string contentEn,
        Guid staffId,
        DateTimeOffset nowUtc)
        => new()
        {
            Id = Guid.CreateVersion7(),
            TargetRole = targetRole,
            VersionCode = versionCode.Trim(),
            TitleAr = titleAr.Trim(),
            TitleEn = titleEn.Trim(),
            ContentAr = contentAr.Trim(),
            ContentEn = contentEn.Trim(),
            IsActive = true,
            PublishedAt = nowUtc,
            CreatedByStaffId = staffId
        };

    public void Deactivate() => IsActive = false;
}
