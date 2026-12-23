using Hamoola.Modules.Profiles.Domain.Enums;

namespace Hamoola.Modules.Profiles.Domain.Entities;

/// <summary>
/// Verified transport partner operational profile stored in <c>profiles.partners</c>.
/// </summary>
public sealed class PartnerProfile
{
    private PartnerProfile()
    {
    }

    public Guid Id { get; private set; }
    public Guid PortalAccountId { get; private set; }
    public Guid CommercialEntityId { get; private set; }
    public Guid SourceRequestId { get; private set; }
    public string CompanyCode { get; private set; } = string.Empty;
    public string TransportLicenseNumber { get; private set; } = string.Empty;
    public DateOnly TransportLicenseExpiryDate { get; private set; }
    public OperationalStatus OperationalStatus { get; private set; }
    public Guid ApprovedByStaffId { get; private set; }
    public DateTimeOffset ApprovedAt { get; private set; }
    public string? StatusReason { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
}
