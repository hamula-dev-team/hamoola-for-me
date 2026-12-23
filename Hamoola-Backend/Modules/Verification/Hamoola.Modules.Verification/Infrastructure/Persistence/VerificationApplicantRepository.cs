using Dapper;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Domain.Entities;
using Hamoola.Modules.Verification.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence;

internal sealed class VerificationApplicantRepository(
    VerificationDbContext dbContext,
    NpgsqlDataSource dataSource,
    TimeProvider timeProvider) : IVerificationApplicantRepository
{
    public async Task<MyPersonalIdVerificationDto> GetMyPersonalIdVerificationAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var request = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.UserId == userId && x.RequestType == VerificationRequestType.PersonalId,
                cancellationToken);

        if (request is null)
        {
            return new MyPersonalIdVerificationDto(
                null,
                "NOT_SUBMITTED",
                0,
                null,
                null,
                null,
                false,
                true,
                null,
                []);
        }

        var draft = await dbContext.Set<IdentityDraft>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.RequestId == request.Id, cancellationToken);

        var draftDto = draft is null
            ? null
            : new PersonalIdDraftDto(
                draft.FirstName,
                draft.SecondName,
                draft.ThirdName,
                draft.LastName,
                draft.IdDocumentType,
                draft.NationalityCode?.Trim(),
                draft.IdNumber,
                draft.IdIssuingAuthority,
                draft.IdIssueDate,
                draft.IdExpiryDate,
                draft.PlaceOfBirth,
                draft.DateOfBirth);

        var nowUtc = timeProvider.GetUtcNow();
        var isLockedForReview = request.Status == VerificationRequestStatus.Submitted
            && request.AssignedStaffId.HasValue
            && request.AssignmentExpiresAt.HasValue
            && request.AssignmentExpiresAt.Value > nowUtc;

        // Privacy boundary: applicant GET /personal-id/me must never expose or return uploaded document details.
        return new MyPersonalIdVerificationDto(
            request.Id,
            VerificationEnumCodec.ToDatabaseValue(request.Status),
            request.AttemptNumber,
            request.SubmittedAt,
            request.ReviewedAt,
            request.RejectionReason,
            isLockedForReview,
            !isLockedForReview,
            draftDto,
            []);
    }

    public async Task<PersonalIdEditEligibility?> GetPersonalIdEditEligibilityAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var row = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => x.UserId == userId && x.RequestType == VerificationRequestType.PersonalId)
            .Select(x => new
            {
                x.Status,
                x.AssignedStaffId,
                x.AssignmentExpiresAt
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (row is null)
        {
            return null;
        }

        var nowUtc = timeProvider.GetUtcNow();
        var isLocked = row.Status == VerificationRequestStatus.Submitted
            && row.AssignedStaffId.HasValue
            && row.AssignmentExpiresAt.HasValue
            && row.AssignmentExpiresAt.Value > nowUtc;

        return new PersonalIdEditEligibility(
            VerificationEnumCodec.ToDatabaseValue(row.Status),
            isLocked);
    }

    public async Task<Guid> FindEditablePersonalIdDraftIdAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var existingId = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => x.UserId == userId && x.RequestType == VerificationRequestType.PersonalId)
            .Select(x => (Guid?)x.Id)
            .FirstOrDefaultAsync(cancellationToken);

        return existingId ?? Guid.CreateVersion7();
    }

    public async Task<SubmitPersonalIdPersistenceOutcome> SaveAndSubmitPersonalIdAsync(
        Guid requestId,
        Guid userId,
        Guid portalAccountId,
        PersonalIdUpsertFields fields,
        IReadOnlyList<PreparedVerificationDocument> uploadedDocuments,
        DateTimeOffset submittedAtUtc,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);
        var replacedOldStorageKeys = new List<string>();

        try
        {
            const string lockRequestSql = """
                SELECT id AS Id,
                       status AS Status,
                       (status = 'SUBMITTED' AND assigned_staff_id IS NOT NULL AND assignment_expires_at > NOW()) AS IsActivelyLocked
                FROM verification.requests
                WHERE user_id = @UserId
                  AND request_type = 'PERSONAL_ID'
                FOR UPDATE;
                """;

            var existingRow = await conn.QueryFirstOrDefaultAsync<LockedPersonalIdRow>(
                new CommandDefinition(lockRequestSql, new { UserId = userId }, tx, cancellationToken: cancellationToken));

            var effectiveRequestId = requestId;
            if (existingRow is not null && existingRow.Id != Guid.Empty)
            {
                effectiveRequestId = existingRow.Id;
                if (existingRow.IsActivelyLocked)
                {
                    await tx.RollbackAsync(cancellationToken);
                    return new SubmitPersonalIdPersistenceOutcome(
                        false,
                        VerificationErrors.PersonalIdSubmitLockedForReview,
                        effectiveRequestId,
                        []);
                }

                if (!string.Equals(existingRow.Status, "DRAFT", StringComparison.OrdinalIgnoreCase))
                {
                    await conn.ExecuteAsync(new CommandDefinition(
                        "SELECT * FROM verification.begin_request_update(@RequestId, @UserId);",
                        new { RequestId = effectiveRequestId, UserId = userId },
                        tx,
                        cancellationToken: cancellationToken));
                }
            }
            else
            {
                const string insertRequestSql = """
                    INSERT INTO verification.requests (
                        id, user_id, portal_account_id, request_type, attempt_number, status, created_at, updated_at
                    ) VALUES (
                        @RequestId, @UserId, @PortalAccountId, 'PERSONAL_ID', 1, 'DRAFT', @NowUtc, @NowUtc
                    );
                    """;

                await conn.ExecuteAsync(new CommandDefinition(
                    insertRequestSql,
                    new { RequestId = effectiveRequestId, UserId = userId, PortalAccountId = portalAccountId, NowUtc = submittedAtUtc },
                    tx,
                    cancellationToken: cancellationToken));
            }

            const string upsertDraftSql = """
                INSERT INTO verification.id_drafts (
                    request_id, first_name, second_name, third_name, last_name,
                    id_document_type, nationality_code, id_number, id_issuing_authority,
                    id_issue_date, id_expiry_date, place_of_birth, date_of_birth,
                    created_at, updated_at
                ) VALUES (
                    @RequestId, @FirstName, @SecondName, @ThirdName, @LastName,
                    'NATIONAL_ID', @NationalityCode, @IdNumber, @IdIssuingAuthority,
                    @IdIssueDate, @IdExpiryDate, @PlaceOfBirth, @DateOfBirth,
                    @NowUtc, @NowUtc
                )
                ON CONFLICT (request_id) DO UPDATE SET
                    first_name = EXCLUDED.first_name,
                    second_name = EXCLUDED.second_name,
                    third_name = EXCLUDED.third_name,
                    last_name = EXCLUDED.last_name,
                    id_document_type = 'NATIONAL_ID',
                    nationality_code = EXCLUDED.nationality_code,
                    id_number = EXCLUDED.id_number,
                    id_issuing_authority = EXCLUDED.id_issuing_authority,
                    id_issue_date = EXCLUDED.id_issue_date,
                    id_expiry_date = EXCLUDED.id_expiry_date,
                    place_of_birth = EXCLUDED.place_of_birth,
                    date_of_birth = EXCLUDED.date_of_birth,
                    updated_at = EXCLUDED.updated_at;
                """;

            await conn.ExecuteAsync(new CommandDefinition(
                upsertDraftSql,
                new
                {
                    RequestId = effectiveRequestId,
                    fields.FirstName,
                    fields.SecondName,
                    fields.ThirdName,
                    fields.LastName,
                    fields.NationalityCode,
                    fields.IdNumber,
                    fields.IdIssuingAuthority,
                    IdIssueDate = fields.IdIssueDate.ToDateTime(TimeOnly.MinValue),
                    IdExpiryDate = fields.IdExpiryDate.ToDateTime(TimeOnly.MinValue),
                    fields.PlaceOfBirth,
                    DateOfBirth = fields.DateOfBirth.ToDateTime(TimeOnly.MinValue),
                    NowUtc = submittedAtUtc
                },
                tx,
                cancellationToken: cancellationToken));

            const string oldDraftKeysSql = """
                SELECT a.file_storage_key
                FROM documents.attachments a
                WHERE a.request_id = @RequestId
                  AND NOT EXISTS (
                      SELECT 1
                      FROM documents.approved_attachments aa
                      WHERE aa.file_storage_key = a.file_storage_key
                  );
                """;

            var unarchivedOldKeys = await conn.QueryAsync<string>(new CommandDefinition(
                oldDraftKeysSql,
                new { RequestId = effectiveRequestId },
                tx,
                cancellationToken: cancellationToken));

            foreach (var oldKey in unarchivedOldKeys)
            {
                if (!string.IsNullOrWhiteSpace(oldKey) &&
                    uploadedDocuments.All(d => !string.Equals(d.StorageKey, oldKey, StringComparison.Ordinal)))
                {
                    replacedOldStorageKeys.Add(oldKey);
                }
            }

            await conn.ExecuteAsync(new CommandDefinition(
                "DELETE FROM documents.attachments WHERE request_id = @RequestId;",
                new { RequestId = effectiveRequestId },
                tx,
                cancellationToken: cancellationToken));

            foreach (var doc in uploadedDocuments)
            {
                const string insertDocSql = """
                    INSERT INTO documents.attachments (
                        id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, created_at, updated_at
                    ) VALUES (
                        @DocId, @RequestId, @DocumentType, @StorageKey, @MimeType, @FileSizeBytes, @NowUtc, @NowUtc
                    );
                    """;

                await conn.ExecuteAsync(new CommandDefinition(
                    insertDocSql,
                    new
                    {
                        DocId = Guid.CreateVersion7(),
                        RequestId = effectiveRequestId,
                        doc.DocumentType,
                        doc.StorageKey,
                        doc.MimeType,
                        doc.FileSizeBytes,
                        NowUtc = submittedAtUtc
                    },
                    tx,
                    cancellationToken: cancellationToken));
            }

            const string submitSql = """
                UPDATE verification.requests
                SET status = 'SUBMITTED',
                    submitted_at = @SubmittedAtUtc,
                    updated_at = @SubmittedAtUtc
                WHERE id = @RequestId;
                """;

            await conn.ExecuteAsync(new CommandDefinition(
                submitSql,
                new { RequestId = effectiveRequestId, SubmittedAtUtc = submittedAtUtc },
                tx,
                cancellationToken: cancellationToken));

            await tx.CommitAsync(cancellationToken);

            return new SubmitPersonalIdPersistenceOutcome(
                true,
                null,
                effectiveRequestId,
                replacedOldStorageKeys);
        }
        catch (PostgresException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            return new SubmitPersonalIdPersistenceOutcome(
                false,
                VerificationPostgresExceptionMapper.MapSubmit(ex),
                requestId,
                []);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<StoredDocumentAccessDto?> GetStoredDocumentForAccessAsync(
        Guid requestId,
        string documentType,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                r.id AS RequestId,
                r.user_id AS OwnerUserId,
                d.document_type AS DocumentType,
                d.file_storage_key AS FileStorageKey,
                d.mime_type AS MimeType
            FROM documents.attachments d
            JOIN verification.requests r ON r.id = d.request_id
            WHERE d.request_id = @RequestId
              AND d.document_type = @DocumentType
              AND r.status = 'SUBMITTED'
            LIMIT 1;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.QueryFirstOrDefaultAsync<StoredDocumentAccessDto>(
            new CommandDefinition(sql, new { RequestId = requestId, DocumentType = documentType }, cancellationToken: cancellationToken));
    }

    private sealed class LockedPersonalIdRow
    {
        public Guid Id { get; init; }
        public string Status { get; init; } = string.Empty;
        public bool IsActivelyLocked { get; init; }
    }
}
