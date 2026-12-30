using System.Security.Cryptography;
using Dapper;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.AdminQueue;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Domain.Entities;
using Hamoola.Modules.Verification.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence;

internal sealed class VerificationApplicantRepository(
    VerificationDbContext dbContext,
    NpgsqlDataSource dataSource,
    TimeProvider timeProvider,
    IFileStorageService? fileStorage = null,
    ISystemSettingsReader? settingsReader = null) : IVerificationApplicantRepository
{
    public async Task<MyPersonalIdVerificationDto> GetMyPersonalIdVerificationAsync(
        Guid userId,
        Guid portalAccountId,
        CancellationToken cancellationToken)
    {
        var effectiveDossierId = await EnsureDossierAsync(userId, portalAccountId, ["PERSONAL_ID"], cancellationToken);

        var request = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => (effectiveDossierId.HasValue && x.Id == effectiveDossierId.Value)
                || (portalAccountId != Guid.Empty && x.PortalAccountId == portalAccountId && (x.RequestType == VerificationRequestType.Dossier || x.RequestType == VerificationRequestType.PersonalId))
                || (x.UserId == userId && (x.RequestType == VerificationRequestType.Dossier || x.RequestType == VerificationRequestType.PersonalId)))
            .OrderByDescending(x => x.RequestType == VerificationRequestType.Dossier)
            .ThenByDescending(x => x.CreatedAt)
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
                [],
                []);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var isLockedForReview = IsRequestLocked(request, nowUtc);
        var sections = await LoadSectionsForRequestAsync(request.Id, isLockedForReview, cancellationToken);
        var pidSection = sections.FirstOrDefault(s => s.SectionType == "PERSONAL_ID");

        var effectiveStatus = pidSection?.Status ?? VerificationEnumCodec.ToDatabaseValue(request.Status);
        var effectiveSubmittedAt = pidSection?.SubmittedAt ?? request.SubmittedAt;
        var effectiveReviewedAt = pidSection?.ReviewedAt ?? request.ReviewedAt;
        var effectiveRejection = pidSection?.RejectionReason ?? request.RejectionReason;

        PersonalIdDraftDto? draftDto;
        if (effectiveStatus == "APPROVED")
        {
            draftDto = await LoadVerifiedPersonalIdFromProfilesAsync(userId, cancellationToken)
                ?? await LoadPersonalIdDraftAsync(request.Id, cancellationToken);
        }
        else
        {
            draftDto = await LoadPersonalIdDraftAsync(request.Id, cancellationToken);
        }

        var alertDays = await ReadExpiryAlertDaysAsync(cancellationToken);
        var (expiryStatus, nextExpiry) = ComputeExpiryState([draftDto?.IdExpiryDate], nowUtc, alertDays);
        var isVerifiedValid = effectiveStatus == "APPROVED" && expiryStatus != "EXPIRED";

        var docs = effectiveStatus is "SUBMITTED" or "REJECTED"
            ? await LoadRequestDocumentsAsync(request.Id, ["ID_FRONT", "ID_BACK", "SELFIE_WITH_ID"], "PERSONAL_ID", cancellationToken)
            : [];

        var canEdit = !isLockedForReview
            && effectiveStatus != "SUBMITTED"
            && !isVerifiedValid
            && !string.Equals(pidSection?.RejectType, "FINAL", StringComparison.OrdinalIgnoreCase);

        return new MyPersonalIdVerificationDto(
            request.Id,
            effectiveStatus,
            request.AttemptNumber,
            effectiveSubmittedAt,
            effectiveReviewedAt,
            effectiveRejection,
            isLockedForReview,
            canEdit,
            draftDto,
            docs,
            sections,
            expiryStatus,
            nextExpiry);
    }

    public async Task<PersonalIdEditEligibility?> GetPersonalIdEditEligibilityAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var row = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => x.UserId == userId && (x.RequestType == VerificationRequestType.Dossier || x.RequestType == VerificationRequestType.PersonalId))
            .OrderByDescending(x => x.RequestType == VerificationRequestType.Dossier)
            .ThenByDescending(x => x.CreatedAt)
            .Select(x => new
            {
                x.Id,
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

        var pidSec = await dbContext.Set<VerificationRequestSection>()
            .AsNoTracking()
            .Where(s => s.RequestId == row.Id && s.SectionType == VerificationSectionType.PersonalId)
            .Select(s => (VerificationSectionStatus?)s.Status)
            .FirstOrDefaultAsync(cancellationToken);

        var effectiveStatus = pidSec.HasValue
            ? VerificationEnumCodec.ToDatabaseValue(pidSec.Value)
            : VerificationEnumCodec.ToDatabaseValue(row.Status);

        return new PersonalIdEditEligibility(
            effectiveStatus,
            isLocked);
    }

    public async Task<Guid> FindEditablePersonalIdDraftIdAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var existingId = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => x.UserId == userId
                && (x.RequestType == VerificationRequestType.Dossier || x.RequestType == VerificationRequestType.PersonalId))
            .OrderByDescending(x => x.RequestType == VerificationRequestType.Dossier)
            .ThenByDescending(x => x.CreatedAt)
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
                WHERE portal_account_id = @PortalAccountId
                  AND request_type IN ('DOSSIER', 'PERSONAL_ID')
                ORDER BY CASE WHEN request_type = 'DOSSIER' THEN 0 ELSE 1 END, created_at DESC
                LIMIT 1
                FOR UPDATE;
                """;

            var existingRow = await conn.QueryFirstOrDefaultAsync<LockedPersonalIdRow>(
                new CommandDefinition(lockRequestSql, new { PortalAccountId = portalAccountId }, tx, cancellationToken: cancellationToken));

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

                await conn.ExecuteAsync(new CommandDefinition(
                    "SELECT * FROM verification.begin_section_update(@RequestId, @UserId, 'PERSONAL_ID');",
                    new { RequestId = effectiveRequestId, UserId = userId },
                    tx,
                    cancellationToken: cancellationToken));
            }
            else
            {
                const string insertRequestSql = """
                    INSERT INTO verification.requests (
                        id, user_id, portal_account_id, request_type, attempt_number, status, created_at, updated_at
                    ) VALUES (
                        @RequestId, @UserId, @PortalAccountId, 'DOSSIER', 1, 'DRAFT', @NowUtc, @NowUtc
                    );
                    """;

                await conn.ExecuteAsync(new CommandDefinition(
                    insertRequestSql,
                    new { RequestId = effectiveRequestId, UserId = userId, PortalAccountId = portalAccountId, NowUtc = submittedAtUtc },
                    tx,
                    cancellationToken: cancellationToken));

                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.request_sections (request_id, section_type, status, created_at, updated_at)
                    VALUES (@RequestId, 'PERSONAL_ID', 'DRAFT', @NowUtc, @NowUtc)
                    ON CONFLICT (request_id, section_type) DO NOTHING;
                    """,
                    new { RequestId = effectiveRequestId, NowUtc = submittedAtUtc },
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
                  AND a.document_type = ANY(@DocTypes)
                  AND NOT EXISTS (
                      SELECT 1
                      FROM documents.approved_attachments aa
                      WHERE aa.file_storage_key = a.file_storage_key
                  );
                """;

            var personalIdDocTypes = new[] { "ID_FRONT", "ID_BACK", "SELFIE_WITH_ID" };
            var unarchivedOldKeys = await conn.QueryAsync<string>(new CommandDefinition(
                oldDraftKeysSql,
                new { RequestId = effectiveRequestId, DocTypes = personalIdDocTypes },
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
                "DELETE FROM documents.attachments WHERE request_id = @RequestId AND document_type = ANY(@DocTypes);",
                new { RequestId = effectiveRequestId, DocTypes = personalIdDocTypes },
                tx,
                cancellationToken: cancellationToken));

            foreach (var doc in uploadedDocuments)
            {
                const string insertDocSql = """
                    INSERT INTO documents.attachments (
                        id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, checksum_sha256, created_at, updated_at
                    ) VALUES (
                        @DocId, @RequestId, @DocumentType, @StorageKey, @MimeType, @FileSizeBytes, @ChecksumSha256, @NowUtc, @NowUtc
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
                        doc.ChecksumSha256,
                        NowUtc = submittedAtUtc
                    },
                    tx,
                    cancellationToken: cancellationToken));
            }

            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at, created_at, updated_at)
                VALUES (@RequestId, 'PERSONAL_ID', 'SUBMITTED', @SubmittedAtUtc, @SubmittedAtUtc, @SubmittedAtUtc)
                ON CONFLICT (request_id, section_type) DO UPDATE SET
                    status = 'SUBMITTED',
                    rejection_reason = NULL,
                    submitted_at = EXCLUDED.submitted_at,
                    reviewed_by_staff_id = NULL,
                    reviewed_at = NULL,
                    updated_at = EXCLUDED.updated_at;
                """,
                new { RequestId = effectiveRequestId, SubmittedAtUtc = submittedAtUtc },
                tx,
                cancellationToken: cancellationToken));

            const string submitSql = """
                UPDATE verification.requests
                SET status = 'SUBMITTED',
                    submitted_at = @SubmittedAtUtc,
                    reviewed_by_staff_id = NULL,
                    reviewed_at = NULL,
                    rejection_reason = NULL,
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
        var effectiveDossierId = await EnsureDossierAsync(
            userId, portalAccountId, ["PERSONAL_ID", "COMPANY_DOCS"], cancellationToken);

        var request = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => (effectiveDossierId.HasValue && x.Id == effectiveDossierId.Value)
                || (x.PortalAccountId == portalAccountId && (x.RequestType == VerificationRequestType.Dossier || x.RequestType == VerificationRequestType.Company)))
            .OrderByDescending(x => x.RequestType == VerificationRequestType.Dossier)
            .ThenByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (request is null)
        {
            return new MyCompanyVerificationDto(
                null, "NOT_SUBMITTED", 0, null, null, null, false, isPersonalIdVerified, isPersonalIdVerified, null, [], []);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var isLocked = IsRequestLocked(request, nowUtc);
        var sections = await LoadSectionsForRequestAsync(request.Id, isLocked, cancellationToken);
        var cmpSec = sections.FirstOrDefault(s => s.SectionType == "COMPANY_DOCS");
        var draft = await dbContext.Set<CompanyDraft>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.RequestId == request.Id, cancellationToken);
        var effectiveStatus = cmpSec?.Status ?? (draft is null ? "NOT_SUBMITTED" : VerificationEnumCodec.ToDatabaseValue(request.Status));
        var effectivePidVerified = isPersonalIdVerified || sections.Any(s => s.SectionType == "PERSONAL_ID" && s.Status == "APPROVED");

        CompanyDraftDto? draftDto;
        if (effectiveStatus == "APPROVED")
        {
            draftDto = await LoadVerifiedCompanyFromProfilesAsync(userId, cancellationToken)
                ?? (draft is null ? null : MapCompanyDraft(draft));
        }
        else
        {
            draftDto = draft is null ? null : MapCompanyDraft(draft);
        }

        var alertDays = await ReadExpiryAlertDaysAsync(cancellationToken);
        var (expiryStatus, nextExpiry) = ComputeExpiryState(
            [draftDto?.CrExpiryDate, draftDto?.TransportLicenseExpiryDate],
            nowUtc,
            alertDays);
        var isVerifiedValid = effectiveStatus == "APPROVED" && expiryStatus != "EXPIRED";

        var docs = effectiveStatus is "SUBMITTED" or "REJECTED"
            ? await LoadRequestDocumentsAsync(request.Id, ["CR_PDF", "CR_FRONT", "CR_BACK", "TAX_CARD"], "COMPANY_DOCS", cancellationToken)
            : [];

        var canEdit = effectivePidVerified
            && !isLocked
            && effectiveStatus != "SUBMITTED"
            && !isVerifiedValid
            && !string.Equals(cmpSec?.RejectType, "FINAL", StringComparison.OrdinalIgnoreCase);

        return new MyCompanyVerificationDto(
            request.Id,
            effectiveStatus,
            request.AttemptNumber,
            cmpSec?.SubmittedAt ?? (draft is null ? null : request.SubmittedAt),
            cmpSec?.ReviewedAt ?? (draft is null ? null : request.ReviewedAt),
            cmpSec?.RejectionReason ?? (draft is null ? null : request.RejectionReason),
            isLocked,
            canEdit,
            effectivePidVerified,
            draftDto,
            docs,
            sections,
            expiryStatus,
            nextExpiry);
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
            var reqResult = await LockOrPrepareDossierSectionsAsync(
                conn, tx, userId, portalAccountId, ["COMPANY_DOCS"], submittedAtUtc, cancellationToken);
            if (!reqResult.Succeeded)
            {
                await tx.RollbackAsync(cancellationToken);
                return new SubmitBundlePersistenceOutcome(false, reqResult.ErrorCode, Guid.Empty, null, null, []);
            }

            await UpsertCompanyDraftAsync(conn, tx, reqResult.RequestId, fields, submittedAtUtc, cancellationToken);
            await ReplaceSectionAttachmentsAndSubmitAsync(
                conn,
                tx,
                reqResult.RequestId,
                ["COMPANY_DOCS"],
                ["CR_PDF", "CR_FRONT", "CR_BACK", "TAX_CARD"],
                uploadedDocuments,
                submittedAtUtc,
                replacedOldStorageKeys,
                cancellationToken);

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
        var effectiveDossierId = await EnsureDossierAsync(
            userId, portalAccountId, ["PERSONAL_ID", "DRIVER_LICENSE", "COMMERCIAL_GUARANTEE"], cancellationToken);

        var dossier = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => (effectiveDossierId.HasValue && x.Id == effectiveDossierId.Value)
                || (x.PortalAccountId == portalAccountId && (x.RequestType == VerificationRequestType.Dossier || x.RequestType == VerificationRequestType.Driver || x.RequestType == VerificationRequestType.PersonalId)))
            .OrderByDescending(x => x.RequestType == VerificationRequestType.Dossier)
            .ThenByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (dossier is null)
        {
            return new MyDriverVerificationDto(
                null, null, null, "NOT_SUBMITTED", 0, null, null, null, false, true, isAlreadyVerified, null, null, [], []);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var isLocked = IsRequestLocked(dossier, nowUtc);
        var sections = await LoadSectionsForRequestAsync(dossier.Id, isLocked, cancellationToken);
        var dossierStatus = VerificationEnumCodec.ToDatabaseValue(dossier.Status);

        PersonalIdDraftDto? idDraftDto;
        DriverDraftDto? driverDraftDto;
        if (dossierStatus == "APPROVED")
        {
            idDraftDto = await LoadVerifiedPersonalIdFromProfilesAsync(userId, cancellationToken)
                ?? await LoadPersonalIdDraftAsync(dossier.Id, cancellationToken);
            driverDraftDto = await LoadVerifiedDriverFromProfilesAsync(userId, cancellationToken)
                ?? await LoadDriverDraftAsync(dossier.Id, cancellationToken);
        }
        else
        {
            idDraftDto = await LoadPersonalIdDraftAsync(dossier.Id, cancellationToken);
            driverDraftDto = await LoadDriverDraftAsync(dossier.Id, cancellationToken);
        }

        var alertDays = await ReadExpiryAlertDaysAsync(cancellationToken);
        var (expiryStatus, nextExpiry) = ComputeExpiryState(
            [idDraftDto?.IdExpiryDate, driverDraftDto?.LicenseExpiryDate],
            nowUtc,
            alertDays);
        var isVerifiedValid = dossierStatus == "APPROVED" && expiryStatus != "EXPIRED";

        var docs = dossierStatus is "SUBMITTED" or "REJECTED" or "PARTIALLY_REJECTED"
            ? await LoadRequestDocumentsAsync(
                dossier.Id,
                ["ID_FRONT", "ID_BACK", "SELFIE_WITH_ID", "LICENSE_FRONT", "LICENSE_BACK", "COMMERCIAL_GUARANTEE"],
                null,
                cancellationToken)
            : [];

        return new MyDriverVerificationDto(
            dossier.Id,
            dossier.Id,
            null,
            dossierStatus,
            dossier.AttemptNumber,
            dossier.SubmittedAt,
            dossier.ReviewedAt,
            dossier.RejectionReason,
            isLocked,
            !isLocked && !isVerifiedValid,
            isAlreadyVerified,
            idDraftDto,
            driverDraftDto,
            docs,
            sections,
            expiryStatus,
            nextExpiry);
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
            var submitPersonalId = idFields is not null && idDocuments.Count > 0;
            var submitLicense = driverDocuments.Any(d => d.DocumentType is "LICENSE_FRONT" or "LICENSE_BACK");
            var submitGuarantee = driverDocuments.Any(d => d.DocumentType == "COMMERCIAL_GUARANTEE");

            var sectionsToSubmit = new List<string>(3);
            var replacedDocTypes = new List<string>(6);
            if (submitPersonalId)
            {
                sectionsToSubmit.Add("PERSONAL_ID");
                replacedDocTypes.AddRange(["ID_FRONT", "ID_BACK", "SELFIE_WITH_ID"]);
            }
            if (submitLicense)
            {
                sectionsToSubmit.Add("DRIVER_LICENSE");
                replacedDocTypes.AddRange(["LICENSE_FRONT", "LICENSE_BACK"]);
            }
            if (submitGuarantee)
            {
                sectionsToSubmit.Add("COMMERCIAL_GUARANTEE");
                replacedDocTypes.Add("COMMERCIAL_GUARANTEE");
            }

            if (sectionsToSubmit.Count == 0)
            {
                sectionsToSubmit.Add("DRIVER_LICENSE");
            }

            var dossierRes = await LockOrPrepareDossierSectionsAsync(
                conn, tx, userId, portalAccountId, sectionsToSubmit, submittedAtUtc, cancellationToken);
            if (!dossierRes.Succeeded)
            {
                await tx.RollbackAsync(cancellationToken);
                return new SubmitBundlePersistenceOutcome(false, dossierRes.ErrorCode, Guid.Empty, null, null, []);
            }

            if (submitPersonalId && idFields is not null)
            {
                await UpsertIdDraftAsync(conn, tx, dossierRes.RequestId, idFields, submittedAtUtc, cancellationToken);
            }

            if (submitLicense || submitGuarantee || !await DraftExistsAsync(conn, tx, "verification.driver_drafts", dossierRes.RequestId, cancellationToken))
            {
                await UpsertDriverDraftAsync(conn, tx, dossierRes.RequestId, driverFields, submittedAtUtc, cancellationToken);
            }

            var allUploaded = new List<PreparedVerificationDocument>(idDocuments.Count + driverDocuments.Count);
            allUploaded.AddRange(idDocuments);
            allUploaded.AddRange(driverDocuments);

            await ReplaceSectionAttachmentsAndSubmitAsync(
                conn,
                tx,
                dossierRes.RequestId,
                sectionsToSubmit,
                replacedDocTypes,
                allUploaded,
                submittedAtUtc,
                replacedOldStorageKeys,
                cancellationToken);

            await tx.CommitAsync(cancellationToken);
            return new SubmitBundlePersistenceOutcome(
                true, null, dossierRes.RequestId, dossierRes.RequestId, null, replacedOldStorageKeys);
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
        var effectiveDossierId = await EnsureDossierAsync(
            userId, portalAccountId, ["PERSONAL_ID", "COMPANY_DOCS", "TRANSPORT_LICENSE"], cancellationToken);

        var dossier = await dbContext.Set<VerificationRequest>()
            .AsNoTracking()
            .Where(x => (effectiveDossierId.HasValue && x.Id == effectiveDossierId.Value)
                || (x.PortalAccountId == portalAccountId && (x.RequestType == VerificationRequestType.Dossier || x.RequestType == VerificationRequestType.Company || x.RequestType == VerificationRequestType.PersonalId)))
            .OrderByDescending(x => x.RequestType == VerificationRequestType.Dossier)
            .ThenByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (dossier is null)
        {
            return new MyPartnerVerificationDto(
                null, null, null, "NOT_SUBMITTED", 0, null, null, null, false, true, isAlreadyVerified, null, null, [], []);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var isLocked = IsRequestLocked(dossier, nowUtc);
        var sections = await LoadSectionsForRequestAsync(dossier.Id, isLocked, cancellationToken);
        var dossierStatus = VerificationEnumCodec.ToDatabaseValue(dossier.Status);

        PersonalIdDraftDto? idDraftDto;
        CompanyDraftDto? companyDraftDto;
        if (dossierStatus == "APPROVED")
        {
            idDraftDto = await LoadVerifiedPersonalIdFromProfilesAsync(userId, cancellationToken)
                ?? await LoadPersonalIdDraftAsync(dossier.Id, cancellationToken);
            companyDraftDto = await LoadVerifiedCompanyFromProfilesAsync(userId, cancellationToken)
                ?? await LoadCompanyDraftAsync(dossier.Id, cancellationToken);
        }
        else
        {
            idDraftDto = await LoadPersonalIdDraftAsync(dossier.Id, cancellationToken);
            companyDraftDto = await LoadCompanyDraftAsync(dossier.Id, cancellationToken);
        }

        var alertDays = await ReadExpiryAlertDaysAsync(cancellationToken);
        var (expiryStatus, nextExpiry) = ComputeExpiryState(
            [idDraftDto?.IdExpiryDate, companyDraftDto?.CrExpiryDate, companyDraftDto?.TransportLicenseExpiryDate],
            nowUtc,
            alertDays);
        var isVerifiedValid = dossierStatus == "APPROVED" && expiryStatus != "EXPIRED";

        var docs = dossierStatus is "SUBMITTED" or "REJECTED" or "PARTIALLY_REJECTED"
            ? await LoadRequestDocumentsAsync(
                dossier.Id,
                ["ID_FRONT", "ID_BACK", "SELFIE_WITH_ID", "CR_PDF", "CR_FRONT", "CR_BACK", "TAX_CARD", "TRANSPORT_LICENSE"],
                null,
                cancellationToken)
            : [];

        return new MyPartnerVerificationDto(
            dossier.Id,
            dossier.Id,
            null,
            dossierStatus,
            dossier.AttemptNumber,
            dossier.SubmittedAt,
            dossier.ReviewedAt,
            dossier.RejectionReason,
            isLocked,
            !isLocked && !isVerifiedValid,
            isAlreadyVerified,
            idDraftDto,
            companyDraftDto,
            docs,
            sections,
            expiryStatus,
            nextExpiry);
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
            var submitPersonalId = idFields is not null && idDocuments.Count > 0;
            var submitCompanyDocs = companyDocuments.Any(d => d.DocumentType is "CR_PDF" or "CR_FRONT" or "CR_BACK" or "TAX_CARD");
            var submitTransportLicense = companyDocuments.Any(d => d.DocumentType == "TRANSPORT_LICENSE");

            var sectionsToSubmit = new List<string>(3);
            var replacedDocTypes = new List<string>(8);
            if (submitPersonalId)
            {
                sectionsToSubmit.Add("PERSONAL_ID");
                replacedDocTypes.AddRange(["ID_FRONT", "ID_BACK", "SELFIE_WITH_ID"]);
            }
            if (submitCompanyDocs)
            {
                sectionsToSubmit.Add("COMPANY_DOCS");
                replacedDocTypes.AddRange(["CR_PDF", "CR_FRONT", "CR_BACK", "TAX_CARD"]);
            }
            if (submitTransportLicense)
            {
                sectionsToSubmit.Add("TRANSPORT_LICENSE");
                replacedDocTypes.Add("TRANSPORT_LICENSE");
            }

            if (sectionsToSubmit.Count == 0)
            {
                sectionsToSubmit.Add("COMPANY_DOCS");
            }

            var dossierRes = await LockOrPrepareDossierSectionsAsync(
                conn, tx, userId, portalAccountId, sectionsToSubmit, submittedAtUtc, cancellationToken);
            if (!dossierRes.Succeeded)
            {
                await tx.RollbackAsync(cancellationToken);
                return new SubmitBundlePersistenceOutcome(false, dossierRes.ErrorCode, Guid.Empty, null, null, []);
            }

            if (submitPersonalId && idFields is not null)
            {
                await UpsertIdDraftAsync(conn, tx, dossierRes.RequestId, idFields, submittedAtUtc, cancellationToken);
            }

            if (submitCompanyDocs || submitTransportLicense || !await DraftExistsAsync(conn, tx, "verification.company_drafts", dossierRes.RequestId, cancellationToken))
            {
                await UpsertCompanyDraftAsync(conn, tx, dossierRes.RequestId, companyFields, submittedAtUtc, cancellationToken);
            }

            var allUploaded = new List<PreparedVerificationDocument>(idDocuments.Count + companyDocuments.Count);
            allUploaded.AddRange(idDocuments);
            allUploaded.AddRange(companyDocuments);

            await ReplaceSectionAttachmentsAndSubmitAsync(
                conn,
                tx,
                dossierRes.RequestId,
                sectionsToSubmit,
                replacedDocTypes,
                allUploaded,
                submittedAtUtc,
                replacedOldStorageKeys,
                cancellationToken);

            await tx.CommitAsync(cancellationToken);
            return new SubmitBundlePersistenceOutcome(
                true, null, dossierRes.RequestId, dossierRes.RequestId, null, replacedOldStorageKeys);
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

    private static Task<bool> DraftExistsAsync(
        NpgsqlConnection conn,
        NpgsqlTransaction tx,
        string tableName,
        Guid requestId,
        CancellationToken cancellationToken)
        => conn.ExecuteScalarAsync<bool>(new CommandDefinition(
            $"SELECT EXISTS (SELECT 1 FROM {tableName} WHERE request_id = @RequestId);",
            new { RequestId = requestId },
            tx,
            cancellationToken: cancellationToken));

    private async Task<IReadOnlyList<VerificationSectionDto>> LoadSectionsForRequestAsync(
        Guid requestId,
        bool isDossierLocked,
        CancellationToken cancellationToken)
    {
        var sections = await dbContext.Set<VerificationRequestSection>()
            .AsNoTracking()
            .Where(s => s.RequestId == requestId)
            .OrderBy(s => s.SectionType)
            .ToListAsync(cancellationToken);

        return sections.Select(s =>
        {
            var statusStr = VerificationEnumCodec.ToDatabaseValue(s.Status);
            return new VerificationSectionDto(
                VerificationEnumCodec.ToDatabaseValue(s.SectionType),
                statusStr,
                s.RejectionReason,
                s.SubmittedAt,
                s.ReviewedAt,
                !isDossierLocked && s.Status != VerificationSectionStatus.Submitted && !string.Equals(s.RejectType, "FINAL", StringComparison.OrdinalIgnoreCase),
                s.RejectType,
                s.RejectionCode);
        }).ToList();
    }

    private static async Task<(bool Succeeded, string? ErrorCode, Guid RequestId)> LockOrPrepareDossierSectionsAsync(
        NpgsqlConnection conn,
        NpgsqlTransaction tx,
        Guid userId,
        Guid portalAccountId,
        IReadOnlyList<string> sectionsToSubmit,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        const string lockSql = """
            SELECT id AS Id,
                   status AS Status,
                   submission_group_id AS SubmissionGroupId,
                   (status = 'SUBMITTED' AND assigned_staff_id IS NOT NULL AND assignment_expires_at > NOW()) AS IsActivelyLocked
            FROM verification.requests
            WHERE portal_account_id = @PortalAccountId
              AND request_type IN ('DOSSIER', 'PERSONAL_ID', 'DRIVER', 'COMPANY')
            ORDER BY CASE WHEN request_type = 'DOSSIER' THEN 0 ELSE 1 END, created_at DESC
            LIMIT 1
            FOR UPDATE;
            """;

        var existing = await conn.QueryFirstOrDefaultAsync<LockedBundleRow>(
            new CommandDefinition(lockSql, new { PortalAccountId = portalAccountId }, tx, cancellationToken: cancellationToken));

        if (existing is not null && existing.Id != Guid.Empty)
        {
            if (existing.IsActivelyLocked)
            {
                return (false, VerificationErrors.PersonalIdSubmitLockedForReview, existing.Id);
            }

            foreach (var sec in sectionsToSubmit)
            {
                await conn.ExecuteAsync(new CommandDefinition(
                    "SELECT * FROM verification.begin_section_update(@RequestId, @UserId, @SectionType);",
                    new { RequestId = existing.Id, UserId = userId, SectionType = sec },
                    tx,
                    cancellationToken: cancellationToken));
            }

            return (true, null, existing.Id);
        }

        var newId = Guid.CreateVersion7();
        const string insertSql = """
            INSERT INTO verification.requests (
                id, user_id, portal_account_id, request_type, submission_group_id, attempt_number, status, created_at, updated_at
            ) VALUES (
                @RequestId, @UserId, @PortalAccountId, 'DOSSIER', NULL, 1, 'DRAFT', @NowUtc, @NowUtc
            );
            """;

        await conn.ExecuteAsync(new CommandDefinition(
            insertSql,
            new { RequestId = newId, UserId = userId, PortalAccountId = portalAccountId, NowUtc = nowUtc },
            tx,
            cancellationToken: cancellationToken));

        foreach (var sec in sectionsToSubmit)
        {
            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO verification.request_sections (request_id, section_type, status, created_at, updated_at)
                VALUES (@RequestId, @SectionType, 'DRAFT', @NowUtc, @NowUtc)
                ON CONFLICT (request_id, section_type) DO NOTHING;
                """,
                new { RequestId = newId, SectionType = sec, NowUtc = nowUtc },
                tx,
                cancellationToken: cancellationToken));
        }

        return (true, null, newId);
    }

    private static async Task ReplaceSectionAttachmentsAndSubmitAsync(
        NpgsqlConnection conn,
        NpgsqlTransaction tx,
        Guid requestId,
        IReadOnlyList<string> sectionsToSubmit,
        IReadOnlyList<string> replacedDocTypes,
        IReadOnlyList<PreparedVerificationDocument> uploadedDocuments,
        DateTimeOffset submittedAtUtc,
        List<string> replacedOldStorageKeys,
        CancellationToken cancellationToken)
    {
        if (replacedDocTypes.Count > 0)
        {
            var docTypesArray = replacedDocTypes.Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
            var unarchivedOldKeys = await conn.QueryAsync<string>(new CommandDefinition(
                """
                SELECT a.file_storage_key
                FROM documents.attachments a
                WHERE a.request_id = @RequestId
                  AND a.document_type = ANY(@DocTypes)
                  AND NOT EXISTS (
                      SELECT 1
                      FROM documents.approved_attachments aa
                      WHERE aa.file_storage_key = a.file_storage_key
                  );
                """,
                new { RequestId = requestId, DocTypes = docTypesArray },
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
                "DELETE FROM documents.attachments WHERE request_id = @RequestId AND document_type = ANY(@DocTypes);",
                new { RequestId = requestId, DocTypes = docTypesArray },
                tx,
                cancellationToken: cancellationToken));
        }

        foreach (var doc in uploadedDocuments)
        {
            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO documents.attachments (
                    id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, checksum_sha256, created_at, updated_at
                ) VALUES (
                    @DocId, @RequestId, @DocumentType, @StorageKey, @MimeType, @FileSizeBytes, @ChecksumSha256, @NowUtc, @NowUtc
                );
                """,
                new
                {
                    DocId = Guid.CreateVersion7(),
                    RequestId = requestId,
                    doc.DocumentType,
                    doc.StorageKey,
                    doc.MimeType,
                    doc.FileSizeBytes,
                    doc.ChecksumSha256,
                    NowUtc = submittedAtUtc
                },
                tx,
                cancellationToken: cancellationToken));
        }

        foreach (var sec in sectionsToSubmit)
        {
            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at, created_at, updated_at)
                VALUES (@RequestId, @SectionType, 'SUBMITTED', @SubmittedAtUtc, @SubmittedAtUtc, @SubmittedAtUtc)
                ON CONFLICT (request_id, section_type) DO UPDATE SET
                    status = 'SUBMITTED',
                    rejection_reason = NULL,
                    submitted_at = EXCLUDED.submitted_at,
                    reviewed_by_staff_id = NULL,
                    reviewed_at = NULL,
                    updated_at = EXCLUDED.updated_at;
                """,
                new { RequestId = requestId, SectionType = sec, SubmittedAtUtc = submittedAtUtc },
                tx,
                cancellationToken: cancellationToken));
        }

        await conn.ExecuteAsync(new CommandDefinition(
            """
            UPDATE verification.requests
            SET status = 'SUBMITTED',
                submitted_at = @SubmittedAtUtc,
                reviewed_by_staff_id = NULL,
                reviewed_at = NULL,
                rejection_reason = NULL,
                updated_at = @SubmittedAtUtc
            WHERE id = @RequestId;
            """,
            new { RequestId = requestId, SubmittedAtUtc = submittedAtUtc },
            tx,
            cancellationToken: cancellationToken));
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
              AND status IN ('DRAFT', 'SUBMITTED', 'REJECTED', 'APPROVED', 'CANCELLED')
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
        if (uploadedDocuments.Count > 0)
        {
            var docTypes = uploadedDocuments
                .Select(d => d.DocumentType)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToArray();

            const string oldDraftKeysSql = """
                SELECT a.file_storage_key
                FROM documents.attachments a
                WHERE a.request_id = @RequestId
                  AND a.document_type = ANY(@DocTypes)
                  AND NOT EXISTS (
                      SELECT 1 FROM documents.approved_attachments aa WHERE aa.file_storage_key = a.file_storage_key
                  );
                """;

            var unarchivedOldKeys = await conn.QueryAsync<string>(
                new CommandDefinition(oldDraftKeysSql, new { RequestId = requestId, DocTypes = docTypes }, tx, cancellationToken: cancellationToken));

            foreach (var oldKey in unarchivedOldKeys)
            {
                if (!string.IsNullOrWhiteSpace(oldKey) &&
                    uploadedDocuments.All(d => !string.Equals(d.StorageKey, oldKey, StringComparison.Ordinal)))
                {
                    replacedOldStorageKeys.Add(oldKey);
                }
            }

            await conn.ExecuteAsync(new CommandDefinition(
                "DELETE FROM documents.attachments WHERE request_id = @RequestId AND document_type = ANY(@DocTypes);",
                new { RequestId = requestId, DocTypes = docTypes },
                tx,
                cancellationToken: cancellationToken));
        }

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
                r.portal_account_id AS PortalAccountId,
                d.document_type AS DocumentType,
                d.file_storage_key AS FileStorageKey,
                d.mime_type AS MimeType,
                r.status AS RequestStatus,
                r.assigned_staff_id AS AssignedStaffId,
                r.assignment_expires_at AS AssignmentExpiresAt
            FROM documents.attachments d
            JOIN verification.requests r ON r.id = d.request_id
            WHERE d.request_id = @RequestId
              AND d.document_type = @DocumentType
              AND r.status IN ('SUBMITTED', 'REJECTED', 'PARTIALLY_REJECTED')
            UNION ALL
            SELECT
                aa.source_request_id AS RequestId,
                aa.user_id AS OwnerUserId,
                aa.portal_account_id AS PortalAccountId,
                aa.document_type AS DocumentType,
                aa.file_storage_key AS FileStorageKey,
                aa.mime_type AS MimeType,
                NULL::text AS RequestStatus,
                NULL::uuid AS AssignedStaffId,
                NULL::timestamptz AS AssignmentExpiresAt
            FROM documents.approved_attachments aa
            WHERE aa.source_request_id = @RequestId
              AND aa.document_type = @DocumentType
              AND aa.is_current = TRUE
            LIMIT 1;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await conn.QueryFirstOrDefaultAsync<StoredDocumentAccessRow>(
            new CommandDefinition(sql, new { RequestId = requestId, DocumentType = documentType }, cancellationToken: cancellationToken));
        return row?.ToDto();
    }

    public async Task<StoredDocumentAccessDto?> GetStoredDocumentByIdAsync(
        Guid attachmentId,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                r.id AS RequestId,
                r.user_id AS OwnerUserId,
                r.portal_account_id AS PortalAccountId,
                d.document_type AS DocumentType,
                d.file_storage_key AS FileStorageKey,
                d.mime_type AS MimeType,
                r.status AS RequestStatus,
                r.assigned_staff_id AS AssignedStaffId,
                r.assignment_expires_at AS AssignmentExpiresAt
            FROM documents.attachments d
            JOIN verification.requests r ON r.id = d.request_id
            WHERE d.id = @AttachmentId
              AND r.status IN ('SUBMITTED', 'REJECTED', 'PARTIALLY_REJECTED')
            UNION ALL
            SELECT
                aa.source_request_id AS RequestId,
                aa.user_id AS OwnerUserId,
                aa.portal_account_id AS PortalAccountId,
                aa.document_type AS DocumentType,
                aa.file_storage_key AS FileStorageKey,
                aa.mime_type AS MimeType,
                NULL::text AS RequestStatus,
                NULL::uuid AS AssignedStaffId,
                NULL::timestamptz AS AssignmentExpiresAt
            FROM documents.approved_attachments aa
            WHERE aa.id = @AttachmentId
              AND aa.is_current = TRUE
            LIMIT 1;
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await conn.QueryFirstOrDefaultAsync<StoredDocumentAccessRow>(
            new CommandDefinition(sql, new { AttachmentId = attachmentId }, cancellationToken: cancellationToken));
        return row?.ToDto();
    }

    private sealed class StoredDocumentAccessRow
    {
        public Guid RequestId { get; init; }
        public Guid OwnerUserId { get; init; }
        public Guid PortalAccountId { get; init; }
        public string DocumentType { get; init; } = string.Empty;
        public string FileStorageKey { get; init; } = string.Empty;
        public string MimeType { get; init; } = string.Empty;
        public string? RequestStatus { get; init; }
        public Guid? AssignedStaffId { get; init; }
        public DateTime? AssignmentExpiresAt { get; init; }

        public StoredDocumentAccessDto ToDto() => new(
            RequestId,
            OwnerUserId,
            DocumentType,
            FileStorageKey,
            MimeType,
            RequestStatus,
            AssignedStaffId,
            AssignmentExpiresAt.HasValue
                ? new DateTimeOffset(DateTime.SpecifyKind(AssignmentExpiresAt.Value, DateTimeKind.Utc))
                : null,
            PortalAccountId);
    }

    private async Task<Guid?> EnsureDossierAsync(
        Guid userId,
        Guid portalAccountId,
        string[] requiredSections,
        CancellationToken cancellationToken)
    {
        if (portalAccountId == Guid.Empty)
        {
            return null;
        }

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.ExecuteScalarAsync<Guid?>(new CommandDefinition(
            "SELECT verification.get_or_create_dossier(@UserId, @PortalAccountId, @RequiredSections);",
            new { UserId = userId, PortalAccountId = portalAccountId, RequiredSections = requiredSections },
            cancellationToken: cancellationToken));
    }

    private async Task<int> ReadExpiryAlertDaysAsync(CancellationToken cancellationToken)
        => settingsReader is null
            ? QueuePolicyDefaults.DefaultExpiryAlertDays
            : await QueuePolicyDefaults.ReadExpiryAlertDaysAsync(settingsReader, cancellationToken);

    private static (string ExpiryStatus, DateOnly? NextExpiry) ComputeExpiryState(
        IEnumerable<DateOnly?> expiryDates,
        DateTimeOffset nowUtc,
        int alertDays)
    {
        var validDates = expiryDates.Where(d => d.HasValue).Select(d => d!.Value).ToList();
        if (validDates.Count == 0)
        {
            return ("VALID", null);
        }

        var nextExpiry = validDates.Min();
        var today = DateOnly.FromDateTime(nowUtc.UtcDateTime);
        if (nextExpiry < today)
        {
            return ("EXPIRED", nextExpiry);
        }

        if (nextExpiry <= today.AddDays(alertDays))
        {
            return ("EXPIRING_SOON", nextExpiry);
        }

        return ("VALID", nextExpiry);
    }

    private async Task<PersonalIdDraftDto?> LoadPersonalIdDraftAsync(Guid requestId, CancellationToken cancellationToken)
    {
        var draft = await dbContext.Set<IdentityDraft>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.RequestId == requestId, cancellationToken);
        return draft is null ? null : MapIdDraft(draft);
    }

    private async Task<CompanyDraftDto?> LoadCompanyDraftAsync(Guid requestId, CancellationToken cancellationToken)
    {
        var draft = await dbContext.Set<CompanyDraft>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.RequestId == requestId, cancellationToken);
        return draft is null ? null : MapCompanyDraft(draft);
    }

    private async Task<DriverDraftDto?> LoadDriverDraftAsync(Guid requestId, CancellationToken cancellationToken)
    {
        var draft = await dbContext.Set<DriverDraft>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.RequestId == requestId, cancellationToken);
        return draft is null ? null : MapDriverDraft(draft);
    }

    private async Task<PersonalIdDraftDto?> LoadVerifiedPersonalIdFromProfilesAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await conn.QueryFirstOrDefaultAsync<PersonalIdComparableRow>(new CommandDefinition(
            """
            SELECT first_name AS FirstName, second_name AS SecondName, third_name AS ThirdName, last_name AS LastName,
                   btrim(nationality_code) AS NationalityCode, id_number AS IdNumber, id_issuing_authority AS IdIssuingAuthority,
                   id_issue_date AS IdIssueDate, id_expiry_date AS IdExpiryDate, place_of_birth AS PlaceOfBirth, date_of_birth AS DateOfBirth
            FROM profiles.identities
            WHERE user_id = @UserId AND operational_status <> 'REVOKED'
            LIMIT 1;
            """,
            new { UserId = userId },
            cancellationToken: cancellationToken));

        return row is null
            ? null
            : new PersonalIdDraftDto(
                row.FirstName,
                row.SecondName,
                row.ThirdName,
                row.LastName,
                "NATIONAL_ID",
                row.NationalityCode?.Trim(),
                row.IdNumber,
                row.IdIssuingAuthority,
                DateOnly.FromDateTime(row.IdIssueDate),
                DateOnly.FromDateTime(row.IdExpiryDate),
                row.PlaceOfBirth,
                DateOnly.FromDateTime(row.DateOfBirth));
    }

    private async Task<CompanyDraftDto?> LoadVerifiedCompanyFromProfilesAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await conn.QueryFirstOrDefaultAsync<CompanyComparableRow>(new CommandDefinition(
            """
            SELECT
                   CASE WHEN p.id IS NOT NULL THEN 'TRANSPORT_PARTNER' ELSE 'BUSINESS_SHIPPER' END AS CompanyRole,
                   c.enterprise_name AS EnterpriseName,
                   c.commercial_registration_number AS CommercialRegistrationNumber,
                   c.cr_expiry_date AS CrExpiryDate,
                   p.transport_license_number AS TransportLicenseNumber,
                   p.transport_license_expiry_date AS TransportLicenseExpiryDate
            FROM profiles.companies c
            JOIN profiles.identities pi ON pi.id = c.personal_identity_id
            LEFT JOIN profiles.partners p ON p.commercial_entity_id = c.id AND p.operational_status <> 'REVOKED'
            WHERE pi.user_id = @UserId AND c.operational_status <> 'REVOKED'
            LIMIT 1;
            """,
            new { UserId = userId },
            cancellationToken: cancellationToken));

        return row is null
            ? null
            : new CompanyDraftDto(
                row.CompanyRole,
                row.EnterpriseName,
                row.CommercialRegistrationNumber,
                DateOnly.FromDateTime(row.CrExpiryDate),
                row.TransportLicenseNumber,
                row.TransportLicenseExpiryDate.HasValue ? DateOnly.FromDateTime(row.TransportLicenseExpiryDate.Value) : null);
    }

    private async Task<DriverDraftDto?> LoadVerifiedDriverFromProfilesAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var row = await conn.QueryFirstOrDefaultAsync<DriverComparableRow>(new CommandDefinition(
            """
            SELECT d.driver_type AS DriverType, d.license_number AS LicenseNumber,
                   d.license_category AS LicenseCategory, d.license_expiry_date AS LicenseExpiryDate
            FROM profiles.drivers d
            JOIN profiles.identities pi ON pi.id = d.personal_identity_id
            WHERE pi.user_id = @UserId AND d.operational_status <> 'REVOKED'
            LIMIT 1;
            """,
            new { UserId = userId },
            cancellationToken: cancellationToken));

        return row is null
            ? null
            : new DriverDraftDto(
                row.DriverType,
                row.LicenseNumber,
                row.LicenseCategory,
                DateOnly.FromDateTime(row.LicenseExpiryDate));
    }

    private async Task<IReadOnlyList<VerificationDocumentDto>> LoadRequestDocumentsAsync(
        Guid requestId,
        string[] docTypes,
        string? defaultSectionType,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var rows = await conn.QueryAsync<ApplicantDocRow>(new CommandDefinition(
            """
            SELECT
                id AS Id,
                document_type AS DocumentType,
                COALESCE(section_type, @DefaultSectionType) AS SectionType,
                mime_type AS MimeType,
                file_size_bytes AS FileSizeBytes,
                checksum_sha256 AS ChecksumSha256,
                updated_at AS UpdatedAt
            FROM documents.attachments
            WHERE request_id = @RequestId
              AND document_type = ANY(@DocTypes)
            ORDER BY document_type;
            """,
            new { RequestId = requestId, DocTypes = docTypes, DefaultSectionType = defaultSectionType },
            cancellationToken: cancellationToken));

        return rows.Select(d => new VerificationDocumentDto(
            d.Id,
            d.DocumentType,
            d.MimeType,
            d.FileSizeBytes,
            new DateTimeOffset(DateTime.SpecifyKind(d.UpdatedAt, DateTimeKind.Utc)),
            d.SectionType,
            $"/api/v1/verification/documents/{d.Id}/stream",
            d.ChecksumSha256)).ToList();
    }

    private sealed class ApplicantDocRow
    {
        public Guid Id { get; init; }
        public string DocumentType { get; init; } = string.Empty;
        public string? SectionType { get; init; }
        public string MimeType { get; init; } = string.Empty;
        public int FileSizeBytes { get; init; }
        public string? ChecksumSha256 { get; init; }
        public DateTime UpdatedAt { get; init; }
    }

    public async Task<bool> IsPersonalIdSubmissionUnchangedAsync(
        Guid userId,
        PersonalIdUpsertFields fields,
        IReadOnlyDictionary<string, string> documentHashes,
        CancellationToken cancellationToken)
    {
        if (fileStorage is null)
        {
            return false;
        }

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var latest = await GetLatestRequestStatusAsync(conn, userId, "PERSONAL_ID", cancellationToken);
        if (latest is null || latest.Status is not ("SUBMITTED" or "APPROVED"))
        {
            return false;
        }

        PersonalIdComparableRow? current;
        IReadOnlyList<StoredDocKeyRow> existingDocs;
        if (latest.Status == "SUBMITTED")
        {
            current = await conn.QueryFirstOrDefaultAsync<PersonalIdComparableRow>(
                new CommandDefinition(
                    """
                    SELECT first_name AS FirstName, second_name AS SecondName, third_name AS ThirdName, last_name AS LastName,
                           btrim(nationality_code) AS NationalityCode, id_number AS IdNumber, id_issuing_authority AS IdIssuingAuthority,
                           id_issue_date AS IdIssueDate, id_expiry_date AS IdExpiryDate, place_of_birth AS PlaceOfBirth, date_of_birth AS DateOfBirth
                    FROM verification.id_drafts
                    WHERE request_id = @RequestId
                    LIMIT 1;
                    """,
                    new { RequestId = latest.Id },
                    cancellationToken: cancellationToken));
            existingDocs = await GetQueueAttachmentsAsync(
                conn, latest.Id, ["ID_FRONT", "ID_BACK", "SELFIE_WITH_ID"], cancellationToken);
        }
        else
        {
            current = await conn.QueryFirstOrDefaultAsync<PersonalIdComparableRow>(
                new CommandDefinition(
                    """
                    SELECT first_name AS FirstName, second_name AS SecondName, third_name AS ThirdName, last_name AS LastName,
                           btrim(nationality_code) AS NationalityCode, id_number AS IdNumber, id_issuing_authority AS IdIssuingAuthority,
                           id_issue_date AS IdIssueDate, id_expiry_date AS IdExpiryDate, place_of_birth AS PlaceOfBirth, date_of_birth AS DateOfBirth
                    FROM profiles.identities
                    WHERE user_id = @UserId AND operational_status <> 'REVOKED'
                    LIMIT 1;
                    """,
                    new { UserId = userId },
                    cancellationToken: cancellationToken));
            existingDocs = await GetApprovedAttachmentsAsync(conn, userId, "PERSONAL_ID", cancellationToken);
        }

        if (current is null || !ArePersonalIdFieldsEqual(fields, current))
        {
            return false;
        }

        var idHashes = documentHashes
            .Where(kv => IdentityDraft.RequiredPersonalIdDocumentTypes.Contains(kv.Key, StringComparer.OrdinalIgnoreCase))
            .ToDictionary(kv => kv.Key, kv => kv.Value, StringComparer.OrdinalIgnoreCase);

        return await AreDocumentsUnchangedAsync(idHashes, existingDocs, cancellationToken);
    }

    public async Task<bool> IsCompanySubmissionUnchangedAsync(
        Guid userId,
        CompanyUpsertFields fields,
        IReadOnlyDictionary<string, string> documentHashes,
        CancellationToken cancellationToken)
    {
        if (fileStorage is null)
        {
            return false;
        }

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await IsCompanyPartUnchangedAsync(conn, userId, fields, documentHashes, cancellationToken);
    }

    public async Task<bool> IsDriverSubmissionUnchangedAsync(
        Guid userId,
        PersonalIdUpsertFields? personalIdFields,
        DriverUpsertFields driverFields,
        IReadOnlyDictionary<string, string> documentHashes,
        CancellationToken cancellationToken)
    {
        if (fileStorage is null)
        {
            return false;
        }

        if (personalIdFields is not null &&
            !await IsPersonalIdSubmissionUnchangedAsync(userId, personalIdFields, documentHashes, cancellationToken))
        {
            return false;
        }

        var driverHashes = documentHashes
            .Where(kv => !IdentityDraft.RequiredPersonalIdDocumentTypes.Contains(kv.Key, StringComparer.OrdinalIgnoreCase))
            .ToDictionary(kv => kv.Key, kv => kv.Value, StringComparer.OrdinalIgnoreCase);

        if (driverHashes.Count == 0)
        {
            return personalIdFields is not null;
        }

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var latest = await GetLatestRequestStatusAsync(conn, userId, "DRIVER", cancellationToken);
        if (latest is null || latest.Status is not ("SUBMITTED" or "APPROVED"))
        {
            return false;
        }

        DriverComparableRow? current;
        IReadOnlyList<StoredDocKeyRow> existingDocs;
        if (latest.Status == "SUBMITTED")
        {
            current = await conn.QueryFirstOrDefaultAsync<DriverComparableRow>(
                new CommandDefinition(
                    """
                    SELECT driver_type AS DriverType, license_number AS LicenseNumber,
                           license_category AS LicenseCategory, license_expiry_date AS LicenseExpiryDate
                    FROM verification.driver_drafts
                    WHERE request_id = @RequestId
                    LIMIT 1;
                    """,
                    new { RequestId = latest.Id },
                    cancellationToken: cancellationToken));
            existingDocs = await GetQueueAttachmentsAsync(
                conn, latest.Id, ["LICENSE_FRONT", "LICENSE_BACK", "COMMERCIAL_GUARANTEE"], cancellationToken);
        }
        else
        {
            current = await conn.QueryFirstOrDefaultAsync<DriverComparableRow>(
                new CommandDefinition(
                    """
                    SELECT d.driver_type AS DriverType, d.license_number AS LicenseNumber,
                           d.license_category AS LicenseCategory, d.license_expiry_date AS LicenseExpiryDate
                    FROM profiles.drivers d
                    JOIN profiles.identities pi ON pi.id = d.personal_identity_id
                    WHERE pi.user_id = @UserId AND d.operational_status <> 'REVOKED'
                    LIMIT 1;
                    """,
                    new { UserId = userId },
                    cancellationToken: cancellationToken));
            existingDocs = await GetApprovedAttachmentsAsync(conn, userId, "DRIVER", cancellationToken);
        }

        if (current is null ||
            !string.Equals(driverFields.DriverType, current.DriverType, StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(driverFields.LicenseNumber, current.LicenseNumber, StringComparison.Ordinal) ||
            !string.Equals(driverFields.LicenseCategory, current.LicenseCategory, StringComparison.OrdinalIgnoreCase) ||
            driverFields.LicenseExpiryDate != DateOnly.FromDateTime(current.LicenseExpiryDate))
        {
            return false;
        }

        return await AreDocumentsUnchangedAsync(driverHashes, existingDocs, cancellationToken);
    }

    public async Task<bool> IsPartnerSubmissionUnchangedAsync(
        Guid userId,
        PersonalIdUpsertFields? personalIdFields,
        CompanyUpsertFields partnerFields,
        IReadOnlyDictionary<string, string> documentHashes,
        CancellationToken cancellationToken)
    {
        if (fileStorage is null)
        {
            return false;
        }

        if (personalIdFields is not null &&
            !await IsPersonalIdSubmissionUnchangedAsync(userId, personalIdFields, documentHashes, cancellationToken))
        {
            return false;
        }

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await IsCompanyPartUnchangedAsync(conn, userId, partnerFields, documentHashes, cancellationToken);
    }

    private async Task<bool> IsCompanyPartUnchangedAsync(
        NpgsqlConnection conn,
        Guid userId,
        CompanyUpsertFields fields,
        IReadOnlyDictionary<string, string> documentHashes,
        CancellationToken cancellationToken)
    {
        var latest = await GetLatestRequestStatusAsync(conn, userId, "COMPANY", cancellationToken);
        if (latest is null || latest.Status is not ("SUBMITTED" or "APPROVED"))
        {
            return false;
        }

        CompanyComparableRow? current;
        IReadOnlyList<StoredDocKeyRow> existingDocs;
        if (latest.Status == "SUBMITTED")
        {
            current = await conn.QueryFirstOrDefaultAsync<CompanyComparableRow>(
                new CommandDefinition(
                    """
                    SELECT company_role AS CompanyRole, enterprise_name AS EnterpriseName,
                           commercial_registration_number AS CommercialRegistrationNumber, cr_expiry_date AS CrExpiryDate,
                           transport_license_number AS TransportLicenseNumber, transport_license_expiry_date AS TransportLicenseExpiryDate
                    FROM verification.company_drafts
                    WHERE request_id = @RequestId
                    LIMIT 1;
                    """,
                    new { RequestId = latest.Id },
                    cancellationToken: cancellationToken));
            existingDocs = await GetQueueAttachmentsAsync(
                conn, latest.Id, ["CR_FRONT", "CR_BACK", "CR_PDF", "TAX_CARD", "TRANSPORT_LICENSE"], cancellationToken);
        }
        else
        {
            current = await conn.QueryFirstOrDefaultAsync<CompanyComparableRow>(
                new CommandDefinition(
                    """
                    SELECT
                           CASE WHEN p.id IS NOT NULL THEN 'TRANSPORT_PARTNER' ELSE 'BUSINESS_SHIPPER' END AS CompanyRole,
                           c.enterprise_name AS EnterpriseName,
                           c.commercial_registration_number AS CommercialRegistrationNumber,
                           c.cr_expiry_date AS CrExpiryDate,
                           p.transport_license_number AS TransportLicenseNumber,
                           p.transport_license_expiry_date AS TransportLicenseExpiryDate
                    FROM profiles.companies c
                    JOIN profiles.identities pi ON pi.id = c.personal_identity_id
                    LEFT JOIN profiles.partners p ON p.commercial_entity_id = c.id AND p.operational_status <> 'REVOKED'
                    WHERE pi.user_id = @UserId AND c.operational_status <> 'REVOKED'
                    LIMIT 1;
                    """,
                    new { UserId = userId },
                    cancellationToken: cancellationToken));
            existingDocs = await GetApprovedAttachmentsAsync(conn, userId, "COMPANY", cancellationToken);
        }

        if (current is null ||
            !string.Equals(fields.CompanyRole, current.CompanyRole, StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(fields.EnterpriseName, current.EnterpriseName, StringComparison.Ordinal) ||
            !string.Equals(fields.CommercialRegistrationNumber, current.CommercialRegistrationNumber, StringComparison.Ordinal) ||
            fields.CrExpiryDate != DateOnly.FromDateTime(current.CrExpiryDate) ||
            !string.Equals(fields.TransportLicenseNumber, current.TransportLicenseNumber, StringComparison.Ordinal) ||
            fields.TransportLicenseExpiryDate != (current.TransportLicenseExpiryDate.HasValue ? DateOnly.FromDateTime(current.TransportLicenseExpiryDate.Value) : null))
        {
            return false;
        }

        var companyHashes = documentHashes
            .Where(kv => !IdentityDraft.RequiredPersonalIdDocumentTypes.Contains(kv.Key, StringComparer.OrdinalIgnoreCase))
            .ToDictionary(kv => kv.Key, kv => kv.Value, StringComparer.OrdinalIgnoreCase);

        return await AreDocumentsUnchangedAsync(companyHashes, existingDocs, cancellationToken);
    }

    private static Task<LatestRequestStatusRow?> GetLatestRequestStatusAsync(
        NpgsqlConnection conn,
        Guid userId,
        string requestType,
        CancellationToken cancellationToken)
    {
        var sectionType = requestType switch
        {
            "PERSONAL_ID" => "PERSONAL_ID",
            "DRIVER" => "DRIVER_LICENSE",
            "COMPANY" => "COMPANY_DOCS",
            _ => requestType
        };

        return conn.QueryFirstOrDefaultAsync<LatestRequestStatusRow>(
            new CommandDefinition(
                """
                SELECT r.id AS Id, COALESCE(rs.status, r.status) AS Status
                FROM verification.requests r
                LEFT JOIN verification.request_sections rs
                  ON rs.request_id = r.id AND rs.section_type = @SectionType
                WHERE r.user_id = @UserId
                  AND r.request_type IN ('DOSSIER', @RequestType)
                ORDER BY CASE WHEN r.request_type = 'DOSSIER' THEN 0 ELSE 1 END, r.created_at DESC
                LIMIT 1;
                """,
                new { UserId = userId, RequestType = requestType, SectionType = sectionType },
                cancellationToken: cancellationToken));
    }

    private static async Task<IReadOnlyList<StoredDocKeyRow>> GetQueueAttachmentsAsync(
        NpgsqlConnection conn,
        Guid requestId,
        string[] docTypes,
        CancellationToken cancellationToken)
        => (await conn.QueryAsync<StoredDocKeyRow>(
            new CommandDefinition(
                "SELECT document_type AS DocumentType, file_storage_key AS FileStorageKey FROM documents.attachments WHERE request_id = @RequestId AND document_type = ANY(@DocTypes);",
                new { RequestId = requestId, DocTypes = docTypes },
                cancellationToken: cancellationToken))).AsList();

    private static async Task<IReadOnlyList<StoredDocKeyRow>> GetApprovedAttachmentsAsync(
        NpgsqlConnection conn,
        Guid userId,
        string entityType,
        CancellationToken cancellationToken)
        => (await conn.QueryAsync<StoredDocKeyRow>(
            new CommandDefinition(
                "SELECT document_type AS DocumentType, file_storage_key AS FileStorageKey FROM documents.approved_attachments WHERE user_id = @UserId AND entity_type = @EntityType AND is_current = true;",
                new { UserId = userId, EntityType = entityType },
                cancellationToken: cancellationToken))).AsList();

    private static bool ArePersonalIdFieldsEqual(PersonalIdUpsertFields a, PersonalIdComparableRow b)
        => string.Equals(a.FirstName, b.FirstName, StringComparison.Ordinal) &&
           string.Equals(a.SecondName, b.SecondName, StringComparison.Ordinal) &&
           string.Equals(a.ThirdName, b.ThirdName, StringComparison.Ordinal) &&
           string.Equals(a.LastName, b.LastName, StringComparison.Ordinal) &&
           string.Equals(a.NationalityCode, b.NationalityCode, StringComparison.OrdinalIgnoreCase) &&
           string.Equals(a.IdNumber, b.IdNumber, StringComparison.Ordinal) &&
           string.Equals(a.IdIssuingAuthority, b.IdIssuingAuthority, StringComparison.Ordinal) &&
           a.IdIssueDate == DateOnly.FromDateTime(b.IdIssueDate) &&
           a.IdExpiryDate == DateOnly.FromDateTime(b.IdExpiryDate) &&
           string.Equals(a.PlaceOfBirth, b.PlaceOfBirth, StringComparison.Ordinal) &&
           a.DateOfBirth == DateOnly.FromDateTime(b.DateOfBirth);

    private async Task<bool> AreDocumentsUnchangedAsync(
        IReadOnlyDictionary<string, string> incomingHashes,
        IReadOnlyList<StoredDocKeyRow> existingDocs,
        CancellationToken cancellationToken)
    {
        if (fileStorage is null || incomingHashes.Count != existingDocs.Count)
        {
            return false;
        }

        foreach (var existing in existingDocs)
        {
            if (!incomingHashes.TryGetValue(existing.DocumentType, out var incomingHash))
            {
                return false;
            }

            await using var stream = await fileStorage.OpenReadAsync(existing.FileStorageKey, cancellationToken);
            if (stream is null)
            {
                return false;
            }

            var existingHashBytes = await SHA256.HashDataAsync(stream.Content, cancellationToken);
            if (!string.Equals(Convert.ToHexString(existingHashBytes), incomingHash, StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }
        }

        return true;
    }

    private sealed class LatestRequestStatusRow
    {
        public Guid Id { get; init; }
        public string Status { get; init; } = string.Empty;
    }

    private sealed class StoredDocKeyRow
    {
        public string DocumentType { get; init; } = string.Empty;
        public string FileStorageKey { get; init; } = string.Empty;
    }

    private sealed class PersonalIdComparableRow
    {
        public string FirstName { get; init; } = string.Empty;
        public string SecondName { get; init; } = string.Empty;
        public string ThirdName { get; init; } = string.Empty;
        public string LastName { get; init; } = string.Empty;
        public string NationalityCode { get; init; } = string.Empty;
        public string IdNumber { get; init; } = string.Empty;
        public string IdIssuingAuthority { get; init; } = string.Empty;
        public DateTime IdIssueDate { get; init; }
        public DateTime IdExpiryDate { get; init; }
        public string PlaceOfBirth { get; init; } = string.Empty;
        public DateTime DateOfBirth { get; init; }
    }

    private sealed class DriverComparableRow
    {
        public string DriverType { get; init; } = string.Empty;
        public string LicenseNumber { get; init; } = string.Empty;
        public string LicenseCategory { get; init; } = string.Empty;
        public DateTime LicenseExpiryDate { get; init; }
    }

    private sealed class CompanyComparableRow
    {
        public string CompanyRole { get; init; } = string.Empty;
        public string EnterpriseName { get; init; } = string.Empty;
        public string CommercialRegistrationNumber { get; init; } = string.Empty;
        public DateTime CrExpiryDate { get; init; }
        public string? TransportLicenseNumber { get; init; }
        public DateTime? TransportLicenseExpiryDate { get; init; }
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
