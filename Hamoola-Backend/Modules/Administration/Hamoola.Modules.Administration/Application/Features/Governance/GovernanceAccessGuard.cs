using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Administration.Application.Features.Governance;

/// <summary>Enforces strict SuperAdmin-only access for Governance Policies and System Settings mutations.</summary>
internal sealed class GovernanceAccessGuard(ICurrentActorContext actorContext)
{
    public DomainError? EnsureSuperAdmin()
    {
        if (!actorContext.IsAuthenticated || actorContext.ActorUserId is null)
        {
            return new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized);
        }

        if (!actorContext.IsInAnyRole(HamoolaActorRoles.SuperAdmin))
        {
            return new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        return null;
    }

    public DomainError? EnsureFinanceAdminOrSuperAdmin()
    {
        if (!actorContext.IsAuthenticated || actorContext.ActorUserId is null)
        {
            return new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized);
        }

        if (!actorContext.IsInAnyRole(HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin))
        {
            return new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        return null;
    }
}
