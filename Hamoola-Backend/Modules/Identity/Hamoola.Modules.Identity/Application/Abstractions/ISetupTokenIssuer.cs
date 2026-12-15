using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record SetupTokenResult(string Token, DateTimeOffset ExpiresAt);

public sealed record ValidatedSetupToken(
    Guid UserId,
    Guid PortalAccountId,
    Guid OtpId,
    UserRole Role,
    string PortalCode,
    OtpPurpose SourcePurpose);

public interface ISetupTokenIssuer
{
    SetupTokenResult IssuePasswordSetupToken(
        Guid userId,
        Guid portalAccountId,
        Guid otpId,
        UserRole role,
        string portalCode,
        OtpPurpose sourcePurpose,
        int lifetimeMinutes);
}

public interface ISetupTokenValidator
{
    bool TryValidate(string token, out ValidatedSetupToken? claims);
}
