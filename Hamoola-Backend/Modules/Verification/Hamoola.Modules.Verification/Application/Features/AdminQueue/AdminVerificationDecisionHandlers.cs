using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Domain;

namespace Hamoola.Modules.Verification.Application.Features.AdminQueue;

public sealed class ApproveVerificationRequestHandler(
    IVerificationQueueRepository queueRepository,
    IVerificationDecisionRepository decisionRepository,
    IUserIdentityCoordinator identityCoordinator,
    Hamoola.BuildingBlocks.Contracts.IVerificationQueueRealtimeNotifier? queueNotifier = null)
{
    public async Task<Result<ApproveVerificationOutcome>> HandleAsync(
        ApproveVerificationCommand command,
        CancellationToken cancellationToken)
    {
        if (command.RequestId == Guid.Empty || command.StaffId == Guid.Empty)
        {
            return Result.Failure<ApproveVerificationOutcome>(
                DomainError.Validation(VerificationErrors.AdminApproveInvalidInput));
        }

        var existing = await queueRepository.GetAdminVerificationRequestByIdAsync(command.RequestId, cancellationToken);
        if (existing is null)
        {
            return Result.Failure<ApproveVerificationOutcome>(
                DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        if (!string.Equals(existing.Status, "SUBMITTED", StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure<ApproveVerificationOutcome>(
                DomainError.Conflict(VerificationErrors.AdminApproveInvalidStatus));
        }

        var outcome = await decisionRepository.ApproveRequestAtomicAsync(
            command.RequestId,
            command.StaffId,
            command.VerifiedData,
            command.AssignmentVersion,
            cancellationToken);

        if (!outcome.Succeeded)
        {
            return Result.Failure<ApproveVerificationOutcome>(MapApproveError(outcome.ErrorCode));
        }

        if (string.Equals(outcome.RequestType, "PERSONAL_ID", StringComparison.OrdinalIgnoreCase))
        {
            var effectiveDraft = existing.ReviewDraftData is { Count: > 0 }
                ? MergeDraft(existing.SubmittedDraft, existing.ReviewDraftData)
                : existing.SubmittedDraft;

            var firstName = ResolveValue(command.VerifiedData, effectiveDraft, "first_name");
            var secondName = ResolveValue(command.VerifiedData, effectiveDraft, "second_name");
            var thirdName = ResolveValue(command.VerifiedData, effectiveDraft, "third_name");
            var lastName = ResolveValue(command.VerifiedData, effectiveDraft, "last_name");

            if (!string.IsNullOrWhiteSpace(firstName) &&
                !string.IsNullOrWhiteSpace(secondName) &&
                !string.IsNullOrWhiteSpace(thirdName) &&
                !string.IsNullOrWhiteSpace(lastName))
            {
                await identityCoordinator.SyncVerifiedFullNameAsync(
                    existing.UserId,
                    firstName,
                    secondName,
                    thirdName,
                    lastName,
                    cancellationToken);
            }
        }

        queueNotifier?.NotifyQueueChanged("REQUEST_APPROVED");
        return Result.Success(outcome);
    }

    private static IReadOnlyDictionary<string, string> MergeDraft(
        IReadOnlyDictionary<string, string> submitted,
        IReadOnlyDictionary<string, string> savedReviewDraft)
    {
        var merged = new Dictionary<string, string>(submitted, StringComparer.Ordinal);
        foreach (var (k, v) in savedReviewDraft)
        {
            if (!string.IsNullOrWhiteSpace(v))
            {
                merged[k] = v;
            }
        }
        return merged;
    }

    private static string? ResolveValue(
        IReadOnlyDictionary<string, string>? verified,
        IReadOnlyDictionary<string, string> draft,
        string key)
    {
        if (verified is not null && verified.TryGetValue(key, out var v) && !string.IsNullOrWhiteSpace(v))
        {
            return v.Trim();
        }
        return draft.TryGetValue(key, out var d) ? d.Trim() : null;
    }

    private static DomainError MapApproveError(string? code) => code switch
    {
        VerificationErrors.AdminQueueNotFound => DomainError.NotFound(VerificationErrors.AdminQueueNotFound),
        VerificationErrors.AdminApproveInvalidStatus => DomainError.Conflict(VerificationErrors.AdminApproveInvalidStatus),
        VerificationErrors.AdminApproveDuplicateIdNumber => DomainError.Conflict(VerificationErrors.AdminApproveDuplicateIdNumber),
        VerificationErrors.AdminApproveAssignmentConflict => DomainError.Conflict(VerificationErrors.AdminApproveAssignmentConflict),
        VerificationErrors.AdminApproveAssignmentStale => DomainError.Conflict(VerificationErrors.AdminApproveAssignmentStale),
        VerificationErrors.AdminApproveForbidden => DomainError.Forbidden(VerificationErrors.AdminApproveForbidden),
        _ => DomainError.Validation(VerificationErrors.AdminApproveInvalidInput)
    };
}

public sealed class RejectVerificationRequestHandler(
    IVerificationQueueRepository queueRepository,
    IVerificationDecisionRepository decisionRepository,
    Hamoola.BuildingBlocks.Contracts.IVerificationQueueRealtimeNotifier? queueNotifier = null)
{
    public async Task<Result<RejectVerificationOutcome>> HandleAsync(
        RejectVerificationCommand command,
        CancellationToken cancellationToken)
    {
        if (command.RequestId == Guid.Empty || command.StaffId == Guid.Empty || string.IsNullOrWhiteSpace(command.Reason))
        {
            return Result.Failure<RejectVerificationOutcome>(
                DomainError.Validation(VerificationErrors.AdminRejectReasonRequired));
        }

        var existing = await queueRepository.GetAdminVerificationRequestByIdAsync(command.RequestId, cancellationToken);
        if (existing is null)
        {
            return Result.Failure<RejectVerificationOutcome>(
                DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        if (!string.Equals(existing.Status, "SUBMITTED", StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure<RejectVerificationOutcome>(
                DomainError.Conflict(VerificationErrors.AdminRejectInvalidStatus));
        }

        var outcome = await decisionRepository.RejectRequestAtomicAsync(
            command.RequestId,
            command.StaffId,
            command.Reason.Trim(),
            command.AssignmentVersion,
            cancellationToken);

        if (!outcome.Succeeded)
        {
            return Result.Failure<RejectVerificationOutcome>(outcome.ErrorCode switch
            {
                VerificationErrors.AdminQueueNotFound => DomainError.NotFound(VerificationErrors.AdminQueueNotFound),
                VerificationErrors.AdminRejectInvalidStatus => DomainError.Conflict(VerificationErrors.AdminRejectInvalidStatus),
                VerificationErrors.AdminRejectAssignmentConflict => DomainError.Conflict(VerificationErrors.AdminRejectAssignmentConflict),
                VerificationErrors.AdminRejectAssignmentStale => DomainError.Conflict(VerificationErrors.AdminRejectAssignmentStale),
                VerificationErrors.AdminRejectForbidden => DomainError.Forbidden(VerificationErrors.AdminRejectForbidden),
                _ => DomainError.Validation(VerificationErrors.AdminRejectReasonRequired)
            });
        }

        queueNotifier?.NotifyQueueChanged("REQUEST_REJECTED");
        return Result.Success(outcome);
    }
}
