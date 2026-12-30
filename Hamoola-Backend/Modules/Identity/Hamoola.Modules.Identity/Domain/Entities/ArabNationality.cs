namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Represents an ISO alpha-2 Arab nationality and dial-code reference entry in <c>identity.nationalities</c>.
/// </summary>
public sealed class ArabNationality
{
    private ArabNationality() { }

    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string? DialCode { get; private set; }
    public string? CountryNameAr { get; private set; }
    public string? CountryNameEn { get; private set; }
    public int PhoneMinLength { get; private set; } = 8;
    public int PhoneMaxLength { get; private set; } = 12;
    public int DisplayOrder { get; private set; } = 100;
    public bool IsActive { get; private set; }
    public uint RowVersion { get; private set; }

    public static ArabNationality Create(
        string code,
        string nameAr,
        string nameEn,
        string? dialCode = null,
        string? countryNameAr = null,
        string? countryNameEn = null,
        int phoneMinLength = 8,
        int phoneMaxLength = 12,
        int displayOrder = 100)
        => new()
        {
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            DialCode = string.IsNullOrWhiteSpace(dialCode) ? null : dialCode.Trim(),
            CountryNameAr = string.IsNullOrWhiteSpace(countryNameAr) ? null : countryNameAr.Trim(),
            CountryNameEn = string.IsNullOrWhiteSpace(countryNameEn) ? null : countryNameEn.Trim(),
            PhoneMinLength = phoneMinLength,
            PhoneMaxLength = phoneMaxLength,
            DisplayOrder = displayOrder,
            IsActive = true
        };

    public void Update(string nameAr, string nameEn)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
    }

    public void ToggleActive() => IsActive = !IsActive;
}
