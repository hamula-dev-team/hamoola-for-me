using Hamoola.Modules.Profiles.Domain.Enums;

namespace Hamoola.Modules.Profiles.Domain.Entities;

/// <summary>
/// Verified commercial entity stored in <c>profiles.companies</c>.
/// </summary>
public sealed class CompanyProfile
{
    private CompanyProfile()
    {
    }

    public Guid Id { get; private set; }
    public Guid PersonalIdentityId { get; private set; }
    public Guid SourceRequestId { get; private set; }
    public string EnterpriseName { get; private set; } = string.Empty;
    public string CommercialRegistrationNumber { get; private set; } = string.Empty;
    public DateOnly CrExpiryDate { get; private set; }
    public OperationalStatus OperationalStatus { get; private set; }
    public Guid ApprovedByStaffId { get; private set; }
    public DateTimeOffset ApprovedAt { get; private set; }
    public string? StatusReason { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
}
