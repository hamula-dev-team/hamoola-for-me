namespace Hamoola.Modules.Verification.Domain.Enums;

public enum VerificationRequestType
{
    PersonalId,
    Driver,
    Company
}

public enum VerificationRequestStatus
{
    Draft,
    Submitted,
    Approved,
    Rejected,
    Cancelled
}

public enum VerificationDocumentType
{
    IdFront,
    IdBack,
    SelfieWithId,
    LicenseFront,
    LicenseBack,
    CommercialGuarantee,
    CrFront,
    CrBack,
    CrPdf,
    TaxCard,
    TransportLicense
}

public static class VerificationEnumCodec
{
    public static string ToDatabaseValue(VerificationRequestType value) => value switch
    {
        VerificationRequestType.PersonalId => "PERSONAL_ID",
        VerificationRequestType.Driver => "DRIVER",
        VerificationRequestType.Company => "COMPANY",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    public static string ToDatabaseValue(VerificationRequestStatus value) => value switch
    {
        VerificationRequestStatus.Draft => "DRAFT",
        VerificationRequestStatus.Submitted => "SUBMITTED",
        VerificationRequestStatus.Approved => "APPROVED",
        VerificationRequestStatus.Rejected => "REJECTED",
        VerificationRequestStatus.Cancelled => "CANCELLED",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    public static string ToDatabaseValue(VerificationDocumentType value) => value switch
    {
        VerificationDocumentType.IdFront => "ID_FRONT",
        VerificationDocumentType.IdBack => "ID_BACK",
        VerificationDocumentType.SelfieWithId => "SELFIE_WITH_ID",
        VerificationDocumentType.LicenseFront => "LICENSE_FRONT",
        VerificationDocumentType.LicenseBack => "LICENSE_BACK",
        VerificationDocumentType.CommercialGuarantee => "COMMERCIAL_GUARANTEE",
        VerificationDocumentType.CrFront => "CR_FRONT",
        VerificationDocumentType.CrBack => "CR_BACK",
        VerificationDocumentType.CrPdf => "CR_PDF",
        VerificationDocumentType.TaxCard => "TAX_CARD",
        VerificationDocumentType.TransportLicense => "TRANSPORT_LICENSE",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    public static bool TryParse<TEnum>(string? raw, out TEnum value) where TEnum : struct, Enum
    {
        value = default;
        if (string.IsNullOrWhiteSpace(raw))
        {
            return false;
        }

        var normalized = raw.Trim().Replace("_", string.Empty, StringComparison.Ordinal);
        return Enum.TryParse(normalized, ignoreCase: true, out value);
    }
}
