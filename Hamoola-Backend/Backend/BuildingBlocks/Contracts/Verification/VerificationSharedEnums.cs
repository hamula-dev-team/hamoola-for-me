namespace Hamoola.BuildingBlocks.Contracts.Verification;

public enum IdentityDocumentType
{
    NationalId,
    Passport,
    NationalIdCard
}

public enum UserAccountType
{
    Customer,
    IndividualMerchant,
    CompanyMerchant,
    Driver,
    TransportOffice,
    TransportCompany
}

public enum RepresentationBasis
{
    CompanyDocuments = 1,
    AdministrativeAppointment = 2,
    CompanyAuthorization = 3,
    LegalPowerOfAttorney = 4
}

public enum RepresentativeStatus
{
    Pending = 0,
    Active = 1,
    Suspended = 2
}
