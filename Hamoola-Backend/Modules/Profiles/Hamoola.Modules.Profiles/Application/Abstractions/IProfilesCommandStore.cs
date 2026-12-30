namespace Hamoola.Modules.Profiles.Application.Abstractions;

public enum ProfileOperationalTarget
{
    Shipper,
    Driver,
    Partner
}

public enum OperationalStatusUpdateOutcomeKind
{
    Updated,
    NotFound,
    ConcurrencyConflict,
    ParentUserBlocked,
    ParentUserLockedForActivation,
    NoOpTransition,
    InvalidTransitionRevokedToSuspended,
    SuperAdminRequiredForRestore
}

public sealed record OperationalStatusUpdateResult(
    OperationalStatusUpdateOutcomeKind Outcome,
    string? NewRowVersion = null,
    DateTimeOffset? UpdatedAt = null);

public interface IProfilesCommandStore
{
    Task<OperationalStatusUpdateResult> UpdateOperationalStatusAsync(
        ProfileOperationalTarget target,
        Guid profileId,
        string operationalStatus,
        string? statusReason,
        uint expectedRowVersion,
        bool isSuperAdmin,
        CancellationToken cancellationToken);
}
