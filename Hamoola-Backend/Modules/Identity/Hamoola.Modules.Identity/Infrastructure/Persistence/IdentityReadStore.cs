using Dapper;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Identity.Application.Features.Nationalities;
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
    NpgsqlDataSource dataSource) : IIdentityQueries, IIdentityReader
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

    public async Task<IReadOnlyList<NationalityDto>> GetNationalitiesAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<ArabNationality>().AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(x => x.IsActive);
        }

        return await query
            .OrderBy(x => x.DisplayOrder)
            .ThenBy(x => x.Code)
            .Select(x => new NationalityDto(x.Code, x.NameAr, x.NameEn, x.IsActive))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<CountryCatalogDto>> GetCountriesAsync(
        CancellationToken cancellationToken)
    {
        return await dbContext.Set<ArabNationality>()
            .AsNoTracking()
            .Where(x => x.IsActive && x.DialCode != null)
            .OrderBy(x => x.DisplayOrder)
            .ThenBy(x => x.Code)
            .Select(x => new CountryCatalogDto(
                x.Code,
                x.DialCode!,
                x.CountryNameAr ?? x.NameAr,
                x.CountryNameEn ?? x.NameEn,
                x.NameAr,
                x.NameEn,
                x.PhoneMinLength,
                x.PhoneMaxLength,
                x.DisplayOrder))
            .ToListAsync(cancellationToken);
    }

    public async Task<NationalityDto?> GetNationalityByCodeAsync(
        string code,
        CancellationToken cancellationToken)
    {
        return await dbContext.Set<ArabNationality>()
            .AsNoTracking()
            .Where(x => x.Code == code)
            .Select(x => new NationalityDto(x.Code, x.NameAr, x.NameEn, x.IsActive))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<IdentityUserSummary?> GetUserSummaryAsync(Guid userId, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                id AS UserId,
                customer_code AS CustomerCode,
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

    public async Task<IReadOnlyDictionary<Guid, IdentityUserSummary>> GetUserSummariesByIdsAsync(
        IReadOnlyCollection<Guid> userIds,
        CancellationToken cancellationToken)
    {
        if (userIds.Count == 0)
        {
            return new Dictionary<Guid, IdentityUserSummary>();
        }

        const string sql = """
            SELECT
                id AS UserId,
                customer_code AS CustomerCode,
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
            WHERE id = ANY(@UserIds);
            """;

        var distinctIds = userIds as Guid[] ?? userIds.Distinct().ToArray();
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var rows = await conn.QueryAsync<IdentityUserSummary>(
            new CommandDefinition(sql, new { UserIds = distinctIds }, cancellationToken: cancellationToken));

        return rows.ToDictionary(static item => item.UserId);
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
        var row = await conn.QueryFirstOrDefaultAsync<PortalAccountSummaryRow>(
            new CommandDefinition(sql, new { PortalAccountId = portalAccountId }, cancellationToken: cancellationToken));

        return row is null
            ? null
            : new IdentityPortalAccountSummary(
                row.PortalAccountId,
                row.UserId,
                row.PortalCode,
                row.AccountType,
                row.VerificationStatus,
                row.AccountStatus,
                row.VerifiedAt.HasValue
                    ? new DateTimeOffset(DateTime.SpecifyKind(row.VerifiedAt.Value, DateTimeKind.Utc))
                    : null);
    }

    private sealed class PortalAccountSummaryRow
    {
        public Guid PortalAccountId { get; init; }
        public Guid UserId { get; init; }
        public string PortalCode { get; init; } = string.Empty;
        public string AccountType { get; init; } = string.Empty;
        public string VerificationStatus { get; init; } = string.Empty;
        public string AccountStatus { get; init; } = string.Empty;
        public DateTime? VerifiedAt { get; init; }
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

    public async Task<bool> IsActiveNationalityAsync(string nationalityCode, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(nationalityCode))
        {
            return false;
        }

        const string sql = """
            SELECT EXISTS (
                SELECT 1
                FROM identity.nationalities
                WHERE code = @Code
                  AND is_active = TRUE
            );
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.ExecuteScalarAsync<bool>(
            new CommandDefinition(sql, new { Code = nationalityCode.Trim().ToUpperInvariant() }, cancellationToken: cancellationToken));
    }
}
