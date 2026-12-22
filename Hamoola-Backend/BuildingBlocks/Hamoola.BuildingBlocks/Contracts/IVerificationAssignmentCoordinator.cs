namespace Hamoola.BuildingBlocks.Contracts;

/// <summary>
/// Cross-module coordination contract for releasing active verification queue
/// assignments when an internal staff member is deactivated or transfers departments.
/// </summary>
public interface IVerificationAssignmentCoordinator
{
    Task<int> ReleaseAssignmentsForStaffAsync(Guid staffId, CancellationToken cancellationToken);
}
