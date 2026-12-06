using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public static class ChannelAccountTypePolicy
{
    public static ClientChannel GetRequiredChannel(UserAccountType accountType) => accountType switch
    {
        UserAccountType.Customer => ClientChannel.Mobile,
        UserAccountType.IndividualMerchant => ClientChannel.Mobile,
        UserAccountType.CompanyMerchant => ClientChannel.CompanyWeb,
        UserAccountType.Driver => ClientChannel.Mobile,
        UserAccountType.TransportOffice => ClientChannel.OfficeWeb,
        UserAccountType.TransportCompany => ClientChannel.OfficeWeb,
        _ => throw new ArgumentOutOfRangeException(nameof(accountType), accountType, "Unsupported account type.")
    };

    public static bool IsAllowed(UserAccountType accountType, ClientChannel channel) =>
        Enum.IsDefined(accountType) && GetRequiredChannel(accountType) == channel;

    public static IReadOnlyList<UserAccountType> GetAllowedAccountTypes(ClientChannel channel) => channel switch
    {
        ClientChannel.Mobile => [UserAccountType.Customer, UserAccountType.IndividualMerchant, UserAccountType.Driver],
        ClientChannel.CompanyWeb => [UserAccountType.CompanyMerchant],
        ClientChannel.OfficeWeb => [UserAccountType.TransportOffice, UserAccountType.TransportCompany],
#pragma warning disable CS0618
        ClientChannel.TransportCompanyWeb => [],
#pragma warning restore CS0618
        ClientChannel.AdminWeb => [],
        _ => []
    };
}

