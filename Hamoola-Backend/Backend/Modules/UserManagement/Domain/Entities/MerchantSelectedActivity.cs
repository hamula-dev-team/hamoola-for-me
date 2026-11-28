namespace Hamoola.UserManagement.Domain.Entities;

public sealed class MerchantSelectedActivity
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserProfileId { get; set; }
    public Guid ActivityCatalogId { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }

    public UserProfile? UserProfile { get; set; }
    public CommercialActivityCatalog? ActivityCatalog { get; set; }
}

