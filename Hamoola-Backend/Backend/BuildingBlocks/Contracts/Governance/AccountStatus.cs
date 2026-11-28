namespace Hamoola.BuildingBlocks.Contracts.Governance;

/// <summary>
/// Centralized account status across all 6 approved account types in Hamoola:
/// Customer, IndividualMerchant, CompanyMerchant, Driver, TransportOffice, TransportCompany.
/// </summary>
public enum AccountStatus
{
    Active = 1,
    Suspended = 2,
    Disabled = 3
}

