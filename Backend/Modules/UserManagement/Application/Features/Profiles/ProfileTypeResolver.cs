using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class ProfileTypeResolver : IProfileTypeResolver
{
    public UserProfileType? Resolve(UserAccountType accountType, RequesterProfileType? requesterProfileType) =>
        (accountType, requesterProfileType) switch
    {
        (UserAccountType.ServiceRequester, RequesterProfileType.IndividualRequester) => UserProfileType.IndividualRequester,
        (UserAccountType.ServiceRequester, RequesterProfileType.CommercialRequester) => UserProfileType.CommercialRequester,
        (UserAccountType.Driver, null) => UserProfileType.Driver,
        (UserAccountType.TransportOffice, null) => UserProfileType.TransportOffice,
        _ => null
    };
}
