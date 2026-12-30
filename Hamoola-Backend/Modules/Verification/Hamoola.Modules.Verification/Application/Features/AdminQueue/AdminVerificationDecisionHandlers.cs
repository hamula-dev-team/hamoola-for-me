using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Domain;

namespace Hamoola.Modules.Verification.Application.Features.AdminQueue;

public sealed class DecideDossierHandler(
    IVerificationQueueRepository queueRepository,
    IVerificationDecisionRepository decisionRepository,
    IUserIdentityCoordinator identityCoordinator,
    Hamoola.BuildingBlocks.Contracts.IVerificationQueueRealtimeNotifier? queueNotifier = null,
    Hamoola.BuildingBlocks.Contracts.IVerificationUserNotifier? userNotifier = null,
    TimeProvider? timeProvider = null)
{
    public async Task<Result<DecideDossierOutcome>> HandleAsync(
        DecideDossierCommand command,
        CancellationToken cancellationToken)
    {
        if (command.RequestId == Guid.Empty ||
            command.StaffId == Guid.Empty ||
            command.SectionDecisions is not { Count: > 0 })
        {
            return Result.Failure<DecideDossierOutcome>(
                DomainError.Validation(VerificationErrors.AdminApproveInvalidInput));
        }

        foreach (var dec in command.SectionDecisions)
        {
            var normalized = dec.Decision?.Trim().ToUpperInvariant();
            if (normalized is not ("APPROVE" or "REJECT" or "APPROVED" or "REJECTED"))
            {
                return Result.Failure<DecideDossierOutcome>(
                    DomainError.Validation(VerificationErrors.AdminApproveInvalidInput));
            }
            if (normalized is "REJECT" or "REJECTED")
            {
                if (string.IsNullOrWhiteSpace(dec.RejectionReason) && string.IsNullOrWhiteSpace(dec.RejectionCode))
                {
                    return Result.Failure<DecideDossierOutcome>(
                        DomainError.Validation(VerificationErrors.AdminRejectReasonRequired));
                }
                if (!string.IsNullOrWhiteSpace(dec.RejectType) &&
                    dec.RejectType.Trim().ToUpperInvariant() is not ("RETRY" or "FINAL"))
                {
                    return Result.Failure<DecideDossierOutcome>(
                        DomainError.Validation(VerificationErrors.AdminRejectInvalidRejectType));
                }
            }
        }

        var existing = await queueRepository.GetAdminVerificationRequestByIdAsync(command.RequestId, cancellationToken);
        if (existing is null)
        {
            return Result.Failure<DecideDossierOutcome>(
                DomainError.NotFound(VerificationErrors.AdminQueueNotFound));
        }

        if (!string.Equals(existing.Status, "SUBMITTED", StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure<DecideDossierOutcome>(
                DomainError.Conflict(VerificationErrors.AdminApproveInvalidStatus));
        }

        var normalizedDecisions = command.SectionDecisions
            .Select(d =>
            {
                var decision = d.Decision.Trim().ToUpperInvariant();
                var isReject = decision is "REJECT" or "REJECTED";
                return new AdminSectionDecisionInput(
                    d.SectionType.Trim().ToUpperInvariant(),
                    decision,
                    d.RejectionReason?.Trim(),
                    isReject ? (string.IsNullOrWhiteSpace(d.RejectionCode) ? "DATA_MISMATCH" : d.RejectionCode.Trim().ToUpperInvariant()) : null,
                    isReject ? (string.IsNullOrWhiteSpace(d.RejectType) ? "RETRY" : d.RejectType.Trim().ToUpperInvariant()) : null);
            })
            .ToList();

        var outcome = await decisionRepository.DecideDossierAtomicAsync(
            command.RequestId,
            command.StaffId,
            normalizedDecisions,
            command.AssignmentVersion,
            cancellationToken);

        if (!outcome.Succeeded)
        {
            return Result.Failure<DecideDossierOutcome>(outcome.ErrorCode switch
            {
                VerificationErrors.AdminQueueNotFound => DomainError.NotFound(VerificationErrors.AdminQueueNotFound),
                VerificationErrors.AdminApproveInvalidStatus or VerificationErrors.AdminRejectInvalidStatus => DomainError.Conflict(VerificationErrors.AdminApproveInvalidStatus),
                VerificationErrors.AdminApproveDuplicateIdNumber => DomainError.Conflict(VerificationErrors.AdminApproveDuplicateIdNumber),
                VerificationErrors.AdminApproveAssignmentConflict or VerificationErrors.AdminRejectAssignmentConflict => DomainError.Conflict(VerificationErrors.AdminApproveAssignmentConflict),
                VerificationErrors.AdminApproveAssignmentStale or VerificationErrors.AdminRejectAssignmentStale => DomainError.Conflict(VerificationErrors.AdminApproveAssignmentStale),
                VerificationErrors.AdminApproveForbidden or VerificationErrors.AdminRejectForbidden => DomainError.Forbidden(VerificationErrors.AdminApproveForbidden),
                VerificationErrors.AdminRejectReasonRequired => DomainError.Validation(VerificationErrors.AdminRejectReasonRequired),
                VerificationErrors.AdminRejectInvalidReasonCode => DomainError.Validation(VerificationErrors.AdminRejectInvalidReasonCode),
                VerificationErrors.AdminRejectInvalidRejectType => DomainError.Validation(VerificationErrors.AdminRejectInvalidRejectType),
                _ => DomainError.Validation(VerificationErrors.AdminApproveInvalidInput)
            });
        }

        var personalIdApproved = normalizedDecisions.Any(d =>
            string.Equals(d.SectionType, "PERSONAL_ID", StringComparison.OrdinalIgnoreCase) &&
            d.Decision is "APPROVE" or "APPROVED");

        if (personalIdApproved)
        {
            var firstName = ResolveValue(null, existing.SubmittedDraft, "first_name");
            var secondName = ResolveValue(null, existing.SubmittedDraft, "second_name");
            var thirdName = ResolveValue(null, existing.SubmittedDraft, "third_name");
            var lastName = ResolveValue(null, existing.SubmittedDraft, "last_name");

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

        if (userNotifier is not null)
        {
            var firstRejected = normalizedDecisions.FirstOrDefault(d => d.Decision is "REJECT" or "REJECTED");
            var eventType = outcome.DossierStatus == "APPROVED"
                ? "DOSSIER_APPROVED"
                : string.Equals(firstRejected?.RejectType, "FINAL", StringComparison.OrdinalIgnoreCase)
                    ? "DOSSIER_FINAL_REJECTED"
                    : "DOSSIER_PARTIALLY_REJECTED";

            await userNotifier.NotifyAsync(
                new Hamoola.BuildingBlocks.Contracts.VerificationUserNotificationPayload(
                    existing.UserId,
                    existing.PortalAccountId,
                    existing.RequestId,
                    eventType,
                    eventType == "DOSSIER_APPROVED" ? VerificationErrors.AdminApproveSuccess : VerificationErrors.AdminRejectSuccess,
                    firstRejected?.RejectionReason ?? VerificationErrors.AdminApproveSuccess,
                    firstRejected?.SectionType,
                    firstRejected?.RejectionCode,
                    firstRejected?.RejectType,
                    (timeProvider ?? TimeProvider.System).GetUtcNow()),
                cancellationToken);
        }

        queueNotifier?.NotifyQueueChanged(outcome.DossierStatus == "APPROVED" ? "REQUEST_APPROVED" : "REQUEST_REJECTED");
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
}
