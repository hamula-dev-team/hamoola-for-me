using Dapper;
using Hamoola.BuildingBlocks.Contracts;
using Npgsql;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

/// <summary>
/// Implements <see cref="IPortalAccountReader"/> over <c>identity</c> tables with read-only Dapper queries.
/// </summary>
internal sealed class PortalAccountCrossModuleReader(NpgsqlDataSource dataSource) : IPortalAccountReader
{
    public async Task<AccountAccessSnapshot?> GetAccountAccessSnapshotAsync(
        Guid accountId,
        CancellationToken cancellationToken)
    {
        if (accountId == Guid.Empty)
        {
            return null;
        }

        const string sql = """
            SELECT
                u.id AS UserId,
                pa.id AS AccountId,
                pa.portal_code AS PortalCode,
                pa.account_type AS AccountType,
                pa.verification_status AS VerificationStatus,
                pa.account_status AS AccountStatus,
                u.global_status AS GlobalStatus
            FROM identity.user_portal_accounts pa
            INNER JOIN identity.users u ON u.id = pa.user_id
            WHERE pa.id = @accountId
            LIMIT 1;
            """;

        await using var connection = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await connection.QuerySingleOrDefaultAsync<AccountSnapshotRow>(
            new CommandDefinition(sql, new { accountId }, cancellationToken: cancellationToken));

        if (row is null)
        {
            return null;
        }

        var isOperational =
            string.Equals(row.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase) &&
            string.Equals(row.AccountStatus, "ACTIVE", StringComparison.OrdinalIgnoreCase) &&
            string.Equals(row.GlobalStatus, "ACTIVE", StringComparison.OrdinalIgnoreCase);

        return new AccountAccessSnapshot(
            row.UserId,
            row.AccountId,
            row.PortalCode,
            row.AccountType,
            row.VerificationStatus,
            row.AccountStatus,
            row.GlobalStatus,
            isOperational);
    }

    private sealed record AccountSnapshotRow(
        Guid UserId,
        Guid AccountId,
        string PortalCode,
        string AccountType,
        string VerificationStatus,
        string AccountStatus,
        string GlobalStatus);
}
