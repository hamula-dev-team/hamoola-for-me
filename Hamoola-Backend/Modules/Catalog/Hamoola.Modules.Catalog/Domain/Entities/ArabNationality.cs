namespace Hamoola.Modules.Catalog.Domain.Entities;

/// <summary>
/// Represents an ISO alpha-2 Arab nationality reference entry in <c>catalog.arab_nationalities</c>.
/// </summary>
public sealed class ArabNationality
{
    private ArabNationality() { }

    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public bool IsActive { get; private set; }
}
