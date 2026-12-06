namespace Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;

public static class TransportOfficeDocumentTypes
{
    // Foundation documents (Scope 1)
    public const string CommercialRegistryPdf = "CommercialRegistryPdf";
    public const string CommercialRegistryFront = "CommercialRegistryFront";
    public const string CommercialRegistryBack = "CommercialRegistryBack";
    public const string ArticlesOfAssociation = "ArticlesOfAssociation";
    public const string Bylaws = "Bylaws";
    public const string CombinedFormationDocument = "CombinedFormationDocument";
    public const string OtherFormationDocument = "OtherFormationDocument";
    public const string SoleProprietorshipFormationDocument = "SoleProprietorshipFormationDocument";
    public const string AdministrativeAppointmentDecision = "AdministrativeAppointmentDecision";
    public const string RepresentativeAuthorization = "RepresentativeAuthorization";
    public const string LegalPowerOfAttorney = "LegalPowerOfAttorney";
    public const string ChamberOfCommerceCard = "ChamberOfCommerceCard";

    // CargoTransportOffice license documents (Scope 2)
    public const string CargoOfficeLicensePdf = "CargoOfficeLicensePdf";
    public const string CargoOfficeLicenseFront = "CargoOfficeLicenseFront";
    public const string CargoOfficeLicenseBack = "CargoOfficeLicenseBack";

    // CargoTransportAgency license documents (Scope 3)
    public const string CargoAgencyLicensePdf = "CargoAgencyLicensePdf";
    public const string CargoAgencyLicenseFront = "CargoAgencyLicenseFront";
    public const string CargoAgencyLicenseBack = "CargoAgencyLicenseBack";

    public static readonly IReadOnlySet<string> FoundationAllowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        CommercialRegistryPdf,
        CommercialRegistryFront,
        CommercialRegistryBack,
        ArticlesOfAssociation,
        Bylaws,
        CombinedFormationDocument,
        OtherFormationDocument,
        SoleProprietorshipFormationDocument,
        AdministrativeAppointmentDecision,
        RepresentativeAuthorization,
        LegalPowerOfAttorney,
        ChamberOfCommerceCard
    };

    public static readonly IReadOnlySet<string> CargoOfficeLicenseAllowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        CargoOfficeLicensePdf,
        CargoOfficeLicenseFront,
        CargoOfficeLicenseBack
    };

    public static readonly IReadOnlySet<string> CargoAgencyLicenseAllowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        CargoAgencyLicensePdf,
        CargoAgencyLicenseFront,
        CargoAgencyLicenseBack
    };
}

