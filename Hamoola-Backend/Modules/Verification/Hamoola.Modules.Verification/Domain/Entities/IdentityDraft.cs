namespace Hamoola.Modules.Verification.Domain.Entities;

public sealed class IdentityDraft
{
    private IdentityDraft()
    {
    }

    public Guid RequestId { get; private set; }
    public string? FirstName { get; private set; }
    public string? SecondName { get; private set; }
    public string? ThirdName { get; private set; }
    public string? LastName { get; private set; }
    public string? IdDocumentType { get; private set; }
    public string? NationalityCode { get; private set; }
    public string? IdNumber { get; private set; }
    public string? IdIssuingAuthority { get; private set; }
    public DateOnly? IdIssueDate { get; private set; }
    public DateOnly? IdExpiryDate { get; private set; }
    public string? PlaceOfBirth { get; private set; }
    public DateOnly? DateOfBirth { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public static readonly string[] RequiredPersonalIdDocumentTypes =
    [
        "ID_FRONT",
        "ID_BACK",
        "SELFIE_WITH_ID"
    ];

    public static IdentityDraft Create(
        Guid requestId,
        string firstName,
        string secondName,
        string thirdName,
        string lastName,
        string nationalityCode,
        string idNumber,
        string idIssuingAuthority,
        DateOnly idIssueDate,
        DateOnly idExpiryDate,
        string placeOfBirth,
        DateOnly dateOfBirth,
        DateTimeOffset nowUtc)
    {
        var draft = new IdentityDraft
        {
            RequestId = requestId,
            IdDocumentType = "NATIONAL_ID",
            CreatedAt = nowUtc
        };
        draft.Update(
            firstName,
            secondName,
            thirdName,
            lastName,
            nationalityCode,
            idNumber,
            idIssuingAuthority,
            idIssueDate,
            idExpiryDate,
            placeOfBirth,
            dateOfBirth,
            nowUtc);
        return draft;
    }

    public void Update(
        string firstName,
        string secondName,
        string thirdName,
        string lastName,
        string nationalityCode,
        string idNumber,
        string idIssuingAuthority,
        DateOnly idIssueDate,
        DateOnly idExpiryDate,
        string placeOfBirth,
        DateOnly dateOfBirth,
        DateTimeOffset nowUtc)
    {
        FirstName = NormalizeText(firstName);
        SecondName = NormalizeText(secondName);
        ThirdName = NormalizeText(thirdName);
        LastName = NormalizeText(lastName);
        IdDocumentType = "NATIONAL_ID";
        NationalityCode = nationalityCode.Trim().ToUpperInvariant();
        IdNumber = idNumber.Trim();
        IdIssuingAuthority = NormalizeText(idIssuingAuthority);
        IdIssueDate = idIssueDate;
        IdExpiryDate = idExpiryDate;
        PlaceOfBirth = NormalizeText(placeOfBirth);
        DateOfBirth = dateOfBirth;
        UpdatedAt = nowUtc;
    }

    public static bool AreValidNames(params string?[] names)
        => names.All(n => !string.IsNullOrWhiteSpace(n) && NormalizeText(n).Length is >= 2 and <= 50);

    public static bool IsValidIdNumber(string? idNumber)
    {
        if (string.IsNullOrWhiteSpace(idNumber)) return false;
        var trimmed = idNumber.Trim();
        if (trimmed.Length > 30) return false;
        foreach (var ch in trimmed)
        {
            var allowed = ch is (>= 'A' and <= 'Z') or (>= 'a' and <= 'z') or (>= '0' and <= '9') or '-';
            if (!allowed) return false;
        }
        return true;
    }

    public static string NormalizeText(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var parts = raw.Trim().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        return string.Join(' ', parts);
    }
}
