using Hamoola.Modules.Profiles.Domain.Enums;

namespace Hamoola.Modules.Profiles.Domain.Entities;

/// <summary>
/// Verified shipper operational profile stored in <c>profiles.shippers</c>.
/// </summary>
public sealed class ShipperProfile
{
    private ShipperProfile()
    {
    }

    public Guid Id { get; private set; }
    public Guid PortalAccountId { get; private set; }
    public ShipperType ShipperType { get; private set; }
    public Guid PersonalIdentityId { get; private set; }
    public Guid? CommercialEntityId { get; private set; }
    public Guid SourceRequestId { get; private set; }
    public OperationalStatus OperationalStatus { get; private set; }
    public Guid ApprovedByStaffId { get; private set; }
    public DateTimeOffset ApprovedAt { get; private set; }
    public string? StatusReason { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
}
