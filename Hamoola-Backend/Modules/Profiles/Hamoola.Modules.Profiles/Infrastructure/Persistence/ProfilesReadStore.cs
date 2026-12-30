using Dapper;
using Hamoola.Modules.Profiles.Application.Abstractions;
using Hamoola.Modules.Profiles.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Features.Admin;
using Hamoola.Modules.Profiles.Domain;
using Hamoola.Modules.Profiles.Domain.Entities;
using Hamoola.Modules.Profiles.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Hamoola.Modules.Profiles.Infrastructure.Persistence;

internal sealed class ProfilesReadStore(
    ProfilesDbContext dbContext,
    NpgsqlDataSource dataSource) : IProfilesReader, IProfilesQueries
{
    public Task<bool> HasActivePersonalIdentityAsync(Guid userId, CancellationToken cancellationToken)
        => dbContext.Set<PersonalIdentity>()
            .AsNoTracking()
            .AnyAsync(
                x => x.UserId == userId && x.OperationalStatus == OperationalStatus.Active,
                cancellationToken);

    public async Task<bool> IsIdNumberTakenAsync(
        string nationalityCode,
        string idNumber,
        Guid excludingUserId,
        CancellationToken cancellationToken)
    {
        var nat = nationalityCode.Trim().ToUpperInvariant();
        var num = idNumber.Trim();

        const string sql = """
            SELECT EXISTS (
                SELECT 1
                FROM profiles.identities pi
                JOIN identity.users u ON u.id = pi.user_id
                WHERE btrim(pi.nationality_code) = @NationalityCode
                  AND pi.id_number = @IdNumber
                  AND pi.user_id <> @ExcludingUserId
                  AND pi.operational_status <> 'REVOKED'
                  AND u.global_status <> 'DELETED'
            );
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.ExecuteScalarAsync<bool>(
            new CommandDefinition(
                sql,
                new { NationalityCode = nat, IdNumber = num, ExcludingUserId = excludingUserId },
                cancellationToken: cancellationToken));
    }

    public async Task<ShipperProfileSummaryDto?> GetShipperProfileByPortalAccountAsync(
        Guid portalAccountId,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                s.id AS ShipperId,
                s.portal_account_id AS PortalAccountId,
                s.personal_identity_id AS PersonalIdentityId,
                s.shipper_type AS ShipperType,
                s.operational_status AS OperationalStatus,
                s.status_reason AS StatusReason,
                s.approved_at AS ApprovedAt,
                pi.operational_status AS IdentityOperationalStatus,
                pi.first_name AS FirstName,
                pi.second_name AS SecondName,
                pi.third_name AS ThirdName,
                pi.last_name AS LastName,
                pi.id_document_type AS IdDocumentType,
                btrim(pi.nationality_code) AS NationalityCode,
                pi.id_number AS IdNumber,
                pi.id_issuing_authority AS IdIssuingAuthority,
                pi.id_issue_date AS IdIssueDate,
                pi.id_expiry_date AS IdExpiryDate,
                pi.place_of_birth AS PlaceOfBirth,
                pi.date_of_birth AS DateOfBirth,
                c.id AS CommercialEntityId,
                c.enterprise_name AS EnterpriseName,
                c.commercial_registration_number AS CommercialRegistrationNumber,
                c.cr_expiry_date AS CrExpiryDate
            FROM profiles.shippers s
            JOIN profiles.identities pi ON pi.id = s.personal_identity_id
            LEFT JOIN profiles.companies c ON c.id = s.commercial_entity_id
            WHERE s.portal_account_id = @PortalAccountId
            LIMIT 1;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await conn.QueryFirstOrDefaultAsync<ShipperProfileSummaryRow>(
            new CommandDefinition(sql, new { PortalAccountId = portalAccountId }, cancellationToken: cancellationToken));

        return row is null
            ? null
            : new ShipperProfileSummaryDto(
                row.ShipperId,
                row.PortalAccountId,
                row.PersonalIdentityId,
                row.ShipperType,
                row.OperationalStatus,
                row.StatusReason,
                ToUtcOffset(row.ApprovedAt),
                row.IdentityOperationalStatus,
                row.FirstName,
                row.SecondName,
                row.ThirdName,
                row.LastName,
                row.IdDocumentType,
                row.NationalityCode,
                row.IdNumber,
                row.IdIssuingAuthority,
                DateOnly.FromDateTime(row.IdIssueDate),
                DateOnly.FromDateTime(row.IdExpiryDate),
                row.PlaceOfBirth,
                DateOnly.FromDateTime(row.DateOfBirth),
                row.CommercialEntityId,
                row.EnterpriseName,
                row.CommercialRegistrationNumber,
                row.CrExpiryDate.HasValue ? DateOnly.FromDateTime(row.CrExpiryDate.Value) : null);
    }

    public async Task<PagedProfilesResponseDto<AdminShipperListItemDto>> ListShippersPagedAsync(
        AdminShippersListFilter filter,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        var searchPattern = BuildLikePattern(filter.Search);
        var offset = (filter.Page - 1) * filter.PageSize;
        var alertCutoff = todayUtc.AddDays(ExpiryRadarCalculator.NormalizeAlertDays(alertDays));

        const string baseCte = """
            WITH shipper_base AS (
                SELECT
                    s.id AS ShipperId,
                    s.portal_account_id AS PortalAccountId,
                    pi.user_id AS UserId,
                    pi.id AS PersonalIdentityId,
                    s.commercial_entity_id AS CommercialEntityId,
                    s.shipper_type AS ShipperType,
                    s.operational_status AS OperationalStatus,
                    s.status_reason AS StatusReason,
                    pi.first_name AS FirstName,
                    pi.second_name AS SecondName,
                    pi.third_name AS ThirdName,
                    pi.last_name AS LastName,
                    (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) AS FullName,
                    pi.id_document_type AS IdDocumentType,
                    btrim(pi.nationality_code) AS NationalityCode,
                    pi.id_number AS IdNumber,
                    pi.id_issuing_authority AS IdIssuingAuthority,
                    pi.id_issue_date AS IdIssueDate,
                    pi.id_expiry_date AS IdExpiryDate,
                    pi.place_of_birth AS PlaceOfBirth,
                    pi.date_of_birth AS DateOfBirth,
                    u.customer_code AS CustomerCode,
                    u.country_code AS CountryCode,
                    u.phone_number AS PhoneNumber,
                    u.email AS Email,
                    c.enterprise_name AS EnterpriseName,
                    c.commercial_registration_number AS CommercialRegistrationNumber,
                    c.cr_expiry_date AS CrExpiryDate,
                    s.source_request_id AS SourceRequestId,
                    pi.source_request_id AS IdentitySourceRequestId,
                    s.approved_by_staff_id AS ApprovedByStaffId,
                    s.approved_at AS ApprovedAt,
                    s.xmin::text AS RowVersion,
                    (
                        SELECT MIN(da.expiry_date)
                        FROM documents.approved_attachments da
                        WHERE da.is_current = true
                          AND da.expiry_date IS NOT NULL
                          AND (
                              (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                              OR (s.commercial_entity_id IS NOT NULL AND da.entity_type = 'COMPANY' AND da.owner_id = s.commercial_entity_id)
                          )
                    ) AS NextDocumentExpiry
                FROM profiles.shippers s
                JOIN profiles.identities pi ON pi.id = s.personal_identity_id
                LEFT JOIN profiles.companies c ON c.id = s.commercial_entity_id
                LEFT JOIN identity.users u ON u.id = pi.user_id
                WHERE (@Status IS NULL OR s.operational_status = @Status)
                  AND (@ShipperType IS NULL OR s.shipper_type = @ShipperType)
                  AND (
                      @SearchPattern IS NULL
                      OR (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(c.enterprise_name, '') ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(c.commercial_registration_number, '') ILIKE @SearchPattern ESCAPE '\'
                      OR pi.id_number ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.phone_number, '') ILIKE @SearchPattern ESCAPE '\'
                      OR (COALESCE(u.country_code, '') || COALESCE(u.phone_number, '')) ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.customer_code, '') ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.email, '') ILIKE @SearchPattern ESCAPE '\'
                  )
            ),
            filtered AS (
                SELECT *
                FROM shipper_base
                WHERE (
                    @ExpiryStatus IS NULL
                    OR (@ExpiryStatus = 'EXPIRED' AND NextDocumentExpiry IS NOT NULL AND NextDocumentExpiry < @TodayUtc)
                    OR (@ExpiryStatus = 'EXPIRING_SOON' AND NextDocumentExpiry IS NOT NULL AND NextDocumentExpiry >= @TodayUtc AND NextDocumentExpiry <= @AlertCutoff)
                    OR (@ExpiryStatus = 'VALID' AND (NextDocumentExpiry IS NULL OR NextDocumentExpiry > @AlertCutoff))
                )
            )
            """;

        const string countSql = baseCte + " SELECT COUNT(*)::int FROM filtered;";
        const string dataSql = baseCte + " SELECT * FROM filtered ORDER BY ApprovedAt DESC LIMIT @PageSize OFFSET @Offset;";

        var parameters = new
        {
            Status = filter.Status,
            ShipperType = filter.ShipperType,
            SearchPattern = searchPattern,
            ExpiryStatus = filter.ExpiryStatus,
            TodayUtc = todayUtc.ToDateTime(TimeOnly.MinValue),
            AlertCutoff = alertCutoff.ToDateTime(TimeOnly.MinValue),
            PageSize = filter.PageSize,
            Offset = offset
        };

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var totalCount = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken));

        if (totalCount == 0)
        {
            return new PagedProfilesResponseDto<AdminShipperListItemDto>(
                [],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 0, false));
        }

        var rows = (await conn.QueryAsync<AdminShipperQueryRow>(
            new CommandDefinition(dataSql, parameters, cancellationToken: cancellationToken))).AsList();

        var items = await HydrateShippersAsync(conn, rows, todayUtc, alertDays, cancellationToken);
        var hasNext = offset + items.Count < totalCount;

        return new PagedProfilesResponseDto<AdminShipperListItemDto>(
            items,
            new AdminProfilesPaginationDto(filter.Page, filter.PageSize, totalCount, hasNext));
    }

    public async Task<AdminShipperListItemDto?> GetShipperByIdAsync(
        Guid shipperId,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                s.id AS ShipperId,
                s.portal_account_id AS PortalAccountId,
                pi.user_id AS UserId,
                pi.id AS PersonalIdentityId,
                s.commercial_entity_id AS CommercialEntityId,
                s.shipper_type AS ShipperType,
                s.operational_status AS OperationalStatus,
                s.status_reason AS StatusReason,
                pi.first_name AS FirstName,
                pi.second_name AS SecondName,
                pi.third_name AS ThirdName,
                pi.last_name AS LastName,
                (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) AS FullName,
                pi.id_document_type AS IdDocumentType,
                btrim(pi.nationality_code) AS NationalityCode,
                pi.id_number AS IdNumber,
                pi.id_issuing_authority AS IdIssuingAuthority,
                pi.id_issue_date AS IdIssueDate,
                pi.id_expiry_date AS IdExpiryDate,
                pi.place_of_birth AS PlaceOfBirth,
                pi.date_of_birth AS DateOfBirth,
                u.customer_code AS CustomerCode,
                u.country_code AS CountryCode,
                u.phone_number AS PhoneNumber,
                u.email AS Email,
                c.enterprise_name AS EnterpriseName,
                c.commercial_registration_number AS CommercialRegistrationNumber,
                c.cr_expiry_date AS CrExpiryDate,
                s.source_request_id AS SourceRequestId,
                pi.source_request_id AS IdentitySourceRequestId,
                s.approved_by_staff_id AS ApprovedByStaffId,
                s.approved_at AS ApprovedAt,
                s.xmin::text AS RowVersion,
                (
                    SELECT MIN(da.expiry_date)
                    FROM documents.approved_attachments da
                    WHERE da.is_current = true
                      AND da.expiry_date IS NOT NULL
                      AND (
                          (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                          OR (s.commercial_entity_id IS NOT NULL AND da.entity_type = 'COMPANY' AND da.owner_id = s.commercial_entity_id)
                      )
                ) AS NextDocumentExpiry
            FROM profiles.shippers s
            JOIN profiles.identities pi ON pi.id = s.personal_identity_id
            LEFT JOIN profiles.companies c ON c.id = s.commercial_entity_id
            LEFT JOIN identity.users u ON u.id = pi.user_id
            WHERE s.id = @ShipperId
            LIMIT 1;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await conn.QueryFirstOrDefaultAsync<AdminShipperQueryRow>(
            new CommandDefinition(sql, new { ShipperId = shipperId }, cancellationToken: cancellationToken));

        if (row is null)
        {
            return null;
        }

        var items = await HydrateShippersAsync(conn, [row], todayUtc, alertDays, cancellationToken);
        return items[0];
    }

    public async Task<PagedProfilesResponseDto<AdminDriverListItemDto>> ListDriversPagedAsync(
        AdminDriversListFilter filter,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        var searchPattern = BuildLikePattern(filter.Search);
        var offset = (filter.Page - 1) * filter.PageSize;
        var alertCutoff = todayUtc.AddDays(ExpiryRadarCalculator.NormalizeAlertDays(alertDays));

        const string baseCte = """
            WITH driver_base AS (
                SELECT
                    d.id AS DriverId,
                    d.portal_account_id AS PortalAccountId,
                    pi.user_id AS UserId,
                    pi.id AS PersonalIdentityId,
                    d.driver_type AS DriverType,
                    d.operational_status AS OperationalStatus,
                    d.status_reason AS StatusReason,
                    d.license_number AS LicenseNumber,
                    d.license_category AS LicenseCategory,
                    d.license_expiry_date AS LicenseExpiryDate,
                    pi.first_name AS FirstName,
                    pi.second_name AS SecondName,
                    pi.third_name AS ThirdName,
                    pi.last_name AS LastName,
                    (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) AS FullName,
                    pi.id_document_type AS IdDocumentType,
                    btrim(pi.nationality_code) AS NationalityCode,
                    pi.id_number AS IdNumber,
                    pi.id_issuing_authority AS IdIssuingAuthority,
                    pi.id_issue_date AS IdIssueDate,
                    pi.id_expiry_date AS IdExpiryDate,
                    pi.place_of_birth AS PlaceOfBirth,
                    pi.date_of_birth AS DateOfBirth,
                    u.customer_code AS CustomerCode,
                    u.country_code AS CountryCode,
                    u.phone_number AS PhoneNumber,
                    u.email AS Email,
                    d.source_request_id AS SourceRequestId,
                    pi.source_request_id AS IdentitySourceRequestId,
                    d.approved_by_staff_id AS ApprovedByStaffId,
                    d.approved_at AS ApprovedAt,
                    d.xmin::text AS RowVersion,
                    (
                        SELECT MIN(da.expiry_date)
                        FROM documents.approved_attachments da
                        WHERE da.is_current = true
                          AND da.expiry_date IS NOT NULL
                          AND (
                              (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                              OR (da.entity_type = 'DRIVER' AND da.owner_id = d.id)
                          )
                    ) AS NextDocumentExpiry
                FROM profiles.drivers d
                JOIN profiles.identities pi ON pi.id = d.personal_identity_id
                LEFT JOIN identity.users u ON u.id = pi.user_id
                WHERE (@Status IS NULL OR d.operational_status = @Status)
                  AND (@DriverType IS NULL OR d.driver_type = @DriverType)
                  AND (
                      @SearchPattern IS NULL
                      OR (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) ILIKE @SearchPattern ESCAPE '\'
                      OR d.license_number ILIKE @SearchPattern ESCAPE '\'
                      OR pi.id_number ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.phone_number, '') ILIKE @SearchPattern ESCAPE '\'
                      OR (COALESCE(u.country_code, '') || COALESCE(u.phone_number, '')) ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.customer_code, '') ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.email, '') ILIKE @SearchPattern ESCAPE '\'
                  )
            ),
            filtered AS (
                SELECT *
                FROM driver_base
                WHERE (
                    @ExpiryStatus IS NULL
                    OR (@ExpiryStatus = 'EXPIRED' AND NextDocumentExpiry IS NOT NULL AND NextDocumentExpiry < @TodayUtc)
                    OR (@ExpiryStatus = 'EXPIRING_SOON' AND NextDocumentExpiry IS NOT NULL AND NextDocumentExpiry >= @TodayUtc AND NextDocumentExpiry <= @AlertCutoff)
                    OR (@ExpiryStatus = 'VALID' AND (NextDocumentExpiry IS NULL OR NextDocumentExpiry > @AlertCutoff))
                )
            )
            """;

        const string countSql = baseCte + " SELECT COUNT(*)::int FROM filtered;";
        const string dataSql = baseCte + " SELECT * FROM filtered ORDER BY ApprovedAt DESC LIMIT @PageSize OFFSET @Offset;";

        var parameters = new
        {
            Status = filter.Status,
            DriverType = filter.DriverType,
            SearchPattern = searchPattern,
            ExpiryStatus = filter.ExpiryStatus,
            TodayUtc = todayUtc.ToDateTime(TimeOnly.MinValue),
            AlertCutoff = alertCutoff.ToDateTime(TimeOnly.MinValue),
            PageSize = filter.PageSize,
            Offset = offset
        };

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var totalCount = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken));

        if (totalCount == 0)
        {
            return new PagedProfilesResponseDto<AdminDriverListItemDto>(
                [],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 0, false));
        }

        var rows = (await conn.QueryAsync<AdminDriverQueryRow>(
            new CommandDefinition(dataSql, parameters, cancellationToken: cancellationToken))).AsList();

        var items = await HydrateDriversAsync(conn, rows, todayUtc, alertDays, cancellationToken);
        var hasNext = offset + items.Count < totalCount;

        return new PagedProfilesResponseDto<AdminDriverListItemDto>(
            items,
            new AdminProfilesPaginationDto(filter.Page, filter.PageSize, totalCount, hasNext));
    }

    public async Task<AdminDriverListItemDto?> GetDriverByIdAsync(
        Guid driverId,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                d.id AS DriverId,
                d.portal_account_id AS PortalAccountId,
                pi.user_id AS UserId,
                pi.id AS PersonalIdentityId,
                d.driver_type AS DriverType,
                d.operational_status AS OperationalStatus,
                d.status_reason AS StatusReason,
                d.license_number AS LicenseNumber,
                d.license_category AS LicenseCategory,
                d.license_expiry_date AS LicenseExpiryDate,
                pi.first_name AS FirstName,
                pi.second_name AS SecondName,
                pi.third_name AS ThirdName,
                pi.last_name AS LastName,
                (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) AS FullName,
                pi.id_document_type AS IdDocumentType,
                btrim(pi.nationality_code) AS NationalityCode,
                pi.id_number AS IdNumber,
                pi.id_issuing_authority AS IdIssuingAuthority,
                pi.id_issue_date AS IdIssueDate,
                pi.id_expiry_date AS IdExpiryDate,
                pi.place_of_birth AS PlaceOfBirth,
                pi.date_of_birth AS DateOfBirth,
                u.customer_code AS CustomerCode,
                u.country_code AS CountryCode,
                u.phone_number AS PhoneNumber,
                u.email AS Email,
                d.source_request_id AS SourceRequestId,
                pi.source_request_id AS IdentitySourceRequestId,
                d.approved_by_staff_id AS ApprovedByStaffId,
                d.approved_at AS ApprovedAt,
                d.xmin::text AS RowVersion,
                (
                    SELECT MIN(da.expiry_date)
                    FROM documents.approved_attachments da
                    WHERE da.is_current = true
                      AND da.expiry_date IS NOT NULL
                      AND (
                          (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                          OR (da.entity_type = 'DRIVER' AND da.owner_id = d.id)
                      )
                ) AS NextDocumentExpiry
            FROM profiles.drivers d
            JOIN profiles.identities pi ON pi.id = d.personal_identity_id
            LEFT JOIN identity.users u ON u.id = pi.user_id
            WHERE d.id = @DriverId
            LIMIT 1;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await conn.QueryFirstOrDefaultAsync<AdminDriverQueryRow>(
            new CommandDefinition(sql, new { DriverId = driverId }, cancellationToken: cancellationToken));

        if (row is null)
        {
            return null;
        }

        var items = await HydrateDriversAsync(conn, [row], todayUtc, alertDays, cancellationToken);
        return items[0];
    }

    public async Task<PagedProfilesResponseDto<AdminPartnerListItemDto>> ListPartnersPagedAsync(
        AdminProfilesListFilter filter,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        var searchPattern = BuildLikePattern(filter.Search);
        var offset = (filter.Page - 1) * filter.PageSize;
        var alertCutoff = todayUtc.AddDays(ExpiryRadarCalculator.NormalizeAlertDays(alertDays));

        const string baseCte = """
            WITH partner_base AS (
                SELECT
                    p.id AS PartnerId,
                    p.portal_account_id AS PortalAccountId,
                    pi.user_id AS UserId,
                    pi.id AS PersonalIdentityId,
                    p.commercial_entity_id AS CommercialEntityId,
                    p.company_code AS CompanyCode,
                    p.transport_license_number AS TransportLicenseNumber,
                    p.transport_license_expiry_date AS TransportLicenseExpiryDate,
                    p.operational_status AS OperationalStatus,
                    p.status_reason AS StatusReason,
                    c.enterprise_name AS EnterpriseName,
                    c.commercial_registration_number AS CommercialRegistrationNumber,
                    c.cr_expiry_date AS CrExpiryDate,
                    pi.first_name AS RepFirstName,
                    pi.second_name AS RepSecondName,
                    pi.third_name AS RepThirdName,
                    pi.last_name AS RepLastName,
                    (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) AS RepFullName,
                    pi.id_document_type AS RepIdDocumentType,
                    btrim(pi.nationality_code) AS RepNationalityCode,
                    pi.id_number AS RepIdNumber,
                    pi.id_issuing_authority AS RepIdIssuingAuthority,
                    pi.id_issue_date AS RepIdIssueDate,
                    pi.id_expiry_date AS RepIdExpiryDate,
                    pi.place_of_birth AS RepPlaceOfBirth,
                    pi.date_of_birth AS RepDateOfBirth,
                    u.customer_code AS CustomerCode,
                    u.country_code AS CountryCode,
                    u.phone_number AS PhoneNumber,
                    u.email AS Email,
                    p.source_request_id AS SourceRequestId,
                    pi.source_request_id AS IdentitySourceRequestId,
                    p.approved_by_staff_id AS ApprovedByStaffId,
                    p.approved_at AS ApprovedAt,
                    p.xmin::text AS RowVersion,
                    (
                        SELECT MIN(da.expiry_date)
                        FROM documents.approved_attachments da
                        WHERE da.is_current = true
                          AND da.expiry_date IS NOT NULL
                          AND (
                              (da.entity_type = 'COMPANY' AND da.owner_id = p.commercial_entity_id)
                              OR (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                          )
                    ) AS NextDocumentExpiry
                FROM profiles.partners p
                JOIN profiles.companies c ON c.id = p.commercial_entity_id
                JOIN profiles.identities pi ON pi.id = c.personal_identity_id
                LEFT JOIN identity.users u ON u.id = pi.user_id
                WHERE (@Status IS NULL OR p.operational_status = @Status)
                  AND (
                      @SearchPattern IS NULL
                      OR c.enterprise_name ILIKE @SearchPattern ESCAPE '\'
                      OR c.commercial_registration_number ILIKE @SearchPattern ESCAPE '\'
                      OR p.company_code ILIKE @SearchPattern ESCAPE '\'
                      OR p.transport_license_number ILIKE @SearchPattern ESCAPE '\'
                      OR (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) ILIKE @SearchPattern ESCAPE '\'
                      OR pi.id_number ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.phone_number, '') ILIKE @SearchPattern ESCAPE '\'
                      OR (COALESCE(u.country_code, '') || COALESCE(u.phone_number, '')) ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.customer_code, '') ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.email, '') ILIKE @SearchPattern ESCAPE '\'
                  )
            ),
            filtered AS (
                SELECT *
                FROM partner_base
                WHERE (
                    @ExpiryStatus IS NULL
                    OR (@ExpiryStatus = 'EXPIRED' AND NextDocumentExpiry IS NOT NULL AND NextDocumentExpiry < @TodayUtc)
                    OR (@ExpiryStatus = 'EXPIRING_SOON' AND NextDocumentExpiry IS NOT NULL AND NextDocumentExpiry >= @TodayUtc AND NextDocumentExpiry <= @AlertCutoff)
                    OR (@ExpiryStatus = 'VALID' AND (NextDocumentExpiry IS NULL OR NextDocumentExpiry > @AlertCutoff))
                )
            )
            """;

        const string countSql = baseCte + " SELECT COUNT(*)::int FROM filtered;";
        const string dataSql = baseCte + " SELECT * FROM filtered ORDER BY ApprovedAt DESC LIMIT @PageSize OFFSET @Offset;";

        var parameters = new
        {
            Status = filter.Status,
            SearchPattern = searchPattern,
            ExpiryStatus = filter.ExpiryStatus,
            TodayUtc = todayUtc.ToDateTime(TimeOnly.MinValue),
            AlertCutoff = alertCutoff.ToDateTime(TimeOnly.MinValue),
            PageSize = filter.PageSize,
            Offset = offset
        };

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var totalCount = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken));

        if (totalCount == 0)
        {
            return new PagedProfilesResponseDto<AdminPartnerListItemDto>(
                [],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 0, false));
        }

        var rows = (await conn.QueryAsync<AdminPartnerQueryRow>(
            new CommandDefinition(dataSql, parameters, cancellationToken: cancellationToken))).AsList();

        var items = await HydratePartnersAsync(conn, rows, todayUtc, alertDays, cancellationToken);
        var hasNext = offset + items.Count < totalCount;

        return new PagedProfilesResponseDto<AdminPartnerListItemDto>(
            items,
            new AdminProfilesPaginationDto(filter.Page, filter.PageSize, totalCount, hasNext));
    }

    public async Task<AdminPartnerListItemDto?> GetPartnerByIdAsync(
        Guid partnerId,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                p.id AS PartnerId,
                p.portal_account_id AS PortalAccountId,
                pi.user_id AS UserId,
                pi.id AS PersonalIdentityId,
                p.commercial_entity_id AS CommercialEntityId,
                p.company_code AS CompanyCode,
                p.transport_license_number AS TransportLicenseNumber,
                p.transport_license_expiry_date AS TransportLicenseExpiryDate,
                p.operational_status AS OperationalStatus,
                p.status_reason AS StatusReason,
                c.enterprise_name AS EnterpriseName,
                c.commercial_registration_number AS CommercialRegistrationNumber,
                c.cr_expiry_date AS CrExpiryDate,
                pi.first_name AS RepFirstName,
                pi.second_name AS RepSecondName,
                pi.third_name AS RepThirdName,
                pi.last_name AS RepLastName,
                (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) AS RepFullName,
                pi.id_document_type AS RepIdDocumentType,
                btrim(pi.nationality_code) AS RepNationalityCode,
                pi.id_number AS RepIdNumber,
                pi.id_issuing_authority AS RepIdIssuingAuthority,
                pi.id_issue_date AS RepIdIssueDate,
                pi.id_expiry_date AS RepIdExpiryDate,
                pi.place_of_birth AS RepPlaceOfBirth,
                pi.date_of_birth AS RepDateOfBirth,
                u.customer_code AS CustomerCode,
                u.country_code AS CountryCode,
                u.phone_number AS PhoneNumber,
                u.email AS Email,
                p.source_request_id AS SourceRequestId,
                pi.source_request_id AS IdentitySourceRequestId,
                p.approved_by_staff_id AS ApprovedByStaffId,
                p.approved_at AS ApprovedAt,
                p.xmin::text AS RowVersion,
                (
                    SELECT MIN(da.expiry_date)
                    FROM documents.approved_attachments da
                    WHERE da.is_current = true
                      AND da.expiry_date IS NOT NULL
                      AND (
                          (da.entity_type = 'COMPANY' AND da.owner_id = p.commercial_entity_id)
                          OR (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                      )
                ) AS NextDocumentExpiry
            FROM profiles.partners p
            JOIN profiles.companies c ON c.id = p.commercial_entity_id
            JOIN profiles.identities pi ON pi.id = c.personal_identity_id
            LEFT JOIN identity.users u ON u.id = pi.user_id
            WHERE p.id = @PartnerId
            LIMIT 1;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await conn.QueryFirstOrDefaultAsync<AdminPartnerQueryRow>(
            new CommandDefinition(sql, new { PartnerId = partnerId }, cancellationToken: cancellationToken));

        if (row is null)
        {
            return null;
        }

        var items = await HydratePartnersAsync(conn, [row], todayUtc, alertDays, cancellationToken);
        return items[0];
    }

    public async Task<StoredApprovedDocumentDto?> GetApprovedDocumentByIdAsync(
        Guid documentId,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                id AS Id,
                file_storage_key AS FileStorageKey,
                mime_type AS MimeType
            FROM documents.approved_attachments
            WHERE id = @DocumentId
            LIMIT 1;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.QueryFirstOrDefaultAsync<StoredApprovedDocumentDto>(
            new CommandDefinition(sql, new { DocumentId = documentId }, cancellationToken: cancellationToken));
    }

    public async Task<AdminProfilesSummaryDto> GetAdminSummaryAsync(
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        var alertCutoff = todayUtc.AddDays(ExpiryRadarCalculator.NormalizeAlertDays(alertDays));

        const string sql = """
            WITH all_profiles AS (
                SELECT
                    'SHIPPER'::text AS category,
                    pi.user_id AS user_id,
                    (
                        SELECT MIN(da.expiry_date)
                        FROM documents.approved_attachments da
                        WHERE da.is_current = true
                          AND da.expiry_date IS NOT NULL
                          AND (
                              (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                              OR (s.commercial_entity_id IS NOT NULL AND da.entity_type = 'COMPANY' AND da.owner_id = s.commercial_entity_id)
                          )
                    ) AS next_expiry
                FROM profiles.shippers s
                JOIN profiles.identities pi ON pi.id = s.personal_identity_id

                UNION ALL

                SELECT
                    'DRIVER'::text AS category,
                    pi.user_id AS user_id,
                    (
                        SELECT MIN(da.expiry_date)
                        FROM documents.approved_attachments da
                        WHERE da.is_current = true
                          AND da.expiry_date IS NOT NULL
                          AND (
                              (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                              OR (da.entity_type = 'DRIVER' AND da.owner_id = d.id)
                          )
                    ) AS next_expiry
                FROM profiles.drivers d
                JOIN profiles.identities pi ON pi.id = d.personal_identity_id

                UNION ALL

                SELECT
                    'PARTNER'::text AS category,
                    pi.user_id AS user_id,
                    (
                        SELECT MIN(da.expiry_date)
                        FROM documents.approved_attachments da
                        WHERE da.is_current = true
                          AND da.expiry_date IS NOT NULL
                          AND (
                              (da.entity_type = 'COMPANY' AND da.owner_id = p.commercial_entity_id)
                              OR (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                          )
                    ) AS next_expiry
                FROM profiles.partners p
                JOIN profiles.companies c ON c.id = p.commercial_entity_id
                JOIN profiles.identities pi ON pi.id = c.personal_identity_id
            ),
            classified AS (
                SELECT
                    category,
                    user_id,
                    CASE
                        WHEN next_expiry IS NOT NULL AND next_expiry < @TodayUtc THEN 'EXPIRED'
                        WHEN next_expiry IS NOT NULL AND next_expiry >= @TodayUtc AND next_expiry <= @AlertCutoff THEN 'EXPIRING_SOON'
                        ELSE 'VALID'
                    END AS expiry_status
                FROM all_profiles
            )
            SELECT
                COUNT(DISTINCT user_id)::int AS TotalUsers,
                COUNT(*)::int AS AllProfilesCount,
                COUNT(*) FILTER (WHERE category = 'SHIPPER')::int AS ShippersCount,
                COUNT(*) FILTER (WHERE category = 'DRIVER')::int AS DriversCount,
                COUNT(*) FILTER (WHERE category = 'PARTNER')::int AS PartnersCount,
                COUNT(*) FILTER (WHERE expiry_status = 'VALID')::int AS AllValid,
                COUNT(*) FILTER (WHERE expiry_status = 'EXPIRING_SOON')::int AS AllExpiringSoon,
                COUNT(*) FILTER (WHERE expiry_status = 'EXPIRED')::int AS AllExpired,
                COUNT(*) FILTER (WHERE category = 'SHIPPER' AND expiry_status = 'VALID')::int AS ShippersValid,
                COUNT(*) FILTER (WHERE category = 'SHIPPER' AND expiry_status = 'EXPIRING_SOON')::int AS ShippersExpiringSoon,
                COUNT(*) FILTER (WHERE category = 'SHIPPER' AND expiry_status = 'EXPIRED')::int AS ShippersExpired,
                COUNT(*) FILTER (WHERE category = 'DRIVER' AND expiry_status = 'VALID')::int AS DriversValid,
                COUNT(*) FILTER (WHERE category = 'DRIVER' AND expiry_status = 'EXPIRING_SOON')::int AS DriversExpiringSoon,
                COUNT(*) FILTER (WHERE category = 'DRIVER' AND expiry_status = 'EXPIRED')::int AS DriversExpired,
                COUNT(*) FILTER (WHERE category = 'PARTNER' AND expiry_status = 'VALID')::int AS PartnersValid,
                COUNT(*) FILTER (WHERE category = 'PARTNER' AND expiry_status = 'EXPIRING_SOON')::int AS PartnersExpiringSoon,
                COUNT(*) FILTER (WHERE category = 'PARTNER' AND expiry_status = 'EXPIRED')::int AS PartnersExpired
            FROM classified;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await conn.QuerySingleAsync<AdminSummaryQueryRow>(
            new CommandDefinition(
                sql,
                new
                {
                    TodayUtc = todayUtc.ToDateTime(TimeOnly.MinValue),
                    AlertCutoff = alertCutoff.ToDateTime(TimeOnly.MinValue)
                },
                cancellationToken: cancellationToken));

        return new AdminProfilesSummaryDto(
            row.TotalUsers,
            row.AllProfilesCount,
            row.ShippersCount,
            row.DriversCount,
            row.PartnersCount,
            new CategoryExpirySummaryDto(
                new ExpiryRadarCountsDto(row.AllValid, row.AllExpiringSoon, row.AllExpired),
                new ExpiryRadarCountsDto(row.ShippersValid, row.ShippersExpiringSoon, row.ShippersExpired),
                new ExpiryRadarCountsDto(row.DriversValid, row.DriversExpiringSoon, row.DriversExpired),
                new ExpiryRadarCountsDto(row.PartnersValid, row.PartnersExpiringSoon, row.PartnersExpired)));
    }

    public async Task<PagedProfilesResponseDto<AdminUnifiedProfileItemDto>> ListUnifiedDirectoryPagedAsync(
        AdminUnifiedDirectoryFilter filter,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        var searchPattern = BuildLikePattern(filter.Search);
        var offset = (filter.Page - 1) * filter.PageSize;
        var alertCutoff = todayUtc.AddDays(ExpiryRadarCalculator.NormalizeAlertDays(alertDays));

        const string baseCte = """
            WITH unified_base AS (
                SELECT
                    s.id AS ProfileId,
                    'SHIPPER'::text AS Category,
                    s.shipper_type::text AS SubType,
                    pi.user_id AS UserId,
                    s.portal_account_id AS PortalAccountId,
                    (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) AS FullName,
                    c.enterprise_name AS CompanyName,
                    u.phone_number AS Phone,
                    u.customer_code AS CustomerCode,
                    u.country_code AS CountryCode,
                    s.operational_status::text AS OperationalStatus,
                    pi.operational_status::text AS IdentityStatus,
                    s.created_at AS CreatedAtUtc,
                    s.approved_at AS ApprovedAt,
                    (
                        SELECT MIN(da.expiry_date)
                        FROM documents.approved_attachments da
                        WHERE da.is_current = true
                          AND da.expiry_date IS NOT NULL
                          AND (
                              (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                              OR (s.commercial_entity_id IS NOT NULL AND da.entity_type = 'COMPANY' AND da.owner_id = s.commercial_entity_id)
                          )
                    ) AS EarliestExpiryDate
                FROM profiles.shippers s
                JOIN profiles.identities pi ON pi.id = s.personal_identity_id
                LEFT JOIN profiles.companies c ON c.id = s.commercial_entity_id
                LEFT JOIN identity.users u ON u.id = pi.user_id
                WHERE (@Category IS NULL OR @Category = 'SHIPPERS')
                  AND (@Status IS NULL OR s.operational_status = @Status)
                  AND (
                      @SearchPattern IS NULL
                      OR (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(c.enterprise_name, '') ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(c.commercial_registration_number, '') ILIKE @SearchPattern ESCAPE '\'
                      OR pi.id_number ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.phone_number, '') ILIKE @SearchPattern ESCAPE '\'
                      OR (COALESCE(u.country_code, '') || COALESCE(u.phone_number, '')) ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.customer_code, '') ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.email, '') ILIKE @SearchPattern ESCAPE '\'
                  )

                UNION ALL

                SELECT
                    d.id AS ProfileId,
                    'DRIVER'::text AS Category,
                    d.driver_type::text AS SubType,
                    pi.user_id AS UserId,
                    d.portal_account_id AS PortalAccountId,
                    (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) AS FullName,
                    NULL::text AS CompanyName,
                    u.phone_number AS Phone,
                    u.customer_code AS CustomerCode,
                    u.country_code AS CountryCode,
                    d.operational_status::text AS OperationalStatus,
                    pi.operational_status::text AS IdentityStatus,
                    d.created_at AS CreatedAtUtc,
                    d.approved_at AS ApprovedAt,
                    (
                        SELECT MIN(da.expiry_date)
                        FROM documents.approved_attachments da
                        WHERE da.is_current = true
                          AND da.expiry_date IS NOT NULL
                          AND (
                              (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                              OR (da.entity_type = 'DRIVER' AND da.owner_id = d.id)
                          )
                    ) AS EarliestExpiryDate
                FROM profiles.drivers d
                JOIN profiles.identities pi ON pi.id = d.personal_identity_id
                LEFT JOIN identity.users u ON u.id = pi.user_id
                WHERE (@Category IS NULL OR @Category = 'DRIVERS')
                  AND (@Status IS NULL OR d.operational_status = @Status)
                  AND (
                      @SearchPattern IS NULL
                      OR (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) ILIKE @SearchPattern ESCAPE '\'
                      OR d.license_number ILIKE @SearchPattern ESCAPE '\'
                      OR pi.id_number ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.phone_number, '') ILIKE @SearchPattern ESCAPE '\'
                      OR (COALESCE(u.country_code, '') || COALESCE(u.phone_number, '')) ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.customer_code, '') ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.email, '') ILIKE @SearchPattern ESCAPE '\'
                  )

                UNION ALL

                SELECT
                    p.id AS ProfileId,
                    'PARTNER'::text AS Category,
                    'COMPANY'::text AS SubType,
                    pi.user_id AS UserId,
                    p.portal_account_id AS PortalAccountId,
                    (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) AS FullName,
                    c.enterprise_name AS CompanyName,
                    u.phone_number AS Phone,
                    u.customer_code AS CustomerCode,
                    u.country_code AS CountryCode,
                    p.operational_status::text AS OperationalStatus,
                    pi.operational_status::text AS IdentityStatus,
                    p.created_at AS CreatedAtUtc,
                    p.approved_at AS ApprovedAt,
                    (
                        SELECT MIN(da.expiry_date)
                        FROM documents.approved_attachments da
                        WHERE da.is_current = true
                          AND da.expiry_date IS NOT NULL
                          AND (
                              (da.entity_type = 'COMPANY' AND da.owner_id = p.commercial_entity_id)
                              OR (da.entity_type = 'PERSONAL_ID' AND da.owner_id = pi.id)
                          )
                    ) AS EarliestExpiryDate
                FROM profiles.partners p
                JOIN profiles.companies c ON c.id = p.commercial_entity_id
                JOIN profiles.identities pi ON pi.id = c.personal_identity_id
                LEFT JOIN identity.users u ON u.id = pi.user_id
                WHERE (@Category IS NULL OR @Category = 'PARTNERS')
                  AND (@Status IS NULL OR p.operational_status = @Status)
                  AND (
                      @SearchPattern IS NULL
                      OR c.enterprise_name ILIKE @SearchPattern ESCAPE '\'
                      OR c.commercial_registration_number ILIKE @SearchPattern ESCAPE '\'
                      OR p.company_code ILIKE @SearchPattern ESCAPE '\'
                      OR p.transport_license_number ILIKE @SearchPattern ESCAPE '\'
                      OR (pi.first_name || ' ' || pi.second_name || ' ' || pi.third_name || ' ' || pi.last_name) ILIKE @SearchPattern ESCAPE '\'
                      OR pi.id_number ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.phone_number, '') ILIKE @SearchPattern ESCAPE '\'
                      OR (COALESCE(u.country_code, '') || COALESCE(u.phone_number, '')) ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.customer_code, '') ILIKE @SearchPattern ESCAPE '\'
                      OR COALESCE(u.email, '') ILIKE @SearchPattern ESCAPE '\'
                  )
            ),
            filtered AS (
                SELECT *
                FROM unified_base
                WHERE (
                    @ExpiryStatus IS NULL
                    OR (@ExpiryStatus = 'EXPIRED' AND EarliestExpiryDate IS NOT NULL AND EarliestExpiryDate < @TodayUtc)
                    OR (@ExpiryStatus = 'EXPIRING_SOON' AND EarliestExpiryDate IS NOT NULL AND EarliestExpiryDate >= @TodayUtc AND EarliestExpiryDate <= @AlertCutoff)
                    OR (@ExpiryStatus = 'VALID' AND (EarliestExpiryDate IS NULL OR EarliestExpiryDate > @AlertCutoff))
                )
            )
            """;

        const string countSql = baseCte + " SELECT COUNT(*)::int FROM filtered;";
        const string dataSql = baseCte + " SELECT * FROM filtered ORDER BY ApprovedAt DESC, CreatedAtUtc DESC, ProfileId DESC LIMIT @PageSize OFFSET @Offset;";

        var parameters = new
        {
            Category = filter.Category,
            Status = filter.Status,
            SearchPattern = searchPattern,
            ExpiryStatus = filter.ExpiryStatus,
            TodayUtc = todayUtc.ToDateTime(TimeOnly.MinValue),
            AlertCutoff = alertCutoff.ToDateTime(TimeOnly.MinValue),
            PageSize = filter.PageSize,
            Offset = offset
        };

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var totalCount = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(countSql, parameters, cancellationToken: cancellationToken));

        if (totalCount == 0)
        {
            return new PagedProfilesResponseDto<AdminUnifiedProfileItemDto>(
                [],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 0, false));
        }

        var rows = (await conn.QueryAsync<AdminUnifiedProfileQueryRow>(
            new CommandDefinition(dataSql, parameters, cancellationToken: cancellationToken))).AsList();

        var items = rows.Select(r =>
        {
            var earliestExpiry = r.EarliestExpiryDate.HasValue
                ? DateOnly.FromDateTime(r.EarliestExpiryDate.Value)
                : (DateOnly?)null;
            var expiryStatus = ExpiryRadarCalculator.CalculateStatus(earliestExpiry, todayUtc, alertDays);
            var detailRoute = r.Category switch
            {
                "SHIPPER" => $"/api/v1/profiles/admin/shippers/{r.ProfileId}",
                "DRIVER" => $"/api/v1/profiles/admin/drivers/{r.ProfileId}",
                "PARTNER" => $"/api/v1/profiles/admin/partners/{r.ProfileId}",
                _ => string.Empty
            };

            return new AdminUnifiedProfileItemDto(
                r.ProfileId,
                r.Category,
                r.SubType,
                r.UserId,
                r.PortalAccountId,
                r.FullName,
                r.CompanyName,
                r.Phone,
                r.OperationalStatus,
                r.IdentityStatus,
                expiryStatus,
                earliestExpiry,
                ToUtcOffset(r.CreatedAtUtc),
                detailRoute,
                r.CustomerCode,
                r.CountryCode);
        }).ToList();

        var hasNext = offset + items.Count < totalCount;
        return new PagedProfilesResponseDto<AdminUnifiedProfileItemDto>(
            items,
            new AdminProfilesPaginationDto(filter.Page, filter.PageSize, totalCount, hasNext));
    }

    private static async Task<List<AdminShipperListItemDto>> HydrateShippersAsync(
        NpgsqlConnection conn,
        List<AdminShipperQueryRow> rows,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        var identityIds = rows.Select(r => r.PersonalIdentityId).Distinct().ToArray();
        var companyIds = rows
            .Where(r => r.CommercialEntityId.HasValue)
            .Select(r => r.CommercialEntityId!.Value)
            .Distinct()
            .ToArray();

        var docs = await LoadCurrentApprovedAttachmentsAsync(
            conn,
            identityIds,
            [],
            companyIds,
            todayUtc,
            alertDays,
            cancellationToken);

        var openRequests = await LoadOpenVerificationRequestsAsync(
            conn,
            rows.Select(r => r.PortalAccountId).Distinct().ToArray(),
            cancellationToken);

        return rows.Select(r =>
        {
            var nextExpiry = r.NextDocumentExpiry.HasValue
                ? DateOnly.FromDateTime(r.NextDocumentExpiry.Value)
                : (DateOnly?)null;
            var expiryStatus = ExpiryRadarCalculator.CalculateStatus(nextExpiry, todayUtc, alertDays);
            openRequests.TryGetValue(r.PortalAccountId, out var openReq);

            return new AdminShipperListItemDto(
                r.ShipperId,
                r.PortalAccountId,
                r.UserId,
                r.ShipperType,
                r.OperationalStatus,
                r.StatusReason,
                r.FirstName,
                r.SecondName,
                r.ThirdName,
                r.LastName,
                r.FullName,
                r.IdDocumentType,
                r.NationalityCode,
                r.IdNumber,
                r.IdIssuingAuthority,
                DateOnly.FromDateTime(r.IdIssueDate),
                DateOnly.FromDateTime(r.IdExpiryDate),
                r.PlaceOfBirth,
                DateOnly.FromDateTime(r.DateOfBirth),
                r.CustomerCode,
                r.CountryCode,
                r.PhoneNumber,
                r.Email,
                r.EnterpriseName,
                r.CommercialRegistrationNumber,
                r.CrExpiryDate.HasValue ? DateOnly.FromDateTime(r.CrExpiryDate.Value) : null,
                r.SourceRequestId,
                r.IdentitySourceRequestId,
                r.ApprovedByStaffId,
                null,
                null,
                ToUtcOffset(r.ApprovedAt),
                expiryStatus,
                nextExpiry,
                r.RowVersion,
                GetDocs(docs, "PERSONAL_ID", r.PersonalIdentityId),
                r.CommercialEntityId.HasValue ? GetDocs(docs, "COMPANY", r.CommercialEntityId.Value) : [],
                openReq.OpenUpdateRequestId,
                openReq.OpenUpgradeRequestId);
        }).ToList();
    }

    private static async Task<List<AdminDriverListItemDto>> HydrateDriversAsync(
        NpgsqlConnection conn,
        List<AdminDriverQueryRow> rows,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        var identityIds = rows.Select(r => r.PersonalIdentityId).Distinct().ToArray();
        var driverIds = rows.Select(r => r.DriverId).Distinct().ToArray();

        var docs = await LoadCurrentApprovedAttachmentsAsync(
            conn,
            identityIds,
            driverIds,
            [],
            todayUtc,
            alertDays,
            cancellationToken);

        var openRequests = await LoadOpenVerificationRequestsAsync(
            conn,
            rows.Select(r => r.PortalAccountId).Distinct().ToArray(),
            cancellationToken);

        return rows.Select(r =>
        {
            var nextExpiry = r.NextDocumentExpiry.HasValue
                ? DateOnly.FromDateTime(r.NextDocumentExpiry.Value)
                : (DateOnly?)null;
            var expiryStatus = ExpiryRadarCalculator.CalculateStatus(nextExpiry, todayUtc, alertDays);
            openRequests.TryGetValue(r.PortalAccountId, out var openReq);

            return new AdminDriverListItemDto(
                r.DriverId,
                r.PortalAccountId,
                r.UserId,
                r.PersonalIdentityId,
                r.DriverType,
                r.OperationalStatus,
                r.StatusReason,
                r.LicenseNumber,
                r.LicenseCategory,
                DateOnly.FromDateTime(r.LicenseExpiryDate),
                r.FirstName,
                r.SecondName,
                r.ThirdName,
                r.LastName,
                r.FullName,
                r.IdDocumentType,
                r.NationalityCode,
                r.IdNumber,
                r.IdIssuingAuthority,
                DateOnly.FromDateTime(r.IdIssueDate),
                DateOnly.FromDateTime(r.IdExpiryDate),
                r.PlaceOfBirth,
                DateOnly.FromDateTime(r.DateOfBirth),
                r.CustomerCode,
                r.CountryCode,
                r.PhoneNumber,
                r.Email,
                r.SourceRequestId,
                r.IdentitySourceRequestId,
                r.ApprovedByStaffId,
                null,
                null,
                ToUtcOffset(r.ApprovedAt),
                expiryStatus,
                nextExpiry,
                r.RowVersion,
                GetDocs(docs, "PERSONAL_ID", r.PersonalIdentityId),
                GetDocs(docs, "DRIVER", r.DriverId),
                openReq.OpenUpdateRequestId);
        }).ToList();
    }

    private static async Task<List<AdminPartnerListItemDto>> HydratePartnersAsync(
        NpgsqlConnection conn,
        List<AdminPartnerQueryRow> rows,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        var identityIds = rows.Select(r => r.PersonalIdentityId).Distinct().ToArray();
        var companyIds = rows.Select(r => r.CommercialEntityId).Distinct().ToArray();

        var docs = await LoadCurrentApprovedAttachmentsAsync(
            conn,
            identityIds,
            [],
            companyIds,
            todayUtc,
            alertDays,
            cancellationToken);

        var openRequests = await LoadOpenVerificationRequestsAsync(
            conn,
            rows.Select(r => r.PortalAccountId).Distinct().ToArray(),
            cancellationToken);

        return rows.Select(r =>
        {
            var nextExpiry = r.NextDocumentExpiry.HasValue
                ? DateOnly.FromDateTime(r.NextDocumentExpiry.Value)
                : (DateOnly?)null;
            var expiryStatus = ExpiryRadarCalculator.CalculateStatus(nextExpiry, todayUtc, alertDays);
            openRequests.TryGetValue(r.PortalAccountId, out var openReq);

            var companyAllDocs = GetDocs(docs, "COMPANY", r.CommercialEntityId);
            var transportDocs = companyAllDocs
                .Where(d => string.Equals(d.DocumentType, "TRANSPORT_LICENSE", StringComparison.Ordinal))
                .ToList();
            var companyDocs = companyAllDocs
                .Where(d => !string.Equals(d.DocumentType, "TRANSPORT_LICENSE", StringComparison.Ordinal))
                .ToList();

            return new AdminPartnerListItemDto(
                r.PartnerId,
                r.PortalAccountId,
                r.UserId,
                r.PersonalIdentityId,
                r.CommercialEntityId,
                r.CompanyCode,
                r.TransportLicenseNumber,
                DateOnly.FromDateTime(r.TransportLicenseExpiryDate),
                r.OperationalStatus,
                r.StatusReason,
                r.EnterpriseName,
                r.CommercialRegistrationNumber,
                DateOnly.FromDateTime(r.CrExpiryDate),
                r.RepFirstName,
                r.RepSecondName,
                r.RepThirdName,
                r.RepLastName,
                r.RepFullName,
                r.RepIdDocumentType,
                r.RepNationalityCode,
                r.RepIdNumber,
                r.RepIdIssuingAuthority,
                DateOnly.FromDateTime(r.RepIdIssueDate),
                DateOnly.FromDateTime(r.RepIdExpiryDate),
                r.RepPlaceOfBirth,
                DateOnly.FromDateTime(r.RepDateOfBirth),
                r.CustomerCode,
                r.CountryCode,
                r.PhoneNumber,
                r.Email,
                r.SourceRequestId,
                r.IdentitySourceRequestId,
                r.ApprovedByStaffId,
                null,
                null,
                ToUtcOffset(r.ApprovedAt),
                expiryStatus,
                nextExpiry,
                r.RowVersion,
                companyDocs,
                transportDocs,
                GetDocs(docs, "PERSONAL_ID", r.PersonalIdentityId),
                openReq.OpenUpdateRequestId);
        }).ToList();
    }

    private static async Task<Dictionary<Guid, (Guid? OpenUpdateRequestId, Guid? OpenUpgradeRequestId)>> LoadOpenVerificationRequestsAsync(
        NpgsqlConnection conn,
        Guid[] portalAccountIds,
        CancellationToken cancellationToken)
    {
        if (portalAccountIds.Length == 0)
        {
            return [];
        }

        const string sql = """
            SELECT
                r.portal_account_id AS PortalAccountId,
                r.id AS RequestId,
                (
                    r.attempt_number = 1
                    AND (cmp_d.company_role = 'BUSINESS_SHIPPER' OR upa.account_type = 'SHIPPER_BUSINESS')
                    AND EXISTS (
                        SELECT 1
                        FROM verification.request_sections rs
                        WHERE rs.request_id = r.id
                          AND rs.section_type = 'PERSONAL_ID'
                          AND rs.status = 'APPROVED'
                    )
                    AND EXISTS (
                        SELECT 1
                        FROM verification.request_sections rs
                        WHERE rs.request_id = r.id
                          AND rs.section_type IN ('COMPANY_DOCS', 'DRIVER_LICENSE', 'TRANSPORT_LICENSE')
                          AND rs.status = 'SUBMITTED'
                    )
                ) AS IsUpgrade,
                (
                    r.attempt_number > 1
                    AND EXISTS (
                        SELECT 1
                        FROM verification.request_sections rs
                        WHERE rs.request_id = r.id
                          AND rs.status = 'APPROVED'
                    )
                ) AS IsSectionUpdate
            FROM verification.requests r
            LEFT JOIN identity.user_portal_accounts upa ON upa.id = r.portal_account_id
            LEFT JOIN verification.company_drafts cmp_d ON cmp_d.request_id = r.id
            WHERE r.portal_account_id = ANY(@PortalAccountIds)
              AND r.status = 'SUBMITTED'
            ORDER BY r.submitted_at DESC NULLS LAST, r.updated_at DESC, r.created_at DESC;
            """;

        var rows = (await conn.QueryAsync<OpenVerificationRequestRow>(
            new CommandDefinition(sql, new { PortalAccountIds = portalAccountIds }, cancellationToken: cancellationToken))).AsList();

        var result = new Dictionary<Guid, (Guid? OpenUpdateRequestId, Guid? OpenUpgradeRequestId)>();
        foreach (var group in rows.GroupBy(r => r.PortalAccountId))
        {
            Guid? upgradeId = null;
            Guid? updateId = null;

            foreach (var row in group)
            {
                if (row.IsUpgrade)
                {
                    upgradeId ??= row.RequestId;
                }
                else if (row.IsSectionUpdate)
                {
                    updateId ??= row.RequestId;
                }
            }

            if (upgradeId.HasValue || updateId.HasValue)
            {
                result[group.Key] = (updateId, upgradeId);
            }
        }

        return result;
    }

    private static async Task<Dictionary<(string EntityType, Guid OwnerId), IReadOnlyList<ApprovedDocumentDto>>> LoadCurrentApprovedAttachmentsAsync(
        NpgsqlConnection conn,
        Guid[] identityIds,
        Guid[] driverIds,
        Guid[] companyIds,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken)
    {
        if (identityIds.Length == 0 && driverIds.Length == 0 && companyIds.Length == 0)
        {
            return [];
        }

        const string docsSql = """
            SELECT
                id AS Id,
                entity_type AS EntityType,
                owner_id AS OwnerId,
                document_type AS DocumentType,
                mime_type AS MimeType,
                file_size_bytes AS FileSizeBytes,
                approved_at AS ApprovedAt,
                expiry_date AS ExpiryDate
            FROM documents.approved_attachments
            WHERE is_current = true
              AND (
                  (entity_type = 'PERSONAL_ID' AND owner_id = ANY(@IdentityIds))
                  OR (entity_type = 'DRIVER' AND owner_id = ANY(@DriverIds))
                  OR (entity_type = 'COMPANY' AND owner_id = ANY(@CompanyIds))
              )
            ORDER BY document_type;
            """;

        var docRows = (await conn.QueryAsync<ApprovedAttachmentRow>(
            new CommandDefinition(
                docsSql,
                new { IdentityIds = identityIds, DriverIds = driverIds, CompanyIds = companyIds },
                cancellationToken: cancellationToken))).AsList();

        return docRows
            .GroupBy(d => (d.EntityType, d.OwnerId))
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<ApprovedDocumentDto>)g.Select(d =>
                {
                    var expiryDate = d.ExpiryDate.HasValue ? DateOnly.FromDateTime(d.ExpiryDate.Value) : (DateOnly?)null;
                    return new ApprovedDocumentDto(
                        d.Id,
                        d.DocumentType,
                        d.MimeType,
                        checked((int)d.FileSizeBytes),
                        ToUtcOffset(d.ApprovedAt),
                        expiryDate,
                        ExpiryRadarCalculator.CalculateStatus(expiryDate, todayUtc, alertDays));
                }).ToList());
    }

    private static IReadOnlyList<ApprovedDocumentDto> GetDocs(
        IReadOnlyDictionary<(string EntityType, Guid OwnerId), IReadOnlyList<ApprovedDocumentDto>> map,
        string entityType,
        Guid ownerId)
        => map.TryGetValue((entityType, ownerId), out var list) ? list : [];

    private static string? BuildLikePattern(string? search)
    {
        if (string.IsNullOrWhiteSpace(search))
        {
            return null;
        }

        var escaped = search.Trim()
            .Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal);

        return $"%{escaped}%";
    }

    private static DateTimeOffset ToUtcOffset(DateTime value)
        => new(DateTime.SpecifyKind(value, DateTimeKind.Utc));

    private sealed class ShipperProfileSummaryRow
    {
        public Guid ShipperId { get; init; }
        public Guid PortalAccountId { get; init; }
        public Guid PersonalIdentityId { get; init; }
        public string ShipperType { get; init; } = string.Empty;
        public string OperationalStatus { get; init; } = string.Empty;
        public string? StatusReason { get; init; }
        public DateTime ApprovedAt { get; init; }
        public string IdentityOperationalStatus { get; init; } = string.Empty;
        public string FirstName { get; init; } = string.Empty;
        public string SecondName { get; init; } = string.Empty;
        public string ThirdName { get; init; } = string.Empty;
        public string LastName { get; init; } = string.Empty;
        public string IdDocumentType { get; init; } = string.Empty;
        public string NationalityCode { get; init; } = string.Empty;
        public string IdNumber { get; init; } = string.Empty;
        public string IdIssuingAuthority { get; init; } = string.Empty;
        public DateTime IdIssueDate { get; init; }
        public DateTime IdExpiryDate { get; init; }
        public string PlaceOfBirth { get; init; } = string.Empty;
        public DateTime DateOfBirth { get; init; }
        public Guid? CommercialEntityId { get; init; }
        public string? EnterpriseName { get; init; }
        public string? CommercialRegistrationNumber { get; init; }
        public DateTime? CrExpiryDate { get; init; }
    }

    private sealed class AdminShipperQueryRow
    {
        public Guid ShipperId { get; init; }
        public Guid PortalAccountId { get; init; }
        public Guid UserId { get; init; }
        public Guid PersonalIdentityId { get; init; }
        public Guid? CommercialEntityId { get; init; }
        public string ShipperType { get; init; } = string.Empty;
        public string OperationalStatus { get; init; } = string.Empty;
        public string? StatusReason { get; init; }
        public string FirstName { get; init; } = string.Empty;
        public string SecondName { get; init; } = string.Empty;
        public string ThirdName { get; init; } = string.Empty;
        public string LastName { get; init; } = string.Empty;
        public string FullName { get; init; } = string.Empty;
        public string IdDocumentType { get; init; } = string.Empty;
        public string NationalityCode { get; init; } = string.Empty;
        public string IdNumber { get; init; } = string.Empty;
        public string IdIssuingAuthority { get; init; } = string.Empty;
        public DateTime IdIssueDate { get; init; }
        public DateTime IdExpiryDate { get; init; }
        public string PlaceOfBirth { get; init; } = string.Empty;
        public DateTime DateOfBirth { get; init; }
        public string? CustomerCode { get; init; }
        public string? CountryCode { get; init; }
        public string? PhoneNumber { get; init; }
        public string? Email { get; init; }
        public string? EnterpriseName { get; init; }
        public string? CommercialRegistrationNumber { get; init; }
        public DateTime? CrExpiryDate { get; init; }
        public Guid SourceRequestId { get; init; }
        public Guid IdentitySourceRequestId { get; init; }
        public Guid ApprovedByStaffId { get; init; }
        public DateTime ApprovedAt { get; init; }
        public string RowVersion { get; init; } = string.Empty;
        public DateTime? NextDocumentExpiry { get; init; }
    }

    private sealed class AdminDriverQueryRow
    {
        public Guid DriverId { get; init; }
        public Guid PortalAccountId { get; init; }
        public Guid UserId { get; init; }
        public Guid PersonalIdentityId { get; init; }
        public string DriverType { get; init; } = string.Empty;
        public string OperationalStatus { get; init; } = string.Empty;
        public string? StatusReason { get; init; }
        public string LicenseNumber { get; init; } = string.Empty;
        public string LicenseCategory { get; init; } = string.Empty;
        public DateTime LicenseExpiryDate { get; init; }
        public string FirstName { get; init; } = string.Empty;
        public string SecondName { get; init; } = string.Empty;
        public string ThirdName { get; init; } = string.Empty;
        public string LastName { get; init; } = string.Empty;
        public string FullName { get; init; } = string.Empty;
        public string IdDocumentType { get; init; } = string.Empty;
        public string NationalityCode { get; init; } = string.Empty;
        public string IdNumber { get; init; } = string.Empty;
        public string IdIssuingAuthority { get; init; } = string.Empty;
        public DateTime IdIssueDate { get; init; }
        public DateTime IdExpiryDate { get; init; }
        public string PlaceOfBirth { get; init; } = string.Empty;
        public DateTime DateOfBirth { get; init; }
        public string? CustomerCode { get; init; }
        public string? CountryCode { get; init; }
        public string? PhoneNumber { get; init; }
        public string? Email { get; init; }
        public Guid SourceRequestId { get; init; }
        public Guid IdentitySourceRequestId { get; init; }
        public Guid ApprovedByStaffId { get; init; }
        public DateTime ApprovedAt { get; init; }
        public string RowVersion { get; init; } = string.Empty;
        public DateTime? NextDocumentExpiry { get; init; }
    }

    private sealed class AdminPartnerQueryRow
    {
        public Guid PartnerId { get; init; }
        public Guid PortalAccountId { get; init; }
        public Guid UserId { get; init; }
        public Guid PersonalIdentityId { get; init; }
        public Guid CommercialEntityId { get; init; }
        public string CompanyCode { get; init; } = string.Empty;
        public string TransportLicenseNumber { get; init; } = string.Empty;
        public DateTime TransportLicenseExpiryDate { get; init; }
        public string OperationalStatus { get; init; } = string.Empty;
        public string? StatusReason { get; init; }
        public string EnterpriseName { get; init; } = string.Empty;
        public string CommercialRegistrationNumber { get; init; } = string.Empty;
        public DateTime CrExpiryDate { get; init; }
        public string RepFirstName { get; init; } = string.Empty;
        public string RepSecondName { get; init; } = string.Empty;
        public string RepThirdName { get; init; } = string.Empty;
        public string RepLastName { get; init; } = string.Empty;
        public string RepFullName { get; init; } = string.Empty;
        public string RepIdDocumentType { get; init; } = string.Empty;
        public string RepNationalityCode { get; init; } = string.Empty;
        public string RepIdNumber { get; init; } = string.Empty;
        public string RepIdIssuingAuthority { get; init; } = string.Empty;
        public DateTime RepIdIssueDate { get; init; }
        public DateTime RepIdExpiryDate { get; init; }
        public string RepPlaceOfBirth { get; init; } = string.Empty;
        public DateTime RepDateOfBirth { get; init; }
        public string? CustomerCode { get; init; }
        public string? CountryCode { get; init; }
        public string? PhoneNumber { get; init; }
        public string? Email { get; init; }
        public Guid SourceRequestId { get; init; }
        public Guid IdentitySourceRequestId { get; init; }
        public Guid ApprovedByStaffId { get; init; }
        public DateTime ApprovedAt { get; init; }
        public string RowVersion { get; init; } = string.Empty;
        public DateTime? NextDocumentExpiry { get; init; }
    }

    private sealed class ApprovedAttachmentRow
    {
        public Guid Id { get; init; }
        public string EntityType { get; init; } = string.Empty;
        public Guid OwnerId { get; init; }
        public string DocumentType { get; init; } = string.Empty;
        public string MimeType { get; init; } = string.Empty;
        public long FileSizeBytes { get; init; }
        public DateTime ApprovedAt { get; init; }
        public DateTime? ExpiryDate { get; init; }
    }

    private sealed class OpenVerificationRequestRow
    {
        public Guid PortalAccountId { get; init; }
        public Guid RequestId { get; init; }
        public bool IsUpgrade { get; init; }
        public bool IsSectionUpdate { get; init; }
    }

    private sealed class AdminSummaryQueryRow
    {
        public int TotalUsers { get; init; }
        public int AllProfilesCount { get; init; }
        public int ShippersCount { get; init; }
        public int DriversCount { get; init; }
        public int PartnersCount { get; init; }
        public int AllValid { get; init; }
        public int AllExpiringSoon { get; init; }
        public int AllExpired { get; init; }
        public int ShippersValid { get; init; }
        public int ShippersExpiringSoon { get; init; }
        public int ShippersExpired { get; init; }
        public int DriversValid { get; init; }
        public int DriversExpiringSoon { get; init; }
        public int DriversExpired { get; init; }
        public int PartnersValid { get; init; }
        public int PartnersExpiringSoon { get; init; }
        public int PartnersExpired { get; init; }
    }

    private sealed class AdminUnifiedProfileQueryRow
    {
        public Guid ProfileId { get; init; }
        public string Category { get; init; } = string.Empty;
        public string SubType { get; init; } = string.Empty;
        public Guid UserId { get; init; }
        public Guid PortalAccountId { get; init; }
        public string FullName { get; init; } = string.Empty;
        public string? CompanyName { get; init; }
        public string? Phone { get; init; }
        public string? CustomerCode { get; init; }
        public string? CountryCode { get; init; }
        public string OperationalStatus { get; init; } = string.Empty;
        public string IdentityStatus { get; init; } = string.Empty;
        public DateTime CreatedAtUtc { get; init; }
        public DateTime ApprovedAt { get; init; }
        public DateTime? EarliestExpiryDate { get; init; }
    }
}
