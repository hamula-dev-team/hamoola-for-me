namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Approved draft/verification subject types across UserManagement, TransportResources, and Administration.
/// </summary>
public enum DraftSubjectType
{
    PersonalIdentity = 1,
    DriverLicense = 2,
    VehicleIntegrated = 3,
    VehicleTractor = 4,
    VehicleTrailer = 5,
    IndividualMerchantCommercial = 6,
    CompanyMerchantCommercial = 7,
    TransportOfficeFoundation = 8,
    TransportOfficeCargoOfficeLicense = 9,
    TransportOfficeCargoAgencyLicense = 10,
    TransportCompanyFoundation = 11,
    TransportCompanyLicense = 12
}

