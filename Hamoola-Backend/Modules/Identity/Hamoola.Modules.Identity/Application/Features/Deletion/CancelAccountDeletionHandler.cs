using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;

namespace Hamoola.Modules.Identity.Application.Features.Deletion;

/// <summary>Cancels a pending user account deletion request and restores the account to active status.</summary>
public sealed class CancelAccountDeletionHandler(
    IAccountDeletionRepository deletionRepository,
    TimeProvider timeProvider)
{
    public Task<Result> HandleAsync(Guid userId, CancellationToken cancellationToken)
        => deletionRepository.CancelDeletionAsync(userId, timeProvider.GetUtcNow(), cancellationToken);
}
