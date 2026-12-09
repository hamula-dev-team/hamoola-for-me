namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Supported client channels for registration and account-type compatibility enforcement.
/// NOTE: Channel headers are untrusted client metadata used strictly for compatibility validation,
/// never as an independent authorization or permission-granting mechanism.
/// </summary>
public enum ClientChannel
{
    Mobile = 1,
    [Obsolete("Replaced by WebPlatform per CAND-001 Q2.3. Retained for backward compatibility of historical records only.")]
    CompanyWeb = 2,
    [Obsolete("Replaced by PartnerWeb per CAND-001 Q2.3. Retained for backward compatibility of historical records only.")]
    OfficeWeb = 3,
    [Obsolete("Unified under OfficeWeb per DEC-COMP-01 and replaced by PartnerWeb per CAND-001 Q2.3. Retained for backward compatibility of historical records only.")]
    TransportCompanyWeb = 4,
    AdminWeb = 5,
    WebPlatform = 6,
    PartnerWeb = 7
}

public static class ClientChannelExtensions
{
    public static bool IsActiveRegistrationChannel(this ClientChannel channel) => channel is
        ClientChannel.Mobile or
        ClientChannel.WebPlatform or
        ClientChannel.PartnerWeb or
        ClientChannel.AdminWeb;
}

