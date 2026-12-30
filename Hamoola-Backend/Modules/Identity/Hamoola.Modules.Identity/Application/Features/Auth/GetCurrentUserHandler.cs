using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed class GetCurrentUserHandler(IAuthRepository repository, TimeProvider timeProvider)
{
    public async Task<Result<AuthenticatedUserDto>> HandleAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return Result.Failure<AuthenticatedUserDto>(DomainError.Unauthorized(IdentityErrors.AuthMeUnauthorized));
        }

        var (user, account) = await repository.FindUserAndAccountReadOnlyAsync(userId, cancellationToken);
        if (user is null || account is null)
        {
            return Result.Failure<AuthenticatedUserDto>(DomainError.NotFound(IdentityErrors.AuthMeAccountNotFound));
        }

        var accessError = UserAccessGuard.EvaluateMe(user, account, timeProvider.GetUtcNow());
        if (accessError is not null)
        {
            return Result.Failure<AuthenticatedUserDto>(accessError);
        }

        return Result.Success(AuthenticatedUserDto.FromEntities(user, account));
    }
}
