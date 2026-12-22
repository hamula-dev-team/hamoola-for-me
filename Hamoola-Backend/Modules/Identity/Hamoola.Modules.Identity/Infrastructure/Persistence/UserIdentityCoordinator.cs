using Dapper;
using Hamoola.Modules.Identity.Application.Contracts;
using Npgsql;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

/// <summary>
/// Handles bounded write operations coordinated on behalf of downstream modules (e.g. Verification).
/// Separated from <see cref="IdentityReadStore"/> to preserve CQS read/write isolation.
/// </summary>
internal sealed class UserIdentityCoordinator(NpgsqlDataSource dataSource) : IUserIdentityCoordinator
{
    public async Task SyncVerifiedFullNameAsync(
        Guid userId,
        string firstName,
        string secondName,
        string thirdName,
        string lastName,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);

        await conn.ExecuteAsync(new CommandDefinition(
            "SELECT set_config('hamoola.allow_verified_name_sync', 'on', true);",
            transaction: tx,
            cancellationToken: cancellationToken));

        const string updateSql = """
            UPDATE identity.users
            SET first_name = @FirstName,
                second_name = @SecondName,
                third_name = @ThirdName,
                last_name = @LastName
            WHERE id = @UserId;
            """;

        await conn.ExecuteAsync(new CommandDefinition(
            updateSql,
            new
            {
                UserId = userId,
                FirstName = firstName,
                SecondName = secondName,
                ThirdName = thirdName,
                LastName = lastName
            },
            transaction: tx,
            cancellationToken: cancellationToken));

        await tx.CommitAsync(cancellationToken);
    }

    public async Task MarkPortalAccountUnderReviewAsync(
        Guid portalAccountId,
        CancellationToken cancellationToken)
    {
        const string sql = """
            UPDATE identity.user_portal_accounts
            SET verification_status = 'UNDER_REVIEW',
                verified_at = NULL
            WHERE id = @PortalAccountId
              AND verification_status IN ('UNVERIFIED', 'REJECTED');
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await conn.ExecuteAsync(new CommandDefinition(
            sql,
            new { PortalAccountId = portalAccountId },
            cancellationToken: cancellationToken));
    }
}
