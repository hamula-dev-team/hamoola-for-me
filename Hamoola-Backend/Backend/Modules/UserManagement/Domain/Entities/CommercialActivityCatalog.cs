namespace Hamoola.UserManagement.Domain.Entities;

public enum CommercialActivityCategory
{
    Transport = 1,
    Shipping = 2,
    Logistics = 3,
    CustomsAndHandling = 4,
    FreightDistribution = 5
}

public sealed class CommercialActivityCatalog
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string Code { get; set; } = string.Empty;
    public string NameAr { get; set; } = string.Empty;
    public string NameEn { get; set; } = string.Empty;
    public CommercialActivityCategory Category { get; set; }
    public bool IsEligibleForMerchant { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}

