using Hamoola.Modules.Profiles.Domain.Enums;

namespace Hamoola.Modules.Profiles.Domain.Entities;

/// <summary>
/// Verified natural-person identity record promoted to <c>profiles.identities</c>.
/// </summary>
public sealed class PersonalIdentity
{
    private PersonalIdentity()
    {
    }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid SourceRequestId { get; private set; }
    public string FirstName { get; private set; } = string.Empty;
    public string SecondName { get; private set; } = string.Empty;
    public string ThirdName { get; private set; } = string.Empty;
    public string LastName { get; private set; } = string.Empty;
    public IdDocumentType IdDocumentType { get; private set; }
    public string NationalityCode { get; private set; } = string.Empty;
    public string IdNumber { get; private set; } = string.Empty;
    public string IdIssuingAuthority { get; private set; } = string.Empty;
    public DateOnly IdIssueDate { get; private set; }
    public DateOnly IdExpiryDate { get; private set; }
    public string PlaceOfBirth { get; private set; } = string.Empty;
    public DateOnly DateOfBirth { get; private set; }
    public OperationalStatus OperationalStatus { get; private set; }
    public Guid ApprovedByStaffId { get; private set; }
    public DateTimeOffset ApprovedAt { get; private set; }
    public string? StatusReason { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
}
