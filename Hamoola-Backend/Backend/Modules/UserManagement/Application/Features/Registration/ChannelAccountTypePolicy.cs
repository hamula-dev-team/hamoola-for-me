using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public static class ChannelAccountTypePolicy
{
    public static ClientChannel GetRequiredChannel(UserAccountType accountType) => accountType switch
    {
        UserAccountType.Customer => ClientChannel.Mobile,
        UserAccountType.IndividualMerchant => ClientChannel.Mobile,
        UserAccountType.CompanyMerchant => ClientChannel.WebPlatform,
        UserAccountType.Driver => ClientChannel.Mobile,
        UserAccountType.TransportOffice => ClientChannel.PartnerWeb,
        UserAccountType.TransportCompany => ClientChannel.PartnerWeb,
        _ => throw new ArgumentOutOfRangeException(nameof(accountType), accountType, "Unsupported account type.")
    };

    public static bool IsAllowed(UserAccountType accountType, ClientChannel channel) =>
        Enum.IsDefined(accountType) &&
        channel.IsActiveRegistrationChannel() &&
        GetRequiredChannel(accountType) == channel;

    public static IReadOnlyList<UserAccountType> GetAllowedAccountTypes(ClientChannel channel) => channel switch
    {
        ClientChannel.Mobile => [UserAccountType.Customer, UserAccountType.IndividualMerchant, UserAccountType.Driver],
        ClientChannel.WebPlatform => [UserAccountType.CompanyMerchant],
        ClientChannel.PartnerWeb => [UserAccountType.TransportOffice, UserAccountType.TransportCompany],
        ClientChannel.AdminWeb => [],
        _ => []
    };
}

