using Hamoola.Modules.Verification.Domain;
using Npgsql;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence;

/// <summary>
/// Translates PostgreSQL constraint violations and stored-function error tags into hierarchical <see cref="VerificationErrors"/> keys.
/// </summary>
internal static class VerificationPostgresExceptionMapper
{
    public static string MapSubmit(PostgresException ex)
    {
        if (ex.SqlState == PostgresErrorCodes.UniqueViolation &&
            string.Equals(ex.ConstraintName, "uq_identities_nationality_id_number", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.PersonalIdSubmitDuplicateIdNumber;
        }

        var msg = ex.MessageText ?? string.Empty;
        if (msg.Contains("already verified for another user", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.PersonalIdSubmitDuplicateIdNumber;
        }
        if (msg.Contains("VERIFICATION_LOCKED_FOR_REVIEW", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.PersonalIdSubmitLockedForReview;
        }
        if (msg.Contains("VERIFICATION_SECTION_FINAL_REJECTED", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.SectionFinalRejected;
        }
        if (msg.Contains("VERIFICATION_SECTION_LOCKED", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.SectionLockedForReview;
        }
        if (msg.Contains("VERIFICATION_UNDER_AGE", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.PersonalIdSubmitUnderAge;
        }
        if (msg.Contains("expired", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.PersonalIdSubmitExpiredDocument;
        }
        if (msg.Contains("incomplete", StringComparison.OrdinalIgnoreCase) ||
            msg.Contains("requires all 3 documents", StringComparison.OrdinalIgnoreCase) ||
            msg.Contains("requires LICENSE_FRONT", StringComparison.OrdinalIgnoreCase) ||
            msg.Contains("requires COMMERCIAL_GUARANTEE", StringComparison.OrdinalIgnoreCase) ||
            msg.Contains("requires TAX_CARD", StringComparison.OrdinalIgnoreCase) ||
            msg.Contains("requires TRANSPORT_LICENSE", StringComparison.OrdinalIgnoreCase) ||
            msg.Contains("requires either CR_PDF", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.PersonalIdSubmitMissingDocuments;
        }
        if (msg.Contains("date", StringComparison.OrdinalIgnoreCase) || msg.Contains("birth", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.PersonalIdSubmitInvalidDates;
        }

        return VerificationErrors.PersonalIdSubmitInvalidInput;
    }

    public static string MapQueue(PostgresException ex, string defaultStatusError)
    {
        var msg = ex.MessageText ?? string.Empty;
        if (msg.Contains("VERIFICATION_QUEUE_NOT_FOUND", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueueNotFound;
        }
        if (msg.Contains("VERIFICATION_PICK_ALREADY_ASSIGNED", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueuePickAlreadyAssigned;
        }
        if (msg.Contains("VERIFICATION_PICK_COOLDOWN_ACTIVE", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueuePickCooldownActive;
        }
        if (msg.Contains("VERIFICATION_PICK_MAX_ACTIVE_REACHED", StringComparison.OrdinalIgnoreCase))
        {
            return defaultStatusError == VerificationErrors.AdminQueueTakeoverInvalidStatus
                ? VerificationErrors.AdminQueueTakeoverMaxActiveReached
                : VerificationErrors.AdminQueuePickMaxActiveReached;
        }
        if (msg.Contains("VERIFICATION_PICK_FORBIDDEN", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueuePickForbidden;
        }
        if (msg.Contains("VERIFICATION_RETURN_FORBIDDEN", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueueReturnForbidden;
        }
        if (msg.Contains("VERIFICATION_TAKEOVER_FORBIDDEN", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueueTakeoverForbidden;
        }
        if (msg.Contains("VERIFICATION_ASSIGNMENT_STALE", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueueReturnAssignmentStale;
        }
        return defaultStatusError;
    }

    public static string MapClose(PostgresException ex)
    {
        var msg = ex.MessageText ?? string.Empty;
        if (msg.Contains("VERIFICATION_QUEUE_NOT_FOUND", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueueNotFound;
        }
        if (msg.Contains("VERIFICATION_CLOSE_FORBIDDEN", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueueCloseForbidden;
        }
        if (msg.Contains("VERIFICATION_ASSIGNMENT_STALE", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueueCloseAssignmentStale;
        }
        return VerificationErrors.AdminQueueCloseInvalidStatus;
    }

    public static string MapApprove(PostgresException ex)
    {
        if (ex.SqlState == PostgresErrorCodes.UniqueViolation &&
            string.Equals(ex.ConstraintName, "uq_identities_nationality_id_number", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminApproveDuplicateIdNumber;
        }

        var msg = ex.MessageText ?? string.Empty;
        if (msg.Contains("VERIFICATION_ASSIGNMENT_CONFLICT", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminApproveAssignmentConflict;
        }
        if (msg.Contains("VERIFICATION_ASSIGNMENT_STALE", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminApproveAssignmentStale;
        }
        if (msg.Contains("lacks verification.manage", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("lacks required approval permission", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminApproveForbidden;
        }
        if (msg.Contains("not found", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueueNotFound;
        }
        if (msg.Contains("must be in SUBMITTED", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminApproveInvalidStatus;
        }

        return VerificationErrors.AdminApproveInvalidInput;
    }

    public static string MapReject(PostgresException ex)
    {
        var msg = ex.MessageText ?? string.Empty;
        if (msg.Contains("VERIFICATION_ASSIGNMENT_CONFLICT", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminRejectAssignmentConflict;
        }
        if (msg.Contains("VERIFICATION_ASSIGNMENT_STALE", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminRejectAssignmentStale;
        }
        if (msg.Contains("lacks verification.manage", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("lacks review/approval permission", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminRejectForbidden;
        }
        if (msg.Contains("not found", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminQueueNotFound;
        }
        if (msg.Contains("must be in SUBMITTED", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminRejectInvalidStatus;
        }
        if (msg.Contains("VERIFICATION_INVALID_REJECTION_CODE", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminRejectInvalidReasonCode;
        }
        if (msg.Contains("VERIFICATION_INVALID_REJECT_TYPE", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminRejectInvalidRejectType;
        }
        if (msg.Contains("Missing or invalid decision", StringComparison.OrdinalIgnoreCase) ||
            msg.Contains("No SUBMITTED sections", StringComparison.OrdinalIgnoreCase))
        {
            return VerificationErrors.AdminApproveInvalidInput;
        }

        return VerificationErrors.AdminRejectReasonRequired;
    }
}
