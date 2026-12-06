namespace Hamoola.TransportPartnerManagement.Domain.Enums;

public enum EntityLegalNature
{
    SoleProprietorship = 1,
    Company = 2
}

public enum TransportOfficeActivityKind
{
    CargoTransportOffice = 1,
    CargoTransportAgency = 2
}

public enum TransportOfficeAuthorizationStatus
{
    NotApproved = 0,
    Approved = 1,
    Suspended = 2,
    Revoked = 3
}
