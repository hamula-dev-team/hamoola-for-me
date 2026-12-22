namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Represents an ISO alpha-2 Arab nationality reference entry in <c>identity.nationalities</c>.
/// </summary>
public sealed class ArabNationality
{
    private ArabNationality() { }

    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public bool IsActive { get; private set; }

    public static ArabNationality Create(string code, string nameAr, string nameEn)
        => new()
        {
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            IsActive = true
        };

    public void Update(string nameAr, string nameEn)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
    }

    public void ToggleActive() => IsActive = !IsActive;
}
