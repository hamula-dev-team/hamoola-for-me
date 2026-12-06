using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class ProfileTypeResolver : IProfileTypeResolver
{
    public UserProfileType? Resolve(UserAccountType accountType) => accountType switch
    {
        UserAccountType.Customer => UserProfileType.Customer,
        UserAccountType.IndividualMerchant => UserProfileType.IndividualMerchant,
        UserAccountType.CompanyMerchant => UserProfileType.CompanyMerchant,
        UserAccountType.Driver => UserProfileType.Driver,
        UserAccountType.TransportOffice => UserProfileType.TransportOffice,
        UserAccountType.TransportCompany => UserProfileType.TransportCompany,
        _ => null
    };
}
