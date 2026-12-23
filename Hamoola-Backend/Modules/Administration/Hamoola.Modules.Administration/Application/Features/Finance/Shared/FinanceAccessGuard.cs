using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Administration.Application.Features.Finance.Shared;

/// <summary>Centralizes role-based authorization checks for Finance Administration endpoints (SuperAdmin &amp; FinanceAdmin only).</summary>
internal sealed class FinanceAccessGuard(ICurrentActorContext actorContext)
{
    public DomainError? EnsureAuthorized()
    {
        if (!actorContext.IsAuthenticated || actorContext.ActorUserId is null)
        {
            return new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized);
        }

        if (!actorContext.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.FinanceAdmin))
        {
            return new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        return null;
    }
}
