using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Domain.Entities;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public enum SetPasswordPersistenceStatus
{
    Completed = 1,
    InvalidChallenge = 2,
    TokenAlreadyUsed = 3,
    PasswordAlreadySet = 4
}

public sealed record SetPasswordPersistenceResult(
    SetPasswordPersistenceStatus Status,
    User? User = null,
    UserPortalAccount? PortalAccount = null);

public sealed record LoginEvaluationOutcome<T>(
    Result<T> Result,
    bool PersistChanges);

public interface IAuthRepository
{
    Task<SetPasswordPersistenceResult> CompleteRegistrationPasswordAsync(
        Guid userId,
        Guid portalAccountId,
        Guid otpId,
        Func<User, string> hashPassword,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<Result<T>> ExecuteLoginTransactionAsync<T>(
        string countryCode,
        string phoneNumber,
        Func<User?, UserPortalAccount?, LoginEvaluationOutcome<T>> evaluate,
        CancellationToken cancellationToken);

    Task<(User? User, UserPortalAccount? Account)> FindUserAndAccountReadOnlyAsync(
        Guid userId,
        CancellationToken cancellationToken);
}
