using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Shared;

/// <summary>Centralizes role-based authorization checks for Geography catalog endpoints.</summary>
internal sealed class GeographyAccessGuard(ICurrentActorContext actorContext)
{
    public DomainError? EnsureAuthorized()
    {
        if (!actorContext.IsAuthenticated || actorContext.ActorUserId is null)
        {
            return new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized);
        }

        if (!actorContext.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin))
        {
            return new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        return null;
    }
}
