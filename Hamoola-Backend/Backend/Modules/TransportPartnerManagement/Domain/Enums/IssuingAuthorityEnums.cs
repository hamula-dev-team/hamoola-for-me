namespace Hamoola.TransportPartnerManagement.Domain.Enums;

public enum IssuingAuthorityType
{
    CentralAuthority = 1,
    MinistryOffice = 2,
    GovernorateBranch = 3,
    DelegatedLocalAuthority = 4
}

public enum IssuingAuthorityGeographicScope
{
    National = 1,
    Governorate = 2,
    Regional = 3
}

public enum IssuingAuthorityStatus
{
    Active = 1,
    Suspended = 2,
    Inactive = 3
}
