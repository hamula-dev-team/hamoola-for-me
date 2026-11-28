namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Approved nationality codes for the structured Personal Identity draft.
/// </summary>
public enum NationalityCode
{
    Yemeni = 1
}

/// <summary>
/// Structured 12-field Personal Identity payload for UserManagement drafts and official approved identity.
/// </summary>
public sealed record PersonalIdentityPayload
{
    public string FirstName { get; init; } = string.Empty;
    public string FatherName { get; init; } = string.Empty;
    public string GrandfatherName { get; init; } = string.Empty;
    public string FamilyName { get; init; } = string.Empty;
    public IdentityDocumentType IdentityType { get; init; } = IdentityDocumentType.NationalIdCard;
    public NationalityCode Nationality { get; init; } = NationalityCode.Yemeni;
    public string NationalId { get; init; } = string.Empty;
    public string IssuingAuthority { get; init; } = string.Empty;
    public DateOnly IssueDate { get; init; }
    public DateOnly ExpiryDate { get; init; }
    public string PlaceOfBirth { get; init; } = string.Empty;
    public DateOnly DateOfBirth { get; init; }
}

