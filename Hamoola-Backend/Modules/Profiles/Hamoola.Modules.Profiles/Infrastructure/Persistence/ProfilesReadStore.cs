using Dapper;
using Hamoola.Modules.Profiles.Application.Abstractions;
using Hamoola.Modules.Profiles.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Features.Shippers;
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

    public Task<bool> IsIdNumberTakenAsync(
        string nationalityCode,
        string idNumber,
        Guid excludingUserId,
        CancellationToken cancellationToken)
    {
        var nat = nationalityCode.Trim().ToUpperInvariant();
        var num = idNumber.Trim();
        return dbContext.Set<PersonalIdentity>()
            .AsNoTracking()
            .AnyAsync(
                x => x.NationalityCode == nat && x.IdNumber == num && x.UserId != excludingUserId,
                cancellationToken);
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
                new DateTimeOffset(DateTime.SpecifyKind(row.ApprovedAt, DateTimeKind.Utc)),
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

    public async Task<IReadOnlyList<AdminShipperListItemDto>> ListShippersAsync(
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
                c.enterprise_name AS EnterpriseName,
                c.commercial_registration_number AS CommercialRegistrationNumber,
                c.cr_expiry_date AS CrExpiryDate,
                s.source_request_id AS SourceRequestId,
                pi.source_request_id AS IdentitySourceRequestId,
                s.approved_by_staff_id AS ApprovedByStaffId,
                s.approved_at AS ApprovedAt
            FROM profiles.shippers s
            JOIN profiles.identities pi ON pi.id = s.personal_identity_id
            LEFT JOIN profiles.companies c ON c.id = s.commercial_entity_id
            ORDER BY s.approved_at DESC;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var rows = (await conn.QueryAsync<AdminShipperQueryRow>(
            new CommandDefinition(sql, cancellationToken: cancellationToken))).AsList();

        if (rows.Count == 0)
        {
            return [];
        }

        var identityIds = rows.Select(r => r.PersonalIdentityId).Distinct().ToArray();
        var companyIds = rows
            .Where(r => r.CommercialEntityId.HasValue)
            .Select(r => r.CommercialEntityId!.Value)
            .Distinct()
            .ToArray();

        const string docsSql = """
            SELECT
                id AS Id,
                entity_type AS EntityType,
                owner_id AS OwnerId,
                document_type AS DocumentType,
                mime_type AS MimeType,
                file_size_bytes AS FileSizeBytes,
                approved_at AS ApprovedAt
            FROM documents.approved_attachments
            WHERE (entity_type = 'PERSONAL_ID' AND owner_id = ANY(@IdentityIds))
               OR (entity_type = 'COMPANY' AND owner_id = ANY(@CompanyIds))
            ORDER BY document_type;
            """;

        var docRows = (await conn.QueryAsync<ApprovedAttachmentRow>(
            new CommandDefinition(
                docsSql,
                new { IdentityIds = identityIds, CompanyIds = companyIds },
                cancellationToken: cancellationToken))).AsList();

        var identityDocsMap = docRows
            .Where(d => string.Equals(d.EntityType, "PERSONAL_ID", StringComparison.Ordinal))
            .GroupBy(d => d.OwnerId)
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<ApprovedDocumentDto>)g
                    .Select(d => new ApprovedDocumentDto(
                        d.Id,
                        d.DocumentType,
                        d.MimeType,
                        checked((int)d.FileSizeBytes),
                        new DateTimeOffset(DateTime.SpecifyKind(d.ApprovedAt, DateTimeKind.Utc))))
                    .ToList());

        var companyDocsMap = docRows
            .Where(d => string.Equals(d.EntityType, "COMPANY", StringComparison.Ordinal))
            .GroupBy(d => d.OwnerId)
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<ApprovedDocumentDto>)g
                    .Select(d => new ApprovedDocumentDto(
                        d.Id,
                        d.DocumentType,
                        d.MimeType,
                        checked((int)d.FileSizeBytes),
                        new DateTimeOffset(DateTime.SpecifyKind(d.ApprovedAt, DateTimeKind.Utc))))
                    .ToList());

        return rows
            .Select(r => new AdminShipperListItemDto(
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
                null,
                null,
                null,
                r.EnterpriseName,
                r.CommercialRegistrationNumber,
                r.CrExpiryDate.HasValue ? DateOnly.FromDateTime(r.CrExpiryDate.Value) : null,
                r.SourceRequestId,
                r.IdentitySourceRequestId,
                r.ApprovedByStaffId,
                null,
                new DateTimeOffset(DateTime.SpecifyKind(r.ApprovedAt, DateTimeKind.Utc)),
                identityDocsMap.TryGetValue(r.PersonalIdentityId, out var idDocs) ? idDocs : [],
                r.CommercialEntityId.HasValue && companyDocsMap.TryGetValue(r.CommercialEntityId.Value, out var cmpDocs) ? cmpDocs : []))
            .ToList();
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
        public string? EnterpriseName { get; init; }
        public string? CommercialRegistrationNumber { get; init; }
        public DateTime? CrExpiryDate { get; init; }
        public Guid SourceRequestId { get; init; }
        public Guid IdentitySourceRequestId { get; init; }
        public Guid ApprovedByStaffId { get; init; }
        public DateTime ApprovedAt { get; init; }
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
    }
}
