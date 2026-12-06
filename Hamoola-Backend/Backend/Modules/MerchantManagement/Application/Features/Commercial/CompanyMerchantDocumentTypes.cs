namespace Hamoola.MerchantManagement.Application.Features.Commercial;

public static class CompanyMerchantDocumentTypes
{
    public const string CommercialRegistryPdf = "CommercialRegistryPdf";
    public const string CommercialRegistryFront = "CommercialRegistryFront";
    public const string CommercialRegistryBack = "CommercialRegistryBack";
    public const string ArticlesOfAssociation = "ArticlesOfAssociation";
    public const string Bylaws = "Bylaws";
    public const string CombinedFormationDocument = "CombinedFormationDocument";
    public const string OtherFormationDocument = "OtherFormationDocument";
    public const string AdministrativeAppointmentDecision = "AdministrativeAppointmentDecision";
    public const string RepresentativeAuthorization = "RepresentativeAuthorization";
    public const string LegalPowerOfAttorney = "LegalPowerOfAttorney";
    public const string TaxCard = "TaxCard";

    public static readonly IReadOnlySet<string> AllAllowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        CommercialRegistryPdf,
        CommercialRegistryFront,
        CommercialRegistryBack,
        ArticlesOfAssociation,
        Bylaws,
        CombinedFormationDocument,
        OtherFormationDocument,
        AdministrativeAppointmentDecision,
        RepresentativeAuthorization,
        LegalPowerOfAttorney,
        TaxCard
    };

    public static readonly IReadOnlySet<string> AcceptedOfficialProofDocumentTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        CommercialRegistryPdf,
        CommercialRegistryFront,
        CommercialRegistryBack,
        ArticlesOfAssociation,
        Bylaws,
        CombinedFormationDocument,
        OtherFormationDocument,
        AdministrativeAppointmentDecision,
        RepresentativeAuthorization,
        LegalPowerOfAttorney
    };
}

