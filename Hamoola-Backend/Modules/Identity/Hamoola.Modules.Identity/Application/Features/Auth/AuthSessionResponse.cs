using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record AuthenticatedUserDto(
    Guid UserId,
    Guid PortalAccountId,
    string CustomerCode,
    string PortalCode,
    string Role,
    string AccountType,
    string VerificationStatus,
    string AccountStatus,
    string GlobalStatus,
    string FirstName,
    string SecondName,
    string ThirdName,
    string LastName,
    string FullName,
    string CountryCode,
    string PhoneNumber,
    bool IsPhoneVerified,
    string PreferredLanguage,
    DateTimeOffset? LastLoginAt)
{
    public static AuthenticatedUserDto FromEntities(User user, UserPortalAccount account)
        => new(
            user.Id,
            account.Id,
            user.CustomerCode,
            account.PortalCode,
            IdentityEnumCodec.ToDatabaseValue(user.PrimaryRole),
            IdentityEnumCodec.ToDatabaseValue(account.AccountType),
            IdentityEnumCodec.ToDatabaseValue(account.VerificationStatus),
            IdentityEnumCodec.ToDatabaseValue(account.AccountStatus),
            IdentityEnumCodec.ToDatabaseValue(user.GlobalStatus),
            user.FirstName,
            user.SecondName,
            user.ThirdName,
            user.LastName,
            user.FullName,
            user.CountryCode,
            user.PhoneNumber,
            user.IsPhoneVerified,
            user.PreferredLanguage,
            user.LastLoginAt);
}

public sealed record AuthSessionResponse(
    string AccessToken,
    string TokenType,
    DateTimeOffset ExpiresAt,
    AuthenticatedUserDto User,
    string? RefreshToken = null,
    DateTimeOffset? RefreshExpiresAt = null);
