using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed class GetCurrentUserHandler(IAuthRepository repository)
{
    public async Task<Result<AuthenticatedUserDto>> HandleAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return Result.Failure<AuthenticatedUserDto>(Error.Unauthorized(IdentityErrors.AuthMeUnauthorized));
        }

        var (user, account) = await repository.FindUserAndAccountReadOnlyAsync(userId, cancellationToken);
        if (user is null || account is null)
        {
            return Result.Failure<AuthenticatedUserDto>(Error.NotFound(IdentityErrors.AuthMeAccountNotFound));
        }

        if (user.GlobalStatus == UserGlobalStatus.Banned || user.GlobalStatus == UserGlobalStatus.Locked)
        {
            return Result.Failure<AuthenticatedUserDto>(Error.Forbidden(IdentityErrors.AuthMeAccountBanned));
        }

        if (account.AccountStatus != PortalAccountStatus.Active)
        {
            return Result.Failure<AuthenticatedUserDto>(Error.Forbidden(IdentityErrors.AuthMeAccountSuspended));
        }

        return Result.Success(AuthenticatedUserDto.FromEntities(user, account));
    }
}
