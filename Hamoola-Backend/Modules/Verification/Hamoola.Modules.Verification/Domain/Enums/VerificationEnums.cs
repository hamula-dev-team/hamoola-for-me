namespace Hamoola.Modules.Verification.Domain.Enums;

public enum VerificationRequestType
{
    Dossier,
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
    PartiallyRejected,
    Cancelled
}

public enum VerificationSectionType
{
    PersonalId,
    DriverLicense,
    CommercialGuarantee,
    CompanyDocs,
    TransportLicense
}

public enum VerificationSectionStatus
{
    NotSubmitted,
    Draft,
    Submitted,
    Approved,
    Rejected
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

public enum DriverType
{
    Independent,
    Fleet
}

public enum LicenseCategory
{
    HeavyTransport,
    PublicWorks,
    MediumTransport
}

public enum CompanyRole
{
    BusinessShipper,
    TransportPartner
}

public enum QueueRestrictionReason
{
    UnlockedByAdmin,
    TakenOverByAdmin,
    Expired
}

public static class VerificationEnumCodec
{
    public static string ToDatabaseValue(VerificationRequestType value) => value switch
    {
        VerificationRequestType.Dossier => "DOSSIER",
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
        VerificationRequestStatus.PartiallyRejected => "PARTIALLY_REJECTED",
        VerificationRequestStatus.Cancelled => "CANCELLED",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    public static string ToDatabaseValue(VerificationSectionType value) => value switch
    {
        VerificationSectionType.PersonalId => "PERSONAL_ID",
        VerificationSectionType.DriverLicense => "DRIVER_LICENSE",
        VerificationSectionType.CommercialGuarantee => "COMMERCIAL_GUARANTEE",
        VerificationSectionType.CompanyDocs => "COMPANY_DOCS",
        VerificationSectionType.TransportLicense => "TRANSPORT_LICENSE",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    public static string ToDatabaseValue(VerificationSectionStatus value) => value switch
    {
        VerificationSectionStatus.NotSubmitted => "NOT_SUBMITTED",
        VerificationSectionStatus.Draft => "DRAFT",
        VerificationSectionStatus.Submitted => "SUBMITTED",
        VerificationSectionStatus.Approved => "APPROVED",
        VerificationSectionStatus.Rejected => "REJECTED",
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

    public static string ToDatabaseValue(DriverType value) => value switch
    {
        DriverType.Independent => "INDEPENDENT",
        DriverType.Fleet => "FLEET",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    public static string ToDatabaseValue(LicenseCategory value) => value switch
    {
        LicenseCategory.HeavyTransport => "HEAVY_TRANSPORT",
        LicenseCategory.PublicWorks => "PUBLIC_WORKS",
        LicenseCategory.MediumTransport => "MEDIUM_TRANSPORT",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    public static string ToDatabaseValue(CompanyRole value) => value switch
    {
        CompanyRole.BusinessShipper => "BUSINESS_SHIPPER",
        CompanyRole.TransportPartner => "TRANSPORT_PARTNER",
        _ => throw new ArgumentOutOfRangeException(nameof(value), value, null)
    };

    public static string ToDatabaseValue(QueueRestrictionReason value) => value switch
    {
        QueueRestrictionReason.UnlockedByAdmin => "UNLOCKED_BY_ADMIN",
        QueueRestrictionReason.TakenOverByAdmin => "TAKEN_OVER_BY_ADMIN",
        QueueRestrictionReason.Expired => "EXPIRED",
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
