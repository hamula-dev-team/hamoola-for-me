using Dapper;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Profiles.Application.Abstractions;
using Npgsql;

namespace Hamoola.Modules.Profiles.Infrastructure.Persistence;

internal sealed class ProfilesCommandStore(NpgsqlDataSource dataSource) : IProfilesCommandStore
{
    public async Task<OperationalStatusUpdateResult> UpdateOperationalStatusAsync(
        ProfileOperationalTarget target,
        Guid profileId,
        string operationalStatus,
        string? statusReason,
        uint expectedRowVersion,
        bool isSuperAdmin,
        CancellationToken cancellationToken)
    {
        var tableName = target switch
        {
            ProfileOperationalTarget.Shipper => "shippers",
            ProfileOperationalTarget.Driver => "drivers",
            ProfileOperationalTarget.Partner => "partners",
            _ => throw new ArgumentOutOfRangeException(nameof(target), target, null)
        };

        var expectedXminText = RowVersionToken.Format(expectedRowVersion);

        var lockSql = $"""
            SELECT p.operational_status AS OperationalStatus,
                   p.xmin::text AS RowVersion,
                   u.global_status AS GlobalStatus
            FROM profiles.{tableName} p
            JOIN identity.user_portal_accounts upa ON upa.id = p.portal_account_id
            JOIN identity.users u ON u.id = upa.user_id
            WHERE p.id = @ProfileId
            FOR UPDATE OF p;
            """;

        var updateSql = $"""
            UPDATE profiles.{tableName}
            SET operational_status = @OperationalStatus,
                status_reason = @StatusReason
            WHERE id = @ProfileId
              AND xmin::text = @ExpectedXminText
            RETURNING xmin::text AS NewRowVersion, updated_at AS UpdatedAt;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);

        var current = await conn.QueryFirstOrDefaultAsync<CurrentProfileStateRow>(
            new CommandDefinition(
                lockSql,
                new { ProfileId = profileId },
                transaction: tx,
                cancellationToken: cancellationToken));

        if (current is null)
        {
            await tx.RollbackAsync(cancellationToken);
            return new OperationalStatusUpdateResult(OperationalStatusUpdateOutcomeKind.NotFound);
        }

        if (!string.Equals(current.RowVersion, expectedXminText, StringComparison.Ordinal))
        {
            await tx.RollbackAsync(cancellationToken);
            return new OperationalStatusUpdateResult(OperationalStatusUpdateOutcomeKind.ConcurrencyConflict);
        }

        var normalizedGlobalStatus = (current.GlobalStatus ?? string.Empty).Trim().ToUpperInvariant();
        if (normalizedGlobalStatus is "DELETED" or "BANNED" or "PENDING_DELETION")
        {
            await tx.RollbackAsync(cancellationToken);
            return new OperationalStatusUpdateResult(OperationalStatusUpdateOutcomeKind.ParentUserBlocked);
        }

        if (normalizedGlobalStatus == "LOCKED" && operationalStatus == "ACTIVE")
        {
            await tx.RollbackAsync(cancellationToken);
            return new OperationalStatusUpdateResult(OperationalStatusUpdateOutcomeKind.ParentUserLockedForActivation);
        }

        var currentStatus = (current.OperationalStatus ?? string.Empty).Trim().ToUpperInvariant();
        if (string.Equals(currentStatus, operationalStatus, StringComparison.Ordinal))
        {
            await tx.RollbackAsync(cancellationToken);
            return new OperationalStatusUpdateResult(OperationalStatusUpdateOutcomeKind.NoOpTransition);
        }

        if (currentStatus == "REVOKED" && operationalStatus == "SUSPENDED")
        {
            await tx.RollbackAsync(cancellationToken);
            return new OperationalStatusUpdateResult(OperationalStatusUpdateOutcomeKind.InvalidTransitionRevokedToSuspended);
        }

        if (currentStatus == "REVOKED" && operationalStatus == "ACTIVE" && !isSuperAdmin)
        {
            await tx.RollbackAsync(cancellationToken);
            return new OperationalStatusUpdateResult(OperationalStatusUpdateOutcomeKind.SuperAdminRequiredForRestore);
        }

        var updated = await conn.QueryFirstOrDefaultAsync<UpdatedRow>(
            new CommandDefinition(
                updateSql,
                new
                {
                    ProfileId = profileId,
                    OperationalStatus = operationalStatus,
                    StatusReason = statusReason,
                    ExpectedXminText = expectedXminText
                },
                transaction: tx,
                cancellationToken: cancellationToken));

        if (updated is null)
        {
            await tx.RollbackAsync(cancellationToken);
            return new OperationalStatusUpdateResult(OperationalStatusUpdateOutcomeKind.ConcurrencyConflict);
        }

        await tx.CommitAsync(cancellationToken);

        return new OperationalStatusUpdateResult(
            OperationalStatusUpdateOutcomeKind.Updated,
            updated.NewRowVersion,
            new DateTimeOffset(DateTime.SpecifyKind(updated.UpdatedAt, DateTimeKind.Utc)));
    }

    private sealed class CurrentProfileStateRow
    {
        public string OperationalStatus { get; init; } = string.Empty;
        public string RowVersion { get; init; } = string.Empty;
        public string GlobalStatus { get; init; } = string.Empty;
    }

    private sealed class UpdatedRow
    {
        public string NewRowVersion { get; init; } = string.Empty;
        public DateTime UpdatedAt { get; init; }
    }
}
