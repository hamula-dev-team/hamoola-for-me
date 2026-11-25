namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Supported client channels for registration and account-type compatibility enforcement.
/// NOTE: Channel headers are untrusted client metadata used strictly for compatibility validation,
/// never as an independent authorization or permission-granting mechanism.
/// </summary>
public enum ClientChannel
{
    Mobile = 1,
    CompanyWeb = 2,
    OfficeWeb = 3,
    TransportCompanyWeb = 4,
    AdminWeb = 5
}

