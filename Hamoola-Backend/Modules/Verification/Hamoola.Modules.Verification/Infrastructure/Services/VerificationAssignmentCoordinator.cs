using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;

namespace Hamoola.Modules.Verification.Infrastructure.Services;

internal sealed class VerificationAssignmentCoordinator(IVerificationQueueRepository repository)
    : IVerificationAssignmentCoordinator
{
    public Task<int> ReleaseAssignmentsForStaffAsync(Guid staffId, CancellationToken cancellationToken)
        => repository.ReleaseStaffAssignmentsAsync(staffId, cancellationToken);
}
