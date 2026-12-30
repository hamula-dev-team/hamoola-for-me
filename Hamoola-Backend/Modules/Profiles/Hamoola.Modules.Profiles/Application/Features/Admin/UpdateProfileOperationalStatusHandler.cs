using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Profiles.Application.Abstractions;
using Hamoola.Modules.Profiles.Domain;

namespace Hamoola.Modules.Profiles.Application.Features.Admin;

public sealed class UpdateProfileOperationalStatusHandler(
    IProfilesCommandStore commandStore,
    IStaffAuditWriter auditWriter)
{
    public async Task<Result<UpdateOperationalStatusResponse>> HandleAsync(
        string entityType,
        Guid profileId,
        UpdateOperationalStatusRequest request,
        Guid actorStaffId,
        CancellationToken cancellationToken,
        bool isSuperAdmin = false)
    {
        if (!TryParseTarget(entityType, out var target, out var tableName, out var canonicalEntityType, out var notFoundCode))
        {
            return Result.Failure<UpdateOperationalStatusResponse>(
                DomainError.Validation(ProfilesErrors.UnsupportedEntityType));
        }

        if (profileId == Guid.Empty)
        {
            return Result.Failure<UpdateOperationalStatusResponse>(DomainError.NotFound(notFoundCode));
        }

        var normalizedStatus = (request.OperationalStatus ?? string.Empty).Trim().ToUpperInvariant();
        if (normalizedStatus is not ("ACTIVE" or "SUSPENDED" or "REVOKED"))
        {
            return Result.Failure<UpdateOperationalStatusResponse>(
                DomainError.Validation(ProfilesErrors.OperationalStatusInvalid));
        }

        var trimmedReason = string.IsNullOrWhiteSpace(request.Reason) ? null : request.Reason.Trim();
        if (normalizedStatus is "SUSPENDED" or "REVOKED" && trimmedReason is null)
        {
            return Result.Failure<UpdateOperationalStatusResponse>(
                DomainError.Validation(ProfilesErrors.OperationalStatusReasonRequired));
        }

        if (!RowVersionToken.TryParse(request.RowVersion, out var expectedXmin))
        {
            return Result.Failure<UpdateOperationalStatusResponse>(
                DomainError.Validation(ProfilesErrors.OperationalStatusRowVersionInvalid));
        }

        // PostgreSQL chk_*_status_reason requires status_reason IS NULL when operational_status = 'ACTIVE'.
        var dbStatusReason = normalizedStatus == "ACTIVE" ? null : trimmedReason;

        var updateResult = await commandStore.UpdateOperationalStatusAsync(
            target,
            profileId,
            normalizedStatus,
            dbStatusReason,
            expectedXmin,
            isSuperAdmin,
            cancellationToken);

        switch (updateResult.Outcome)
        {
            case OperationalStatusUpdateOutcomeKind.NotFound:
                return Result.Failure<UpdateOperationalStatusResponse>(DomainError.NotFound(notFoundCode));
            case OperationalStatusUpdateOutcomeKind.ConcurrencyConflict:
                return Result.Failure<UpdateOperationalStatusResponse>(
                    DomainError.Conflict(ProfilesErrors.OperationalStatusConcurrencyConflict));
            case OperationalStatusUpdateOutcomeKind.ParentUserBlocked:
                return Result.Failure<UpdateOperationalStatusResponse>(
                    DomainError.Conflict(ProfilesErrors.OperationalStatusParentUserBlocked));
            case OperationalStatusUpdateOutcomeKind.ParentUserLockedForActivation:
                return Result.Failure<UpdateOperationalStatusResponse>(
                    DomainError.Conflict(ProfilesErrors.OperationalStatusParentUserLocked));
            case OperationalStatusUpdateOutcomeKind.NoOpTransition:
                return Result.Failure<UpdateOperationalStatusResponse>(
                    DomainError.Conflict(ProfilesErrors.OperationalStatusNoOpTransition));
            case OperationalStatusUpdateOutcomeKind.InvalidTransitionRevokedToSuspended:
                return Result.Failure<UpdateOperationalStatusResponse>(
                    DomainError.Conflict(ProfilesErrors.OperationalStatusRevokedToSuspendedNotAllowed));
            case OperationalStatusUpdateOutcomeKind.SuperAdminRequiredForRestore:
                return Result.Failure<UpdateOperationalStatusResponse>(
                    DomainError.Forbidden(ProfilesErrors.OperationalStatusSuperAdminRequired));
            case OperationalStatusUpdateOutcomeKind.Updated:
                break;
            default:
                throw new ArgumentOutOfRangeException(nameof(updateResult.Outcome), updateResult.Outcome, null);
        }

        await auditWriter.WriteAsync(
            new StaffAuditEntry(
                actorStaffId,
                $"PROFILES_{canonicalEntityType}_STATUS_{normalizedStatus}",
                "profiles",
                tableName,
                profileId,
                "profiles.manage",
                trimmedReason),
            cancellationToken);

        return Result.Success(new UpdateOperationalStatusResponse(
            profileId,
            canonicalEntityType,
            normalizedStatus,
            dbStatusReason,
            updateResult.NewRowVersion!,
            updateResult.UpdatedAt ?? DateTimeOffset.UtcNow));
    }

    private static bool TryParseTarget(
        string? raw,
        out ProfileOperationalTarget target,
        out string tableName,
        out string canonicalEntityType,
        out string notFoundCode)
    {
        switch ((raw ?? string.Empty).Trim().ToLowerInvariant())
        {
            case "shipper":
            case "shippers":
                target = ProfileOperationalTarget.Shipper;
                tableName = "shippers";
                canonicalEntityType = "SHIPPER";
                notFoundCode = ProfilesErrors.ShipperNotFound;
                return true;
            case "driver":
            case "drivers":
                target = ProfileOperationalTarget.Driver;
                tableName = "drivers";
                canonicalEntityType = "DRIVER";
                notFoundCode = ProfilesErrors.DriverNotFound;
                return true;
            case "partner":
            case "partners":
                target = ProfileOperationalTarget.Partner;
                tableName = "partners";
                canonicalEntityType = "PARTNER";
                notFoundCode = ProfilesErrors.PartnerNotFound;
                return true;
            default:
                target = default;
                tableName = string.Empty;
                canonicalEntityType = string.Empty;
                notFoundCode = string.Empty;
                return false;
        }
    }
}
