using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Domain.Entities;

namespace Hamoola.Modules.Identity.Application.Abstractions;

/// <summary>
/// Persistence port for external user account deletion request and cancellation workflows.
/// </summary>
public interface IAccountDeletionRepository
{
    Task<Result> RequestDeletionAsync(
        Guid userId,
        string? userReason,
        Func<User, bool> verifyCurrentPassword,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<Result> CancelDeletionAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);
}
