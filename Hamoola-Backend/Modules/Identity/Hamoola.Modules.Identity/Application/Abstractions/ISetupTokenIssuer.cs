using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record SetupTokenResult(string Token, DateTimeOffset ExpiresAt);

public interface ISetupTokenIssuer
{
    SetupTokenResult IssuePasswordSetupToken(
        Guid userId,
        Guid portalAccountId,
        UserRole role,
        string portalCode,
        OtpPurpose sourcePurpose,
        int lifetimeMinutes);
}
