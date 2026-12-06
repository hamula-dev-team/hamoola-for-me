using Hamoola.Administration.Domain.Entities;

namespace Hamoola.Administration.Application.Interfaces;

/// <summary>
/// Unified dispatcher responsible for Checkpoint lease acquisition/verification,
/// SharedTransaction coordination with UserManagement, Fencing checks, audit persistence,
/// and deterministic failure/exhaustion state transitions across VerificationDecisionService,
/// VerificationRetryWorker, and AdminOverrideService.
/// </summary>
public interface IVerificationDecisionExecutionDispatcher
{
    TimeSpan InitialLeaseDuration { get; }
    TimeSpan PendingStallThreshold { get; }

    Task<VerificationDecision> ExecuteWithLeaseAsync(
        Guid decisionId,
        string leaseOwner,
        Guid leaseToken,
        bool isRetryAttempt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default);
}

