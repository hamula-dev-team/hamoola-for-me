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
            .Where(x => x.UserId == userId && x.RequestType == VerificationRequestType.PersonalId)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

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
            .OrderByDescending(x => x.CreatedAt)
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
            .Where(x => x.UserId == userId
                && x.RequestType == VerificationRequestType.PersonalId
                && (x.Status == VerificationRequestStatus.Draft
                    || x.Status == VerificationRequestStatus.Submitted
                    || x.Status == VerificationRequestStatus.Rejected))
            .OrderByDescending(x => x.CreatedAt)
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
                  AND status IN ('DRAFT', 'SUBMITTED', 'REJECTED')
                ORDER BY created_at DESC
                LIMIT 1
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

    public async Task<MyCompanyVerificationDto> GetMyCompanyVerificationAsync(
        Guid userId,
        Guid portalAccountId,
        bool isPersonalIdVerified,
        CancellationToken cancellationToken)
    {
        var request = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => x.PortalAccountId == portalAccountId && x.RequestType == VerificationRequestType.Company)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (request is null)
        {
            return new MyCompanyVerificationDto(
                null, "NOT_SUBMITTED", 0, null, null, null, false, isPersonalIdVerified, isPersonalIdVerified, null, []);
        }

        var draft = await dbContext.Set<CompanyDraft>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.RequestId == request.Id, cancellationToken);

        var draftDto = draft is null ? null : MapCompanyDraft(draft);
        var isLocked = IsRequestLocked(request, timeProvider.GetUtcNow());

        return new MyCompanyVerificationDto(
            request.Id,
            VerificationEnumCodec.ToDatabaseValue(request.Status),
            request.AttemptNumber,
            request.SubmittedAt,
            request.ReviewedAt,
            request.RejectionReason,
            isLocked,
            isPersonalIdVerified && !isLocked,
            isPersonalIdVerified,
            draftDto,
            []);
    }

    public async Task<SubmitBundlePersistenceOutcome> SaveAndSubmitCompanyAsync(
        Guid userId,
        Guid portalAccountId,
        CompanyUpsertFields fields,
        IReadOnlyList<PreparedVerificationDocument> uploadedDocuments,
        DateTimeOffset submittedAtUtc,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);
        var replacedOldStorageKeys = new List<string>();

        try
        {
            var reqResult = await LockOrPrepareRequestAsync(
                conn, tx, userId, portalAccountId, "COMPANY", null, submittedAtUtc, cancellationToken);
            if (!reqResult.Succeeded)
            {
                await tx.RollbackAsync(cancellationToken);
                return new SubmitBundlePersistenceOutcome(false, reqResult.ErrorCode, Guid.Empty, null, null, []);
            }

            await UpsertCompanyDraftAsync(conn, tx, reqResult.RequestId, fields, submittedAtUtc, cancellationToken);
            await ReplaceAttachmentsAndSubmitAsync(
                conn, tx, reqResult.RequestId, uploadedDocuments, submittedAtUtc, replacedOldStorageKeys, cancellationToken);

            await tx.CommitAsync(cancellationToken);
            return new SubmitBundlePersistenceOutcome(
                true, null, reqResult.RequestId, null, null, replacedOldStorageKeys);
        }
        catch (PostgresException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            return new SubmitBundlePersistenceOutcome(
                false, VerificationPostgresExceptionMapper.MapSubmit(ex), Guid.Empty, null, null, []);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<MyDriverVerificationDto> GetMyDriverVerificationAsync(
        Guid userId,
        Guid portalAccountId,
        bool isAlreadyVerified,
        CancellationToken cancellationToken)
    {
        var driverRequest = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => x.PortalAccountId == portalAccountId && x.RequestType == VerificationRequestType.Driver)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        var idRequest = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => x.UserId == userId && x.RequestType == VerificationRequestType.PersonalId)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (driverRequest is null)
        {
            return new MyDriverVerificationDto(
                null, idRequest?.Id, null, "NOT_SUBMITTED", 0, null, null, null, false, true, isAlreadyVerified, null, null, []);
        }

        var driverDraft = await dbContext.Set<DriverDraft>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.RequestId == driverRequest.Id, cancellationToken);
        var idDraft = idRequest is null
            ? null
            : await dbContext.Set<IdentityDraft>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.RequestId == idRequest.Id, cancellationToken);

        var nowUtc = timeProvider.GetUtcNow();
        var isLocked = IsRequestLocked(driverRequest, nowUtc) || (idRequest is not null && IsRequestLocked(idRequest, nowUtc));

        return new MyDriverVerificationDto(
            driverRequest.Id,
            idRequest?.Id,
            driverRequest.SubmissionGroupId,
            VerificationEnumCodec.ToDatabaseValue(driverRequest.Status),
            driverRequest.AttemptNumber,
            driverRequest.SubmittedAt,
            driverRequest.ReviewedAt,
            driverRequest.RejectionReason,
            isLocked,
            !isLocked,
            isAlreadyVerified,
            idDraft is null ? null : MapIdDraft(idDraft),
            driverDraft is null ? null : MapDriverDraft(driverDraft),
            []);
    }

    public async Task<SubmitBundlePersistenceOutcome> SaveAndSubmitDriverAsync(
        Guid userId,
        Guid portalAccountId,
        bool isAlreadyVerified,
        PersonalIdUpsertFields? idFields,
        DriverUpsertFields driverFields,
        IReadOnlyList<PreparedVerificationDocument> idDocuments,
        IReadOnlyList<PreparedVerificationDocument> driverDocuments,
        DateTimeOffset submittedAtUtc,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);
        var replacedOldStorageKeys = new List<string>();

        try
        {
            Guid? groupId = isAlreadyVerified ? null : Guid.CreateVersion7();
            Guid? idRequestId = null;

            if (!isAlreadyVerified && idFields is not null)
            {
                var idRes = await LockOrPrepareRequestAsync(
                    conn, tx, userId, portalAccountId, "PERSONAL_ID", groupId, submittedAtUtc, cancellationToken);
                if (!idRes.Succeeded)
                {
                    await tx.RollbackAsync(cancellationToken);
                    return new SubmitBundlePersistenceOutcome(false, idRes.ErrorCode, Guid.Empty, null, null, []);
                }

                groupId = idRes.SubmissionGroupId ?? groupId;
                idRequestId = idRes.RequestId;
                await UpsertIdDraftAsync(conn, tx, idRes.RequestId, idFields, submittedAtUtc, cancellationToken);
                await ReplaceAttachmentsAndSubmitAsync(
                    conn, tx, idRes.RequestId, idDocuments, submittedAtUtc, replacedOldStorageKeys, cancellationToken);
            }

            var drvRes = await LockOrPrepareRequestAsync(
                conn, tx, userId, portalAccountId, "DRIVER", groupId, submittedAtUtc, cancellationToken);
            if (!drvRes.Succeeded)
            {
                await tx.RollbackAsync(cancellationToken);
                return new SubmitBundlePersistenceOutcome(false, drvRes.ErrorCode, Guid.Empty, idRequestId, groupId, []);
            }

            await UpsertDriverDraftAsync(conn, tx, drvRes.RequestId, driverFields, submittedAtUtc, cancellationToken);
            await ReplaceAttachmentsAndSubmitAsync(
                conn, tx, drvRes.RequestId, driverDocuments, submittedAtUtc, replacedOldStorageKeys, cancellationToken);

            await tx.CommitAsync(cancellationToken);
            return new SubmitBundlePersistenceOutcome(
                true, null, drvRes.RequestId, idRequestId, groupId, replacedOldStorageKeys);
        }
        catch (PostgresException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            return new SubmitBundlePersistenceOutcome(
                false, VerificationPostgresExceptionMapper.MapSubmit(ex), Guid.Empty, null, null, []);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<MyPartnerVerificationDto> GetMyPartnerVerificationAsync(
        Guid userId,
        Guid portalAccountId,
        bool isAlreadyVerified,
        CancellationToken cancellationToken)
    {
        var companyRequest = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => x.PortalAccountId == portalAccountId && x.RequestType == VerificationRequestType.Company)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        var idRequest = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => x.UserId == userId && x.RequestType == VerificationRequestType.PersonalId)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (companyRequest is null)
        {
            return new MyPartnerVerificationDto(
                null, idRequest?.Id, null, "NOT_SUBMITTED", 0, null, null, null, false, true, isAlreadyVerified, null, null, []);
        }

        var companyDraft = await dbContext.Set<CompanyDraft>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.RequestId == companyRequest.Id, cancellationToken);
        var idDraft = idRequest is null
            ? null
            : await dbContext.Set<IdentityDraft>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.RequestId == idRequest.Id, cancellationToken);

        var nowUtc = timeProvider.GetUtcNow();
        var isLocked = IsRequestLocked(companyRequest, nowUtc) || (idRequest is not null && IsRequestLocked(idRequest, nowUtc));

        return new MyPartnerVerificationDto(
            companyRequest.Id,
            idRequest?.Id,
            companyRequest.SubmissionGroupId,
            VerificationEnumCodec.ToDatabaseValue(companyRequest.Status),
            companyRequest.AttemptNumber,
            companyRequest.SubmittedAt,
            companyRequest.ReviewedAt,
            companyRequest.RejectionReason,
            isLocked,
            !isLocked,
            isAlreadyVerified,
            idDraft is null ? null : MapIdDraft(idDraft),
            companyDraft is null ? null : MapCompanyDraft(companyDraft),
            []);
    }

    public async Task<SubmitBundlePersistenceOutcome> SaveAndSubmitPartnerAsync(
        Guid userId,
        Guid portalAccountId,
        bool isAlreadyVerified,
        PersonalIdUpsertFields? idFields,
        CompanyUpsertFields companyFields,
        IReadOnlyList<PreparedVerificationDocument> idDocuments,
        IReadOnlyList<PreparedVerificationDocument> companyDocuments,
        DateTimeOffset submittedAtUtc,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);
        var replacedOldStorageKeys = new List<string>();

        try
        {
            Guid? groupId = isAlreadyVerified ? null : Guid.CreateVersion7();
            Guid? idRequestId = null;

            if (!isAlreadyVerified && idFields is not null)
            {
                var idRes = await LockOrPrepareRequestAsync(
                    conn, tx, userId, portalAccountId, "PERSONAL_ID", groupId, submittedAtUtc, cancellationToken);
                if (!idRes.Succeeded)
                {
                    await tx.RollbackAsync(cancellationToken);
                    return new SubmitBundlePersistenceOutcome(false, idRes.ErrorCode, Guid.Empty, null, null, []);
                }

                groupId = idRes.SubmissionGroupId ?? groupId;
                idRequestId = idRes.RequestId;
                await UpsertIdDraftAsync(conn, tx, idRes.RequestId, idFields, submittedAtUtc, cancellationToken);
                await ReplaceAttachmentsAndSubmitAsync(
                    conn, tx, idRes.RequestId, idDocuments, submittedAtUtc, replacedOldStorageKeys, cancellationToken);
            }

            var cmpRes = await LockOrPrepareRequestAsync(
                conn, tx, userId, portalAccountId, "COMPANY", groupId, submittedAtUtc, cancellationToken);
            if (!cmpRes.Succeeded)
            {
                await tx.RollbackAsync(cancellationToken);
                return new SubmitBundlePersistenceOutcome(false, cmpRes.ErrorCode, Guid.Empty, idRequestId, groupId, []);
            }

            await UpsertCompanyDraftAsync(conn, tx, cmpRes.RequestId, companyFields, submittedAtUtc, cancellationToken);
            await ReplaceAttachmentsAndSubmitAsync(
                conn, tx, cmpRes.RequestId, companyDocuments, submittedAtUtc, replacedOldStorageKeys, cancellationToken);

            await tx.CommitAsync(cancellationToken);
            return new SubmitBundlePersistenceOutcome(
                true, null, cmpRes.RequestId, idRequestId, groupId, replacedOldStorageKeys);
        }
        catch (PostgresException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            return new SubmitBundlePersistenceOutcome(
                false, VerificationPostgresExceptionMapper.MapSubmit(ex), Guid.Empty, null, null, []);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private static bool IsRequestLocked(VerificationRequest req, DateTimeOffset nowUtc)
        => req.Status == VerificationRequestStatus.Submitted
           && req.AssignedStaffId.HasValue
           && req.AssignmentExpiresAt.HasValue
           && req.AssignmentExpiresAt.Value > nowUtc;

    private static PersonalIdDraftDto MapIdDraft(IdentityDraft draft) => new(
        draft.FirstName, draft.SecondName, draft.ThirdName, draft.LastName,
        draft.IdDocumentType, draft.NationalityCode?.Trim(), draft.IdNumber, draft.IdIssuingAuthority,
        draft.IdIssueDate, draft.IdExpiryDate, draft.PlaceOfBirth, draft.DateOfBirth);

    private static CompanyDraftDto MapCompanyDraft(CompanyDraft draft) => new(
        VerificationEnumCodec.ToDatabaseValue(draft.CompanyRole),
        draft.EnterpriseName,
        draft.CommercialRegistrationNumber,
        draft.CrExpiryDate,
        draft.TransportLicenseNumber,
        draft.TransportLicenseExpiryDate);

    private static DriverDraftDto MapDriverDraft(DriverDraft draft) => new(
        VerificationEnumCodec.ToDatabaseValue(draft.DriverType),
        draft.LicenseNumber,
        draft.LicenseCategory.HasValue ? VerificationEnumCodec.ToDatabaseValue(draft.LicenseCategory.Value) : null,
        draft.LicenseExpiryDate);

    private static async Task<(bool Succeeded, string? ErrorCode, Guid RequestId, Guid? SubmissionGroupId)> LockOrPrepareRequestAsync(
        NpgsqlConnection conn,
        NpgsqlTransaction tx,
        Guid userId,
        Guid portalAccountId,
        string requestType,
        Guid? submissionGroupId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var filterCol = string.Equals(requestType, "PERSONAL_ID", StringComparison.Ordinal)
            ? "user_id = @UserId"
            : "portal_account_id = @PortalAccountId";

        var lockSql = $"""
            SELECT id AS Id,
                   status AS Status,
                   submission_group_id AS SubmissionGroupId,
                   (status = 'SUBMITTED' AND assigned_staff_id IS NOT NULL AND assignment_expires_at > NOW()) AS IsActivelyLocked
            FROM verification.requests
            WHERE {filterCol}
              AND request_type = @RequestType
              AND status IN ('DRAFT', 'SUBMITTED', 'REJECTED')
            ORDER BY created_at DESC
            LIMIT 1
            FOR UPDATE;
            """;

        var existing = await conn.QueryFirstOrDefaultAsync<LockedBundleRow>(
            new CommandDefinition(lockSql, new { UserId = userId, PortalAccountId = portalAccountId, RequestType = requestType }, tx, cancellationToken: cancellationToken));

        if (existing is not null && existing.Id != Guid.Empty)
        {
            if (existing.IsActivelyLocked)
            {
                return (false, VerificationErrors.PersonalIdSubmitLockedForReview, existing.Id, existing.SubmissionGroupId);
            }

            if (!string.Equals(existing.Status, "DRAFT", StringComparison.OrdinalIgnoreCase))
            {
                await conn.ExecuteAsync(new CommandDefinition(
                    "SELECT * FROM verification.begin_request_update(@RequestId, @UserId);",
                    new { RequestId = existing.Id, UserId = userId },
                    tx,
                    cancellationToken: cancellationToken));
            }

            if (submissionGroupId.HasValue && existing.SubmissionGroupId is null)
            {
                await conn.ExecuteAsync(new CommandDefinition(
                    "UPDATE verification.requests SET submission_group_id = @GroupId WHERE id = @Id;",
                    new { GroupId = submissionGroupId.Value, Id = existing.Id },
                    tx,
                    cancellationToken: cancellationToken));
            }

            return (true, null, existing.Id, existing.SubmissionGroupId ?? submissionGroupId);
        }

        var newId = Guid.CreateVersion7();
        const string insertSql = """
            INSERT INTO verification.requests (
                id, user_id, portal_account_id, request_type, submission_group_id, attempt_number, status, created_at, updated_at
            ) VALUES (
                @RequestId, @UserId, @PortalAccountId, @RequestType, @SubmissionGroupId, 1, 'DRAFT', @NowUtc, @NowUtc
            );
            """;

        await conn.ExecuteAsync(new CommandDefinition(
            insertSql,
            new { RequestId = newId, UserId = userId, PortalAccountId = portalAccountId, RequestType = requestType, SubmissionGroupId = submissionGroupId, NowUtc = nowUtc },
            tx,
            cancellationToken: cancellationToken));

        return (true, null, newId, submissionGroupId);
    }

    private static Task UpsertIdDraftAsync(
        NpgsqlConnection conn,
        NpgsqlTransaction tx,
        Guid requestId,
        PersonalIdUpsertFields fields,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        const string sql = """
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

        return conn.ExecuteAsync(new CommandDefinition(
            sql,
            new
            {
                RequestId = requestId,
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
                NowUtc = nowUtc
            },
            tx,
            cancellationToken: cancellationToken));
    }

    private static Task UpsertCompanyDraftAsync(
        NpgsqlConnection conn,
        NpgsqlTransaction tx,
        Guid requestId,
        CompanyUpsertFields fields,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        const string sql = """
            INSERT INTO verification.company_drafts (
                request_id, company_role, enterprise_name, commercial_registration_number,
                cr_expiry_date, transport_license_number, transport_license_expiry_date,
                created_at, updated_at
            ) VALUES (
                @RequestId, @CompanyRole, @EnterpriseName, @CommercialRegistrationNumber,
                @CrExpiryDate, @TransportLicenseNumber, @TransportLicenseExpiryDate,
                @NowUtc, @NowUtc
            )
            ON CONFLICT (request_id) DO UPDATE SET
                company_role = EXCLUDED.company_role,
                enterprise_name = EXCLUDED.enterprise_name,
                commercial_registration_number = EXCLUDED.commercial_registration_number,
                cr_expiry_date = EXCLUDED.cr_expiry_date,
                transport_license_number = EXCLUDED.transport_license_number,
                transport_license_expiry_date = EXCLUDED.transport_license_expiry_date,
                updated_at = EXCLUDED.updated_at;
            """;

        return conn.ExecuteAsync(new CommandDefinition(
            sql,
            new
            {
                RequestId = requestId,
                fields.CompanyRole,
                fields.EnterpriseName,
                fields.CommercialRegistrationNumber,
                CrExpiryDate = fields.CrExpiryDate.ToDateTime(TimeOnly.MinValue),
                fields.TransportLicenseNumber,
                TransportLicenseExpiryDate = fields.TransportLicenseExpiryDate?.ToDateTime(TimeOnly.MinValue),
                NowUtc = nowUtc
            },
            tx,
            cancellationToken: cancellationToken));
    }

    private static Task UpsertDriverDraftAsync(
        NpgsqlConnection conn,
        NpgsqlTransaction tx,
        Guid requestId,
        DriverUpsertFields fields,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        const string sql = """
            INSERT INTO verification.driver_drafts (
                request_id, driver_type, license_number, license_category, license_expiry_date,
                created_at, updated_at
            ) VALUES (
                @RequestId, @DriverType, @LicenseNumber, @LicenseCategory, @LicenseExpiryDate,
                @NowUtc, @NowUtc
            )
            ON CONFLICT (request_id) DO UPDATE SET
                driver_type = EXCLUDED.driver_type,
                license_number = EXCLUDED.license_number,
                license_category = EXCLUDED.license_category,
                license_expiry_date = EXCLUDED.license_expiry_date,
                updated_at = EXCLUDED.updated_at;
            """;

        return conn.ExecuteAsync(new CommandDefinition(
            sql,
            new
            {
                RequestId = requestId,
                fields.DriverType,
                fields.LicenseNumber,
                fields.LicenseCategory,
                LicenseExpiryDate = fields.LicenseExpiryDate.ToDateTime(TimeOnly.MinValue),
                NowUtc = nowUtc
            },
            tx,
            cancellationToken: cancellationToken));
    }

    private static async Task ReplaceAttachmentsAndSubmitAsync(
        NpgsqlConnection conn,
        NpgsqlTransaction tx,
        Guid requestId,
        IReadOnlyList<PreparedVerificationDocument> uploadedDocuments,
        DateTimeOffset submittedAtUtc,
        List<string> replacedOldStorageKeys,
        CancellationToken cancellationToken)
    {
        const string oldDraftKeysSql = """
            SELECT a.file_storage_key
            FROM documents.attachments a
            WHERE a.request_id = @RequestId
              AND NOT EXISTS (
                  SELECT 1 FROM documents.approved_attachments aa WHERE aa.file_storage_key = a.file_storage_key
              );
            """;

        var unarchivedOldKeys = await conn.QueryAsync<string>(
            new CommandDefinition(oldDraftKeysSql, new { RequestId = requestId }, tx, cancellationToken: cancellationToken));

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
            new { RequestId = requestId },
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
                    RequestId = requestId,
                    doc.DocumentType,
                    doc.StorageKey,
                    doc.MimeType,
                    doc.FileSizeBytes,
                    NowUtc = submittedAtUtc
                },
                tx,
                cancellationToken: cancellationToken));
        }

        await conn.ExecuteAsync(new CommandDefinition(
            """
            UPDATE verification.requests
            SET status = 'SUBMITTED',
                submitted_at = @SubmittedAtUtc,
                updated_at = @SubmittedAtUtc
            WHERE id = @RequestId;
            """,
            new { RequestId = requestId, SubmittedAtUtc = submittedAtUtc },
            tx,
            cancellationToken: cancellationToken));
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

    private sealed class LockedBundleRow
    {
        public Guid Id { get; init; }
        public string Status { get; init; } = string.Empty;
        public Guid? SubmissionGroupId { get; init; }
        public bool IsActivelyLocked { get; init; }
    }
}
