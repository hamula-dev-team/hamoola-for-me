using Dapper;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

/// <summary>
/// Implements Identity reads via EF Core NoTracking projections and cross-module contracts via Dapper.
/// </summary>
internal sealed class IdentityReadStore(
    IdentityDbContext dbContext,
    NpgsqlDataSource dataSource) : IIdentityQueries, IIdentityReader, IUserIdentityCoordinator
{
    public async Task<IReadOnlyList<PortalDto>> GetPortalsAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<Portal>().AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(x => x.IsActive);
        }

        var rows = await query
            .OrderBy(x => x.Code)
            .Select(x => new
            {
                x.Code,
                x.NameAr,
                x.NameEn,
                x.PortalCategory,
                x.AllowedAuthMethod,
                x.IsActive
            })
            .ToListAsync(cancellationToken);

        return rows
            .Select(x => new PortalDto(
                x.Code,
                x.NameAr,
                x.NameEn,
                IdentityEnumCodec.ToDatabaseValue(x.PortalCategory),
                IdentityEnumCodec.ToDatabaseValue(x.AllowedAuthMethod),
                x.IsActive))
            .ToList();
    }

    public async Task<ActiveTermsDto?> GetActiveTermsByRoleAsync(
        UserRole targetRole,
        CancellationToken cancellationToken)
    {
        var row = await dbContext.Set<TermsVersion>()
            .AsNoTracking()
            .Where(x => x.TargetRole == targetRole && x.IsActive)
            .Select(x => new
            {
                x.Id,
                x.TargetRole,
                x.VersionCode,
                x.TitleAr,
                x.TitleEn,
                x.ContentAr,
                x.ContentEn,
                x.PublishedAt
            })
            .FirstOrDefaultAsync(cancellationToken);

        return row is null
            ? null
            : new ActiveTermsDto(
                row.Id,
                IdentityEnumCodec.ToDatabaseValue(row.TargetRole),
                row.VersionCode,
                row.TitleAr,
                row.TitleEn,
                row.ContentAr,
                row.ContentEn,
                row.PublishedAt);
    }

    public async Task<IdentityUserSummary?> GetUserSummaryAsync(Guid userId, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                id AS UserId,
                country_code AS CountryCode,
                phone_number AS PhoneNumber,
                primary_role AS PrimaryRole,
                global_status AS GlobalStatus,
                first_name AS FirstName,
                second_name AS SecondName,
                third_name AS ThirdName,
                last_name AS LastName,
                is_phone_verified AS IsPhoneVerified,
                preferred_language AS PreferredLanguage
            FROM identity.users
            WHERE id = @UserId;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.QueryFirstOrDefaultAsync<IdentityUserSummary>(
            new CommandDefinition(sql, new { UserId = userId }, cancellationToken: cancellationToken));
    }

    public async Task<IdentityPortalAccountSummary?> GetPortalAccountSummaryAsync(
        Guid portalAccountId,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                id AS PortalAccountId,
                user_id AS UserId,
                portal_code AS PortalCode,
                account_type AS AccountType,
                verification_status AS VerificationStatus,
                account_status AS AccountStatus,
                verified_at AS VerifiedAt
            FROM identity.user_portal_accounts
            WHERE id = @PortalAccountId;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.QueryFirstOrDefaultAsync<IdentityPortalAccountSummary>(
            new CommandDefinition(sql, new { PortalAccountId = portalAccountId }, cancellationToken: cancellationToken));
    }

    public async Task<bool> IsActiveTransactionalPortalAsync(string portalCode, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(portalCode))
        {
            return false;
        }

        const string sql = """
            SELECT EXISTS (
                SELECT 1
                FROM identity.portals
                WHERE code = @Code
                  AND is_active = TRUE
                  AND portal_category = 'TRANSACTIONAL'
                  AND allowed_auth_method = 'PHONE'
            );
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.ExecuteScalarAsync<bool>(
            new CommandDefinition(sql, new { Code = portalCode.Trim().ToUpperInvariant() }, cancellationToken: cancellationToken));
    }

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
}
