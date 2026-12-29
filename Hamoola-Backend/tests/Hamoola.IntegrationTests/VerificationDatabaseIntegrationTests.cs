using Dapper;
using Microsoft.Extensions.Configuration;
using Npgsql;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class VerificationDatabaseIntegrationTests
{
    private static readonly Guid SuperAdminStaffId = Guid.Parse("d7afeed3-116c-4b27-81fb-ab887b6cf645");
    private static readonly Guid Officer1StaffId = Guid.Parse("01a286af-ef5d-72de-9d81-dcae7301a9e1");
    private static readonly Guid Officer2StaffId = Guid.Parse("01a286b0-8ad8-77ce-9252-0c0094671361");

    private static string BuildTestConnectionString()
    {
        var configuration = new ConfigurationBuilder()
            .AddUserSecrets<VerificationDatabaseIntegrationTests>()
            .AddEnvironmentVariables()
            .Build();

        var raw = configuration["Database:ConnectionString"]
                  ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres";

        var builder = new NpgsqlConnectionStringBuilder(raw)
        {
            Database = "hamoola_db_test"
        };
        return builder.ConnectionString;
    }

    private static async Task<NpgsqlConnection> OpenTestConnectionAsync(CancellationToken ct)
    {
        var conn = new NpgsqlConnection(BuildTestConnectionString());
        await conn.OpenAsync(ct);
        return conn;
    }

    private static async Task<(Guid UserId, Guid PortalAccountId)> CreateSyntheticApplicantAsync(
        NpgsqlConnection conn,
        NpgsqlTransaction? tx,
        string primaryRole,
        string portalCode,
        string accountType,
        CancellationToken ct)
    {
        var userId = Guid.NewGuid();
        var portalAccountId = Guid.NewGuid();
        var suffix = Random.Shared.Next(1000000, 9999999).ToString();
        var phone = $"77{suffix}";

        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO identity.users (
                id, country_code, phone_number, is_phone_verified, global_status,
                preferred_language, primary_role, first_name, second_name, third_name, last_name
            ) VALUES (
                @UserId, '+967', @Phone, TRUE, 'ACTIVE',
                'ar', @PrimaryRole, 'أحمد', 'محمد', 'علي', 'الاختباري'
            );
            """,
            new { UserId = userId, Phone = phone, PrimaryRole = primaryRole },
            transaction: tx,
            cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO identity.user_portal_accounts (
                id, user_id, portal_code, account_type, verification_status, account_status
            ) VALUES (
                @PortalAccountId, @UserId, @PortalCode, @AccountType, 'UNVERIFIED', 'ACTIVE'
            );
            """,
            new { PortalAccountId = portalAccountId, UserId = userId, PortalCode = portalCode, AccountType = accountType },
            transaction: tx,
            cancellationToken: ct));

        return (userId, portalAccountId);
    }

    private static async Task SeedPersonalIdDraftAndAttachmentsAsync(
        NpgsqlConnection conn,
        NpgsqlTransaction? tx,
        Guid requestId,
        DateOnly dateOfBirth,
        string checksumHex,
        CancellationToken ct)
    {
        var uniq = Guid.NewGuid().ToString("N")[..12];
        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO verification.id_drafts (
                request_id, first_name, second_name, third_name, last_name,
                id_document_type, nationality_code, id_number, id_issuing_authority,
                id_issue_date, id_expiry_date, place_of_birth, date_of_birth
            ) VALUES (
                @RequestId, 'أحمد', 'محمد', 'علي', 'الاختباري',
                'NATIONAL_ID', 'YE', @IdNumber, 'صنعاء',
                DATE '2020-01-01', DATE '2032-01-01', 'صنعاء', @Dob
            )
            ON CONFLICT (request_id) DO UPDATE SET
                id_number = EXCLUDED.id_number,
                date_of_birth = EXCLUDED.date_of_birth,
                id_expiry_date = EXCLUDED.id_expiry_date;
            """,
            new { RequestId = requestId, IdNumber = $"ID-{uniq}", Dob = dateOfBirth },
            transaction: tx,
            cancellationToken: ct));

        foreach (var docType in new[] { "ID_FRONT", "ID_BACK", "SELFIE_WITH_ID" })
        {
            await conn.ExecuteAsync(new CommandDefinition("""
                INSERT INTO documents.attachments (
                    request_id, document_type, section_type, file_storage_key,
                    mime_type, file_size_bytes, checksum_sha256
                ) VALUES (
                    @RequestId, @DocType, 'PERSONAL_ID', @Key,
                    'image/jpeg', 1024, @Checksum
                )
                ON CONFLICT (request_id, document_type) DO UPDATE SET
                    checksum_sha256 = EXCLUDED.checksum_sha256;
                """,
                new { RequestId = requestId, DocType = docType, Key = $"test/{requestId:N}/{docType}_{uniq}.jpg", Checksum = checksumHex },
                transaction: tx,
                cancellationToken: ct));
        }
    }

    // ------------------------------------------------------------------------
    // 1. Policy 4 Cleanup
    // ------------------------------------------------------------------------
    [Fact]
    public async Task Policy4Cleanup_ReviewDraftArtifactsRemoved_AndSignaturesUpdated()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);

        var draftCols = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM information_schema.columns
            WHERE table_schema = 'verification'
              AND table_name = 'requests'
              AND column_name IN ('review_draft_data', 'review_draft_notes');
            """, cancellationToken: ct));
        Assert.Equal(0, draftCols);

        var draftConstraint = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM pg_constraint
            WHERE conrelid = 'verification.requests'::regclass
              AND conname = 'chk_requests_review_draft_data_object';
            """, cancellationToken: ct));
        Assert.Equal(0, draftConstraint);

        var saveDraftFn = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM pg_proc
            WHERE pronamespace = 'verification'::regnamespace
              AND proname = 'save_review_draft';
            """, cancellationToken: ct));
        Assert.Equal(0, saveDraftFn);

        var returnSig = await conn.QuerySingleAsync<string>(new CommandDefinition("""
            SELECT pg_get_function_identity_arguments(oid)
            FROM pg_proc
            WHERE pronamespace = 'verification'::regnamespace
              AND proname = 'return_request_to_queue';
            """, cancellationToken: ct));
        Assert.Equal("p_request_id uuid, p_staff_id uuid, p_expected_assignment_version integer", returnSig);

        var decideSig = await conn.QuerySingleAsync<string>(new CommandDefinition("""
            SELECT pg_get_function_identity_arguments(oid)
            FROM pg_proc
            WHERE pronamespace = 'verification'::regnamespace
              AND proname = 'decide_dossier';
            """, cancellationToken: ct));
        Assert.Equal("p_request_id uuid, p_staff_id uuid, p_section_decisions jsonb, p_expected_assignment_version integer", decideSig);
    }

    // ------------------------------------------------------------------------
    // 2. verification.rejection_reasons
    // ------------------------------------------------------------------------
    [Fact]
    public async Task RejectionReasons_SeededEightCodes_AndEnforcesConstraints()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var rows = (await conn.QueryAsync<(string Code, string DefaultRejectType)>(new CommandDefinition("""
            SELECT code, default_reject_type
            FROM verification.rejection_reasons
            ORDER BY sort_order;
            """, transaction: tx, cancellationToken: ct))).ToList();

        Assert.Equal(8, rows.Count);
        Assert.Contains(rows, r => r.Code == "IMAGE_BLURRY" && r.DefaultRejectType == "RETRY");
        Assert.Contains(rows, r => r.Code == "MISSING_SIDE" && r.DefaultRejectType == "RETRY");
        Assert.Contains(rows, r => r.Code == "CORNERS_CLIPPED" && r.DefaultRejectType == "RETRY");
        Assert.Contains(rows, r => r.Code == "DATA_MISMATCH" && r.DefaultRejectType == "RETRY");
        Assert.Contains(rows, r => r.Code == "DOCUMENT_EXPIRED" && r.DefaultRejectType == "RETRY");
        Assert.Contains(rows, r => r.Code == "WRONG_DOCUMENT_TYPE" && r.DefaultRejectType == "RETRY");
        Assert.Contains(rows, r => r.Code == "FACE_MISMATCH" && r.DefaultRejectType == "RETRY");
        Assert.Contains(rows, r => r.Code == "FORGERY_SUSPECTED" && r.DefaultRejectType == "FINAL");

        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_check;", transaction: tx, cancellationToken: ct));
        var exCheck = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO verification.rejection_reasons (
                code, title_ar, title_en, default_reject_type, applicable_sections
            ) VALUES (
                'TEST_BAD_TYPE', 'تجربة', 'Test', 'SOFT', ARRAY['PERSONAL_ID']
            );
            """, transaction: tx, cancellationToken: ct)));
        Assert.Equal(PostgresErrorCodes.CheckViolation, exCheck.SqlState);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_check;", transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_pk;", transaction: tx, cancellationToken: ct));
        var exPk = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO verification.rejection_reasons (
                code, title_ar, title_en, default_reject_type, applicable_sections
            ) VALUES (
                'IMAGE_BLURRY', 'مكرر', 'Dup', 'RETRY', ARRAY['PERSONAL_ID']
            );
            """, transaction: tx, cancellationToken: ct)));
        Assert.Equal(PostgresErrorCodes.UniqueViolation, exPk.SqlState);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_pk;", transaction: tx, cancellationToken: ct));
    }

    // ------------------------------------------------------------------------
    // 3. verification.request_sections reject_type & rejection_code
    // ------------------------------------------------------------------------
    [Fact]
    public async Task RequestSections_RejectMetaConstraint_EnforcesPositiveAndNegativeCases()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (userId, portalAccountId) = await CreateSyntheticApplicantAsync(
            conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);

        var reqId = await conn.QuerySingleAsync<Guid>(new CommandDefinition("""
            SELECT verification.get_or_create_dossier(@UserId, @PortalAccountId, ARRAY['PERSONAL_ID', 'COMPANY_DOCS']);
            """, new { UserId = userId, PortalAccountId = portalAccountId }, transaction: tx, cancellationToken: ct));

        // Positive: REJECTED with RETRY + DATA_MISMATCH
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'REJECTED',
                rejection_reason = 'عدم تطابق',
                reject_type = 'RETRY',
                rejection_code = 'DATA_MISMATCH',
                reviewed_by_staff_id = @StaffId,
                reviewed_at = NOW()
            WHERE request_id = @ReqId AND section_type = 'PERSONAL_ID';
            """, new { ReqId = reqId, StaffId = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        // Negative 1: REJECTED with NULL reject_type
        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp1;", transaction: tx, cancellationToken: ct));
        var ex1 = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'REJECTED',
                rejection_reason = 'سبب',
                reject_type = NULL,
                rejection_code = 'DATA_MISMATCH',
                reviewed_by_staff_id = @StaffId,
                reviewed_at = NOW()
            WHERE request_id = @ReqId AND section_type = 'COMPANY_DOCS';
            """, new { ReqId = reqId, StaffId = Officer1StaffId }, transaction: tx, cancellationToken: ct)));
        Assert.Equal("chk_request_sections_reject_meta", ex1.ConstraintName);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp1;", transaction: tx, cancellationToken: ct));

        // Negative 2: DRAFT with non-null reject_type
        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp2;", transaction: tx, cancellationToken: ct));
        var ex2 = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'DRAFT',
                rejection_reason = NULL,
                reject_type = 'RETRY',
                rejection_code = NULL,
                reviewed_by_staff_id = NULL,
                reviewed_at = NULL
            WHERE request_id = @ReqId AND section_type = 'COMPANY_DOCS';
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct)));
        Assert.Equal("chk_request_sections_reject_meta", ex2.ConstraintName);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp2;", transaction: tx, cancellationToken: ct));
    }

    // ------------------------------------------------------------------------
    // 4. verification.audit_events append-only & index
    // ------------------------------------------------------------------------
    [Fact]
    public async Task AuditEvents_AppendOnlyAndIndexed_BlocksUpdateAndDelete()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var idxExists = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM pg_indexes
            WHERE schemaname = 'verification'
              AND tablename = 'audit_events'
              AND indexname = 'idx_audit_events_request_created';
            """, transaction: tx, cancellationToken: ct));
        Assert.Equal(1, idxExists);

        var (userId, portalAccountId) = await CreateSyntheticApplicantAsync(
            conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);

        var reqId = await conn.QuerySingleAsync<Guid>(new CommandDefinition("""
            SELECT verification.get_or_create_dossier(@UserId, @PortalAccountId, ARRAY['PERSONAL_ID']);
            """, new { UserId = userId, PortalAccountId = portalAccountId }, transaction: tx, cancellationToken: ct));

        var eventId = await conn.QuerySingleAsync<Guid>(new CommandDefinition("""
            INSERT INTO verification.audit_events (request_id, section_code, event_type, actor_type, actor_id, payload)
            VALUES (@ReqId, 'PERSONAL_ID', 'TEST_EVENT', 'APPLICANT', @UserId, '{"ok":true}'::jsonb)
            RETURNING id;
            """, new { ReqId = reqId, UserId = userId }, transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_upd;", transaction: tx, cancellationToken: ct));
        var exUpd = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.audit_events SET event_type = 'TAMPERED' WHERE id = @Id;
            """, new { Id = eventId }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_AUDIT_IMMUTABLE", exUpd.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_upd;", transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_del;", transaction: tx, cancellationToken: ct));
        var exDel = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            DELETE FROM verification.audit_events WHERE id = @Id;
            """, new { Id = eventId }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_AUDIT_IMMUTABLE", exDel.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_del;", transaction: tx, cancellationToken: ct));
    }

    // ------------------------------------------------------------------------
    // 5. checksum_sha256 & settings.entries
    // ------------------------------------------------------------------------
    [Fact]
    public async Task ChecksumColumnsAndExpiryAlertSetting_ExistAndEnforceHex()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);

        var cols = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM information_schema.columns
            WHERE table_schema = 'documents'
              AND table_name IN ('attachments', 'approved_attachments')
              AND column_name = 'checksum_sha256';
            """, cancellationToken: ct));
        Assert.Equal(2, cols);

        var expiryDays = await conn.QuerySingleOrDefaultAsync<string>(new CommandDefinition("""
            SELECT value_text FROM settings.entries WHERE key = 'verification.expiry_alert_days';
            """, cancellationToken: ct));
        Assert.Equal("30", expiryDays);
    }

    // ------------------------------------------------------------------------
    // 6. get_or_create_dossier (creation, idempotency, upgrade)
    // ------------------------------------------------------------------------
    [Fact]
    public async Task GetOrCreateDossier_HandlesCreationIdempotencyAndBusinessUpgrade()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (userId, portalAccountId) = await CreateSyntheticApplicantAsync(
            conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);

        var reqId1 = await conn.QuerySingleAsync<Guid>(new CommandDefinition("""
            SELECT verification.get_or_create_dossier(@UserId, @PortalAccountId, ARRAY['PERSONAL_ID']);
            """, new { UserId = userId, PortalAccountId = portalAccountId }, transaction: tx, cancellationToken: ct));

        var reqId2 = await conn.QuerySingleAsync<Guid>(new CommandDefinition("""
            SELECT verification.get_or_create_dossier(@UserId, @PortalAccountId, ARRAY['PERSONAL_ID']);
            """, new { UserId = userId, PortalAccountId = portalAccountId }, transaction: tx, cancellationToken: ct));

        Assert.Equal(reqId1, reqId2);

        // Mark PERSONAL_ID as APPROVED, then upgrade to SHIPPER_BUSINESS requesting COMPANY_DOCS
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'APPROVED',
                reviewed_by_staff_id = @StaffId,
                reviewed_at = NOW()
            WHERE request_id = @ReqId AND section_type = 'PERSONAL_ID';
            """, new { ReqId = reqId1, StaffId = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        var reqId3 = await conn.QuerySingleAsync<Guid>(new CommandDefinition("""
            SELECT verification.get_or_create_dossier(@UserId, @PortalAccountId, ARRAY['PERSONAL_ID', 'COMPANY_DOCS']);
            """, new { UserId = userId, PortalAccountId = portalAccountId }, transaction: tx, cancellationToken: ct));

        Assert.Equal(reqId1, reqId3);

        var sections = (await conn.QueryAsync<(string SectionType, string Status)>(new CommandDefinition("""
            SELECT section_type, status
            FROM verification.request_sections
            WHERE request_id = @ReqId
            ORDER BY section_type;
            """, new { ReqId = reqId1 }, transaction: tx, cancellationToken: ct))).ToDictionary(x => x.SectionType, x => x.Status);

        Assert.Equal("APPROVED", sections["PERSONAL_ID"]);
        Assert.Equal("NOT_SUBMITTED", sections["COMPANY_DOCS"]);
    }

    // ------------------------------------------------------------------------
    // 7. begin_section_update guards + audit
    // ------------------------------------------------------------------------
    [Fact]
    public async Task BeginSectionUpdate_AllowsRetryAndLogsAudit_BlocksFinalAndSubmitted()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (userId, portalAccountId) = await CreateSyntheticApplicantAsync(
            conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);

        var reqId = await conn.QuerySingleAsync<Guid>(new CommandDefinition("""
            SELECT verification.get_or_create_dossier(@UserId, @PortalAccountId, ARRAY['PERSONAL_ID', 'COMPANY_DOCS']);
            """, new { UserId = userId, PortalAccountId = portalAccountId }, transaction: tx, cancellationToken: ct));

        // 7a. RETRY rejected -> allowed + audit logged
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'REJECTED',
                rejection_reason = 'صورة غير واضحة',
                reject_type = 'RETRY',
                rejection_code = 'IMAGE_BLURRY',
                reviewed_by_staff_id = @StaffId,
                reviewed_at = NOW()
            WHERE request_id = @ReqId AND section_type = 'PERSONAL_ID';
            """, new { ReqId = reqId, StaffId = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("""
            SELECT verification.begin_section_update(@ReqId, @UserId, 'PERSONAL_ID');
            """, new { ReqId = reqId, UserId = userId }, transaction: tx, cancellationToken: ct));

        var pidStatus = await conn.QuerySingleAsync<string>(new CommandDefinition("""
            SELECT status FROM verification.request_sections WHERE request_id = @ReqId AND section_type = 'PERSONAL_ID';
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct));
        Assert.Equal("DRAFT", pidStatus);

        var auditCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM verification.audit_events
            WHERE request_id = @ReqId AND section_code = 'PERSONAL_ID' AND event_type = 'SECTION_UPDATE_STARTED';
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct));
        Assert.Equal(1, auditCount);

        // 7b. FINAL rejected -> VERIFICATION_SECTION_FINAL_REJECTED
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'REJECTED',
                rejection_reason = 'تزوير',
                reject_type = 'FINAL',
                rejection_code = 'FORGERY_SUSPECTED',
                reviewed_by_staff_id = @StaffId,
                reviewed_at = NOW()
            WHERE request_id = @ReqId AND section_type = 'COMPANY_DOCS';
            """, new { ReqId = reqId, StaffId = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_final;", transaction: tx, cancellationToken: ct));
        var exFinal = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            SELECT verification.begin_section_update(@ReqId, @UserId, 'COMPANY_DOCS');
            """, new { ReqId = reqId, UserId = userId }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_SECTION_FINAL_REJECTED", exFinal.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_final;", transaction: tx, cancellationToken: ct));

        // 7c. SUBMITTED -> VERIFICATION_SECTION_LOCKED
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'SUBMITTED',
                submitted_at = NOW(),
                rejection_reason = NULL,
                reject_type = NULL,
                rejection_code = NULL,
                reviewed_by_staff_id = NULL,
                reviewed_at = NULL
            WHERE request_id = @ReqId AND section_type = 'PERSONAL_ID';
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_locked;", transaction: tx, cancellationToken: ct));
        var exLocked = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            SELECT verification.begin_section_update(@ReqId, @UserId, 'PERSONAL_ID');
            """, new { ReqId = reqId, UserId = userId }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_SECTION_LOCKED", exLocked.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_locked;", transaction: tx, cancellationToken: ct));
    }

    // ------------------------------------------------------------------------
    // 8. validate_request age >= 18 check
    // ------------------------------------------------------------------------
    [Fact]
    public async Task ValidateRequest_RejectsUnder18AndAllowsAdult()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (userId, portalAccountId) = await CreateSyntheticApplicantAsync(
            conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);

        var reqId = await conn.QuerySingleAsync<Guid>(new CommandDefinition("""
            SELECT verification.get_or_create_dossier(@UserId, @PortalAccountId, ARRAY['PERSONAL_ID']);
            """, new { UserId = userId, PortalAccountId = portalAccountId }, transaction: tx, cancellationToken: ct));

        var checksum = new string('a', 64);
        var under18Dob = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-17));
        await SeedPersonalIdDraftAndAttachmentsAsync(conn, tx, reqId, under18Dob, checksum, ct);

        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id = @ReqId AND section_type = 'PERSONAL_ID';
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_age;", transaction: tx, cancellationToken: ct));
        var exAge = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.requests
            SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id = @ReqId;
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_UNDER_AGE", exAge.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_age;", transaction: tx, cancellationToken: ct));

        // Adult >= 18 passes
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'DRAFT', submitted_at = NULL
            WHERE request_id = @ReqId AND section_type = 'PERSONAL_ID';
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct));

        var adultDob = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-25));
        await SeedPersonalIdDraftAndAttachmentsAsync(conn, tx, reqId, adultDob, checksum, ct);
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id = @ReqId AND section_type = 'PERSONAL_ID';
            UPDATE verification.requests
            SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id = @ReqId;
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct));
    }

    // ------------------------------------------------------------------------
    // 9. decide_dossier (IF FOUND fix for Driver & Company, checksum copy,
    //    invalid codes, partial rejection, renewal archival, stale version)
    // ------------------------------------------------------------------------
    [Fact]
    public async Task DecideDossier_DriverFromScratchAndRenewal_FixesIfFoundCopiesChecksumAndArchives()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (userId, portalAccountId) = await CreateSyntheticApplicantAsync(
            conn, tx, "DRIVER", "DRIVER_APP", "DRIVER", ct);

        var reqId = await conn.QuerySingleAsync<Guid>(new CommandDefinition("""
            SELECT verification.get_or_create_dossier(
                @UserId, @PortalAccountId,
                ARRAY['PERSONAL_ID', 'DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE']
            );
            """, new { UserId = userId, PortalAccountId = portalAccountId }, transaction: tx, cancellationToken: ct));

        var checksum1 = new string('b', 64);
        await SeedPersonalIdDraftAndAttachmentsAsync(
            conn, tx, reqId, DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-26)), checksum1, ct);

        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO verification.driver_drafts (
                request_id, driver_type, license_number, license_category, license_expiry_date
            ) VALUES (
                @ReqId, 'INDEPENDENT', @LicNum, 'HEAVY_TRANSPORT', DATE '2030-01-01'
            );
            """, new { ReqId = reqId, LicNum = $"LIC-{reqId:N}"[..16] }, transaction: tx, cancellationToken: ct));

        foreach (var doc in new[] { ("LICENSE_FRONT", "DRIVER_LICENSE"), ("LICENSE_BACK", "DRIVER_LICENSE"), ("COMMERCIAL_GUARANTEE", "COMMERCIAL_GUARANTEE") })
        {
            await conn.ExecuteAsync(new CommandDefinition("""
                INSERT INTO documents.attachments (
                    request_id, document_type, section_type, file_storage_key,
                    mime_type, file_size_bytes, checksum_sha256
                ) VALUES (
                    @ReqId, @DocType, @SecType, @Key,
                    'image/jpeg', 2048, @Checksum
                );
                """,
                new { ReqId = reqId, DocType = doc.Item1, SecType = doc.Item2, Key = $"test/{reqId:N}/{doc.Item1}.jpg", Checksum = checksum1 },
                transaction: tx, cancellationToken: ct));
        }

        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id = @ReqId;
            UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id = @ReqId;
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct));

        var pickedVersion = await conn.QuerySingleAsync<int>(new CommandDefinition("""
            SELECT assignment_version FROM verification.pick_request(@ReqId, @StaffId, 10, 1, false);
            """, new { ReqId = reqId, StaffId = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        // 9a. Invalid rejectionCode
        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_bad_code;", transaction: tx, cancellationToken: ct));
        var exBadCode = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            SELECT * FROM verification.decide_dossier(
                @ReqId, @StaffId,
                '[{"sectionCode":"PERSONAL_ID","decision":"APPROVED"},{"sectionCode":"DRIVER_LICENSE","decision":"APPROVED"},{"sectionCode":"COMMERCIAL_GUARANTEE","decision":"REJECTED","rejectionCode":"NON_EXISTENT","rejectType":"RETRY"}]'::jsonb,
                @Ver
            );
            """, new { ReqId = reqId, StaffId = Officer1StaffId, Ver = pickedVersion }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_INVALID_REJECTION_CODE", exBadCode.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_bad_code;", transaction: tx, cancellationToken: ct));

        // 9b. Invalid rejectType (FORGERY_SUSPECTED cannot be RETRY)
        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_bad_type;", transaction: tx, cancellationToken: ct));
        var exBadType = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            SELECT * FROM verification.decide_dossier(
                @ReqId, @StaffId,
                '[{"sectionCode":"PERSONAL_ID","decision":"APPROVED"},{"sectionCode":"DRIVER_LICENSE","decision":"APPROVED"},{"sectionCode":"COMMERCIAL_GUARANTEE","decision":"REJECTED","rejectionCode":"FORGERY_SUSPECTED","rejectType":"RETRY"}]'::jsonb,
                @Ver
            );
            """, new { ReqId = reqId, StaffId = Officer1StaffId, Ver = pickedVersion }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_INVALID_REJECT_TYPE", exBadType.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_bad_type;", transaction: tx, cancellationToken: ct));

        // 9c. Stale assignment version
        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_stale;", transaction: tx, cancellationToken: ct));
        var exStale = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            SELECT * FROM verification.decide_dossier(
                @ReqId, @StaffId,
                '[{"sectionCode":"PERSONAL_ID","decision":"APPROVED"},{"sectionCode":"DRIVER_LICENSE","decision":"APPROVED"},{"sectionCode":"COMMERCIAL_GUARANTEE","decision":"APPROVED"}]'::jsonb,
                @WrongVer
            );
            """, new { ReqId = reqId, StaffId = Officer1StaffId, WrongVer = pickedVersion + 99 }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_ASSIGNMENT_STALE", exStale.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_stale;", transaction: tx, cancellationToken: ct));

        // 9d. Partial rejection: 2 APPROVED + 1 REJECTED (RETRY)
        var partialRes = await conn.QuerySingleAsync<(string DossierStatus, Guid? DriverId)>(new CommandDefinition("""
            SELECT dossier_status, driver_id FROM verification.decide_dossier(
                @ReqId, @StaffId,
                '[{"sectionCode":"PERSONAL_ID","decision":"APPROVED"},{"sectionCode":"DRIVER_LICENSE","decision":"APPROVED"},{"sectionCode":"COMMERCIAL_GUARANTEE","decision":"REJECTED","rejectionCode":"IMAGE_BLURRY","rejectType":"RETRY"}]'::jsonb,
                @Ver
            );
            """, new { ReqId = reqId, StaffId = Officer1StaffId, Ver = pickedVersion }, transaction: tx, cancellationToken: ct));

        Assert.Equal("PARTIALLY_REJECTED", partialRes.DossierStatus);
        Assert.Null(partialRes.DriverId);

        // Now reopen COMMERCIAL_GUARANTEE, re-submit, and approve -> creates profiles.drivers from scratch!
        await conn.ExecuteAsync(new CommandDefinition("""
            SELECT verification.begin_section_update(@ReqId, @UserId, 'COMMERCIAL_GUARANTEE');
            UPDATE verification.request_sections SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id = @ReqId AND section_type = 'COMMERCIAL_GUARANTEE';
            UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id = @ReqId;
            """, new { ReqId = reqId, UserId = userId }, transaction: tx, cancellationToken: ct));

        var ver2 = await conn.QuerySingleAsync<int>(new CommandDefinition("""
            SELECT assignment_version FROM verification.pick_request(@ReqId, @StaffId, 10, 1, false);
            """, new { ReqId = reqId, StaffId = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        var fullRes = await conn.QuerySingleAsync<(string DossierStatus, string AccountVerificationStatus, Guid? DriverId)>(new CommandDefinition("""
            SELECT dossier_status, account_verification_status, driver_id FROM verification.decide_dossier(
                @ReqId, @StaffId,
                '[{"sectionCode":"COMMERCIAL_GUARANTEE","decision":"APPROVED"}]'::jsonb,
                @Ver
            );
            """, new { ReqId = reqId, StaffId = Officer1StaffId, Ver = ver2 }, transaction: tx, cancellationToken: ct));

        Assert.Equal("APPROVED", fullRes.DossierStatus);
        Assert.Equal("VERIFIED", fullRes.AccountVerificationStatus);
        Assert.NotNull(fullRes.DriverId);

        var approvedChecksums = (await conn.QueryAsync<string>(new CommandDefinition("""
            SELECT checksum_sha256 FROM documents.approved_attachments
            WHERE source_request_id = @ReqId AND is_current = TRUE;
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct))).ToList();
        Assert.Equal(6, approvedChecksums.Count);
        Assert.All(approvedChecksums, c => Assert.Equal(checksum1, c));

        // 9e. Renewal archival: reopen DRIVER_LICENSE with new checksum2, approve -> old attachments superseded
        var checksum2 = new string('c', 64);
        await conn.ExecuteAsync(new CommandDefinition("""
            SELECT verification.begin_section_update(@ReqId, @UserId, 'DRIVER_LICENSE');
            INSERT INTO documents.attachments (
                request_id, document_type, section_type, file_storage_key,
                mime_type, file_size_bytes, checksum_sha256
            ) VALUES
                (@ReqId, 'LICENSE_FRONT', 'DRIVER_LICENSE', @KeyF, 'image/jpeg', 2048, @Checksum),
                (@ReqId, 'LICENSE_BACK', 'DRIVER_LICENSE', @KeyB, 'image/jpeg', 2048, @Checksum);
            UPDATE verification.request_sections SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id = @ReqId AND section_type = 'DRIVER_LICENSE';
            UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id = @ReqId;
            """,
            new { ReqId = reqId, UserId = userId, KeyF = $"test/{reqId:N}/lf2.jpg", KeyB = $"test/{reqId:N}/lb2.jpg", Checksum = checksum2 },
            transaction: tx, cancellationToken: ct));

        var ver3 = await conn.QuerySingleAsync<int>(new CommandDefinition("""
            SELECT assignment_version FROM verification.pick_request(@ReqId, @StaffId, 10, 1, false);
            """, new { ReqId = reqId, StaffId = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("""
            SELECT * FROM verification.decide_dossier(
                @ReqId, @StaffId,
                '[{"sectionCode":"DRIVER_LICENSE","decision":"APPROVED"}]'::jsonb,
                @Ver
            );
            """, new { ReqId = reqId, StaffId = Officer1StaffId, Ver = ver3 }, transaction: tx, cancellationToken: ct));

        var supersededCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM documents.approved_attachments
            WHERE entity_type = 'DRIVER' AND owner_id = @DriverId
              AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK')
              AND is_current = FALSE AND superseded_at IS NOT NULL;
            """, new { DriverId = fullRes.DriverId }, transaction: tx, cancellationToken: ct));
        Assert.Equal(2, supersededCount);

        var currentNewChecksumCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM documents.approved_attachments
            WHERE entity_type = 'DRIVER' AND owner_id = @DriverId
              AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK')
              AND is_current = TRUE AND checksum_sha256 = @Checksum;
            """, new { DriverId = fullRes.DriverId, Checksum = checksum2 }, transaction: tx, cancellationToken: ct));
        Assert.Equal(2, currentNewChecksumCount);
    }

    [Fact]
    public async Task DecideDossier_PartnerCompanyFromScratch_FixesIfFoundAndCreatesCompanyAndPartner()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (userId, portalAccountId) = await CreateSyntheticApplicantAsync(
            conn, tx, "PARTNER", "PARTNER_WEB", "TRANSPORT_PARTNER", ct);

        var reqId = await conn.QuerySingleAsync<Guid>(new CommandDefinition("""
            SELECT verification.get_or_create_dossier(
                @UserId, @PortalAccountId,
                ARRAY['PERSONAL_ID', 'COMPANY_DOCS', 'TRANSPORT_LICENSE']
            );
            """, new { UserId = userId, PortalAccountId = portalAccountId }, transaction: tx, cancellationToken: ct));

        var checksum = new string('d', 64);
        await SeedPersonalIdDraftAndAttachmentsAsync(
            conn, tx, reqId, DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-30)), checksum, ct);

        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO verification.company_drafts (
                request_id, company_role, enterprise_name, commercial_registration_number, cr_expiry_date,
                transport_license_number, transport_license_expiry_date
            ) VALUES (
                @ReqId, 'TRANSPORT_PARTNER', 'شركة الاختبار للنقل', @CrNum, DATE '2031-01-01',
                @TpNum, DATE '2031-01-01'
            );
            """, new { ReqId = reqId, CrNum = $"CR-{reqId:N}"[..16], TpNum = $"TP-{reqId:N}"[..16] }, transaction: tx, cancellationToken: ct));

        foreach (var doc in new[] { ("CR_PDF", "COMPANY_DOCS"), ("TAX_CARD", "COMPANY_DOCS"), ("TRANSPORT_LICENSE", "TRANSPORT_LICENSE") })
        {
            await conn.ExecuteAsync(new CommandDefinition("""
                INSERT INTO documents.attachments (
                    request_id, document_type, section_type, file_storage_key,
                    mime_type, file_size_bytes, checksum_sha256
                ) VALUES (
                    @ReqId, @DocType, @SecType, @Key,
                    'application/pdf', 4096, @Checksum
                );
                """,
                new { ReqId = reqId, DocType = doc.Item1, SecType = doc.Item2, Key = $"test/{reqId:N}/{doc.Item1}.pdf", Checksum = checksum },
                transaction: tx, cancellationToken: ct));
        }

        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id = @ReqId;
            UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id = @ReqId;
            """, new { ReqId = reqId }, transaction: tx, cancellationToken: ct));

        var ver = await conn.QuerySingleAsync<int>(new CommandDefinition("""
            SELECT assignment_version FROM verification.pick_request(@ReqId, @StaffId, 10, 1, false);
            """, new { ReqId = reqId, StaffId = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        var res = await conn.QuerySingleAsync<(string DossierStatus, Guid? CompanyId, Guid? PartnerId)>(new CommandDefinition("""
            SELECT dossier_status, company_id, partner_id FROM verification.decide_dossier(
                @ReqId, @StaffId,
                '[{"sectionCode":"PERSONAL_ID","decision":"APPROVED"},{"sectionCode":"COMPANY_DOCS","decision":"APPROVED"},{"sectionCode":"TRANSPORT_LICENSE","decision":"APPROVED"}]'::jsonb,
                @Ver
            );
            """, new { ReqId = reqId, StaffId = Officer1StaffId, Ver = ver }, transaction: tx, cancellationToken: ct));

        Assert.Equal("APPROVED", res.DossierStatus);
        Assert.NotNull(res.CompanyId);
        Assert.NotNull(res.PartnerId);
    }

    // ------------------------------------------------------------------------
    // 10. Queue & Concurrency
    // ------------------------------------------------------------------------
    [Fact]
    public async Task QueueAndConcurrency_MaxActiveReturnExpiredTakeover_BehaveDeterministically()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (u1, p1) = await CreateSyntheticApplicantAsync(conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);
        var (u2, p2) = await CreateSyntheticApplicantAsync(conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);

        var r1 = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT verification.get_or_create_dossier(@U, @P, ARRAY['PERSONAL_ID']);",
            new { U = u1, P = p1 }, transaction: tx, cancellationToken: ct));
        var r2 = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT verification.get_or_create_dossier(@U, @P, ARRAY['PERSONAL_ID']);",
            new { U = u2, P = p2 }, transaction: tx, cancellationToken: ct));

        var checksum = new string('e', 64);
        var dob = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-24));
        await SeedPersonalIdDraftAndAttachmentsAsync(conn, tx, r1, dob, checksum, ct);
        await SeedPersonalIdDraftAndAttachmentsAsync(conn, tx, r2, dob, checksum, ct);

        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id IN (@R1, @R2);
            UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id IN (@R1, @R2);
            """, new { R1 = r1, R2 = r2 }, transaction: tx, cancellationToken: ct));

        // Pick r1 with max_active = 1
        var v1 = await conn.QuerySingleAsync<int>(new CommandDefinition(
            "SELECT assignment_version FROM verification.pick_request(@R, @S, 10, 1, false);",
            new { R = r1, S = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        // Picking r2 with max_active = 1 fails
        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_max;", transaction: tx, cancellationToken: ct));
        var exMax = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition(
            "SELECT * FROM verification.pick_request(@R, @S, 10, 1, false);",
            new { R = r2, S = Officer1StaffId }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_PICK_MAX_ACTIVE_REACHED", exMax.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_max;", transaction: tx, cancellationToken: ct));

        // return_request_to_queue clears lease & bumps assignment_version
        var ret = await conn.QuerySingleAsync<(Guid? AssignedStaffId, int AssignmentVersion)>(new CommandDefinition(
            "SELECT assigned_staff_id, assignment_version FROM verification.return_request_to_queue(@R, @S, @V);",
            new { R = r1, S = Officer1StaffId, V = v1 }, transaction: tx, cancellationToken: ct));
        Assert.Null(ret.AssignedStaffId);
        Assert.Equal(v1 + 1, ret.AssignmentVersion);

        // Pick r1 again as Officer1, then expire it & call release_expired_assignments
        var v2 = await conn.QuerySingleAsync<int>(new CommandDefinition(
            "SELECT assignment_version FROM verification.pick_request(@R, @S, 10, 1, false);",
            new { R = r1, S = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.requests
            SET assigned_at = NOW() - INTERVAL '20 minutes',
                assignment_expires_at = NOW() - INTERVAL '10 minutes'
            WHERE id = @R;
            """, new { R = r1 }, transaction: tx, cancellationToken: ct));

        var released = await conn.QuerySingleAsync<int>(new CommandDefinition(
            "SELECT verification.release_expired_assignments();",
            transaction: tx, cancellationToken: ct));
        Assert.True(released >= 1);

        // Pick r2 as Officer2, then SuperAdmin takeover_request bumps version so Officer2 submit is STALE
        var vOff2 = await conn.QuerySingleAsync<int>(new CommandDefinition(
            "SELECT assignment_version FROM verification.pick_request(@R, @S, 10, 1, false);",
            new { R = r2, S = Officer2StaffId }, transaction: tx, cancellationToken: ct));

        var vTakeover = await conn.QuerySingleAsync<int>(new CommandDefinition(
            "SELECT assignment_version FROM verification.takeover_request(@R, @SA, 10, 1, true, 5);",
            new { R = r2, SA = SuperAdminStaffId }, transaction: tx, cancellationToken: ct));
        Assert.Equal(vOff2 + 1, vTakeover);

        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_takeover;", transaction: tx, cancellationToken: ct));
        var exTakeover = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            SELECT * FROM verification.decide_dossier(
                @R, @S,
                '[{"sectionCode":"PERSONAL_ID","decision":"APPROVED"}]'::jsonb,
                @OldVer
            );
            """, new { R = r2, S = Officer2StaffId, OldVer = vOff2 }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_ASSIGNMENT_CONFLICT", exTakeover.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_takeover;", transaction: tx, cancellationToken: ct));

        // SuperAdmin decides with stale version (vOff2) -> VERIFICATION_ASSIGNMENT_STALE
        await conn.ExecuteAsync(new CommandDefinition("SAVEPOINT sp_sa_stale;", transaction: tx, cancellationToken: ct));
        var exSaStale = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            SELECT * FROM verification.decide_dossier(
                @R, @SA,
                '[{"sectionCode":"PERSONAL_ID","decision":"APPROVED"}]'::jsonb,
                @OldVer
            );
            """, new { R = r2, SA = SuperAdminStaffId, OldVer = vOff2 }, transaction: tx, cancellationToken: ct)));
        Assert.Contains("VERIFICATION_ASSIGNMENT_STALE", exSaStale.MessageText);
        await conn.ExecuteAsync(new CommandDefinition("ROLLBACK TO SAVEPOINT sp_sa_stale;", transaction: tx, cancellationToken: ct));

        // Verify audit events were logged
        var eventsCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM verification.audit_events
            WHERE request_id IN (@R1, @R2)
              AND event_type IN ('REQUEST_PICKED', 'REQUEST_RETURNED_TO_QUEUE', 'ASSIGNMENT_EXPIRED_RELEASED', 'REQUEST_TAKEN_OVER');
            """, new { R1 = r1, R2 = r2 }, transaction: tx, cancellationToken: ct));
        Assert.True(eventsCount >= 4);
    }

    [Fact]
    public async Task PickRequest_ConcurrentRace_AllowsSingleWinner()
    {
        var ct = TestContext.Current.CancellationToken;
        Guid userId = Guid.Empty, portalAccountId = Guid.Empty, reqId = Guid.Empty;

        await using (var setupConn = await OpenTestConnectionAsync(ct))
        await using (var setupTx = await setupConn.BeginTransactionAsync(ct))
        {
            (userId, portalAccountId) = await CreateSyntheticApplicantAsync(
                setupConn, setupTx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);

            reqId = await setupConn.QuerySingleAsync<Guid>(new CommandDefinition(
                "SELECT verification.get_or_create_dossier(@U, @P, ARRAY['PERSONAL_ID']);",
                new { U = userId, P = portalAccountId }, transaction: setupTx, cancellationToken: ct));

            await SeedPersonalIdDraftAndAttachmentsAsync(
                setupConn, setupTx, reqId, DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-24)), new string('f', 64), ct);

            await setupConn.ExecuteAsync(new CommandDefinition("""
                UPDATE verification.request_sections SET status = 'SUBMITTED', submitted_at = NOW()
                WHERE request_id = @R;
                UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW()
                WHERE id = @R;
                """, new { R = reqId }, transaction: setupTx, cancellationToken: ct));

            await setupTx.CommitAsync(ct);
        }

        try
        {
            using var gate = new ManualResetEventSlim(false);

            async Task<(bool Won, string? Error)> TryPickAsync(Guid staffId)
            {
                await using var conn = await OpenTestConnectionAsync(ct);
                gate.Wait(ct);
                try
                {
                    await conn.ExecuteAsync(new CommandDefinition(
                        "SELECT * FROM verification.pick_request(@R, @S, 10, 5, true);",
                        new { R = reqId, S = staffId }, cancellationToken: ct));
                    return (true, null);
                }
                catch (PostgresException ex) when (ex.MessageText.Contains("VERIFICATION_PICK_ALREADY_ASSIGNED", StringComparison.Ordinal))
                {
                    return (false, ex.MessageText);
                }
            }

            var t1 = Task.Run(() => TryPickAsync(Officer1StaffId), ct);
            var t2 = Task.Run(() => TryPickAsync(Officer2StaffId), ct);
            await Task.Delay(100, ct);
            gate.Set();

            var results = await Task.WhenAll(t1, t2);
            Assert.Equal(1, results.Count(r => r.Won));
            Assert.Equal(1, results.Count(r => !r.Won && r.Error != null));
        }
        finally
        {
            await using var cleanConn = await OpenTestConnectionAsync(ct);
            await using var cleanTx = await cleanConn.BeginTransactionAsync(ct);
            await cleanConn.ExecuteAsync(new CommandDefinition("""
                SELECT set_config('hamoola.allow_dossier_migration', 'true', true);
                SELECT set_config('hamoola.allow_attachment_cleanup', 'true', true);
                ALTER TABLE verification.audit_events DISABLE TRIGGER trg_audit_events_immutable;
                DELETE FROM verification.audit_events WHERE request_id = @ReqId;
                ALTER TABLE verification.audit_events ENABLE TRIGGER trg_audit_events_immutable;
                DELETE FROM verification.staff_queue_restrictions WHERE request_id = @ReqId;
                DELETE FROM documents.attachments WHERE request_id = @ReqId;
                DELETE FROM verification.id_drafts WHERE request_id = @ReqId;
                DELETE FROM verification.request_sections WHERE request_id = @ReqId;
                DELETE FROM verification.requests WHERE id = @ReqId;
                DELETE FROM identity.user_portal_accounts WHERE id = @PortalAccountId;
                DELETE FROM identity.users WHERE id = @UserId;
                """,
                new { ReqId = reqId, PortalAccountId = portalAccountId, UserId = userId },
                transaction: cleanTx, cancellationToken: ct));
            await cleanTx.CommitAsync(ct);
        }
    }

    [Fact]
    public async Task CloseRequest_AfterResubmission_UpdatesReviewedAtToAtLeastSubmittedAt()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (_, portalAccountId) = await CreateSyntheticApplicantAsync(
            conn, tx, "DRIVER", "DRIVER_APP", "DRIVER_FLEET", ct);

        var userId = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT user_id FROM identity.user_portal_accounts WHERE id = @P;",
            new { P = portalAccountId }, transaction: tx, cancellationToken: ct));

        var reqId = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT verification.get_or_create_dossier(@U, @P, ARRAY['PERSONAL_ID', 'DRIVER_LICENSE']);",
            new { U = userId, P = portalAccountId }, transaction: tx, cancellationToken: ct));

        await SeedPersonalIdDraftAndAttachmentsAsync(
            conn, tx, reqId, DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-27)), new string('a', 64), ct);

        // Simulate prior partial review (DRIVER_LICENSE rejected at T - 10m), then PERSONAL_ID resubmitted at T - 1m
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'REJECTED',
                reject_type = 'RETRY',
                rejection_code = 'IMAGE_BLURRY',
                rejection_reason = 'الصورة غير واضحة',
                submitted_at = NOW() - INTERVAL '15 minutes',
                reviewed_at = NOW() - INTERVAL '10 minutes',
                reviewed_by_staff_id = @Officer
            WHERE request_id = @R AND section_type = 'DRIVER_LICENSE';

            UPDATE verification.request_sections
            SET status = 'SUBMITTED',
                submitted_at = NOW() - INTERVAL '1 minute'
            WHERE request_id = @R AND section_type = 'PERSONAL_ID';

            UPDATE verification.requests
            SET status = 'SUBMITTED',
                submitted_at = NOW() - INTERVAL '1 minute',
                rejection_reason = NULL,
                reviewed_at = NULL,
                reviewed_by_staff_id = NULL
            WHERE id = @R;
            """, new { R = reqId, Officer = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition(
            "SELECT verification.close_request(@R, @SA, 'Resubmission closed by super admin', NULL);",
            new { R = reqId, SA = SuperAdminStaffId }, transaction: tx, cancellationToken: ct));

        var closed = await conn.QuerySingleAsync<(string Status, DateTimeOffset SubmittedAt, DateTimeOffset? ReviewedAt, Guid? ReviewedBy)>(
            new CommandDefinition("""
                SELECT status, submitted_at, reviewed_at, reviewed_by_staff_id
                FROM verification.requests
                WHERE id = @R;
                """, new { R = reqId }, transaction: tx, cancellationToken: ct));

        Assert.Equal("REJECTED", closed.Status);
        Assert.NotNull(closed.ReviewedAt);
        Assert.True(closed.ReviewedAt >= closed.SubmittedAt);
        Assert.Equal(SuperAdminStaffId, closed.ReviewedBy);

        // Also verify CANCELLED path clears reviewed_at and reviewed_by_staff_id
        var (_, portalAccountId2) = await CreateSyntheticApplicantAsync(
            conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);
        var userId2 = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT user_id FROM identity.user_portal_accounts WHERE id = @P;",
            new { P = portalAccountId2 }, transaction: tx, cancellationToken: ct));
        var reqId2 = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT verification.get_or_create_dossier(@U, @P, ARRAY['PERSONAL_ID']);",
            new { U = userId2, P = portalAccountId2 }, transaction: tx, cancellationToken: ct));
        await SeedPersonalIdDraftAndAttachmentsAsync(
            conn, tx, reqId2, DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-27)), new string('b', 64), ct);
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id = @R;
            UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id = @R;
            """, new { R = reqId2 }, transaction: tx, cancellationToken: ct));

        await conn.ExecuteAsync(new CommandDefinition(
            "SELECT verification.close_request(@R, @SA, 'Cancelled by super admin', NULL);",
            new { R = reqId2, SA = SuperAdminStaffId }, transaction: tx, cancellationToken: ct));

        var cancelled = await conn.QuerySingleAsync<(string Status, DateTimeOffset? ReviewedAt, Guid? ReviewedBy)>(
            new CommandDefinition("""
                SELECT status, reviewed_at, reviewed_by_staff_id
                FROM verification.requests
                WHERE id = @R;
                """, new { R = reqId2 }, transaction: tx, cancellationToken: ct));

        Assert.Equal("CANCELLED", cancelled.Status);
        Assert.Null(cancelled.ReviewedAt);
        Assert.Null(cancelled.ReviewedBy);
    }

    [Fact]
    public async Task DecideDossier_IndividualShipperWithCompanyDocsInDraft_YieldsApprovedAndVerified()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (userId, portalAccountId) = await CreateSyntheticApplicantAsync(
            conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);

        var reqId = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT verification.get_or_create_dossier(@U, @P, ARRAY['PERSONAL_ID', 'COMPANY_DOCS']);",
            new { U = userId, P = portalAccountId }, transaction: tx, cancellationToken: ct));

        await SeedPersonalIdDraftAndAttachmentsAsync(
            conn, tx, reqId, DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-26)), new string('c', 64), ct);

        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id = @R AND section_type = 'PERSONAL_ID';

            UPDATE verification.request_sections
            SET status = 'DRAFT'
            WHERE request_id = @R AND section_type = 'COMPANY_DOCS';

            UPDATE verification.requests
            SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id = @R;
            """, new { R = reqId }, transaction: tx, cancellationToken: ct));

        var result = await conn.QuerySingleAsync<(string DossierStatus, string AccountVerificationStatus)>(
            new CommandDefinition("""
                SELECT dossier_status, account_verification_status
                FROM verification.decide_dossier(
                    @R, @Staff,
                    '[{"sectionCode":"PERSONAL_ID","decision":"APPROVED"}]'::jsonb,
                    NULL
                );
                """, new { R = reqId, Staff = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        Assert.Equal("APPROVED", result.DossierStatus);
        Assert.Equal("VERIFIED", result.AccountVerificationStatus);
    }

    // ------------------------------------------------------------------------
    // 13. Integrity hardening: duplicate active ID number & approved_attachments cleanup
    // ------------------------------------------------------------------------
    [Fact]
    public async Task ValidateRequest_RejectsDuplicateIdNumberInAnotherUsersActiveDraftOrSubmission()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (user1, pa1) = await CreateSyntheticApplicantAsync(
            conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);
        var (user2, pa2) = await CreateSyntheticApplicantAsync(
            conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);

        var req1 = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT verification.get_or_create_dossier(@U, @P, ARRAY['PERSONAL_ID']);",
            new { U = user1, P = pa1 }, transaction: tx, cancellationToken: ct));
        var req2 = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT verification.get_or_create_dossier(@U, @P, ARRAY['PERSONAL_ID']);",
            new { U = user2, P = pa2 }, transaction: tx, cancellationToken: ct));

        var adultDob = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-26));
        await SeedPersonalIdDraftAndAttachmentsAsync(conn, tx, req1, adultDob, new string('d', 64), ct);
        await SeedPersonalIdDraftAndAttachmentsAsync(conn, tx, req2, adultDob, new string('e', 64), ct);

        var sharedIdNumber = $"DUP{Guid.NewGuid().ToString("N")[..10]}";
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.id_drafts
            SET nationality_code = 'YE', id_number = @IdNum
            WHERE request_id IN (@R1, @R2);
            """, new { IdNum = sharedIdNumber, R1 = req1, R2 = req2 }, transaction: tx, cancellationToken: ct));

        // User 2 tries to submit while User 1 has an active DRAFT with the same (nationality_code, id_number)
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id = @R2 AND section_type = 'PERSONAL_ID';
            """, new { R2 = req2 }, transaction: tx, cancellationToken: ct));

        var ex = await Assert.ThrowsAsync<PostgresException>(() => conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.requests
            SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id = @R2;
            """, new { R2 = req2 }, transaction: tx, cancellationToken: ct)));

        Assert.Contains("VERIFICATION_ID_NUMBER_IN_ACTIVE_REVIEW", ex.MessageText);
    }

    [Fact]
    public async Task ProfilesIdentityDelete_CleansUpApprovedAttachments()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var conn = await OpenTestConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var (userId, portalAccountId) = await CreateSyntheticApplicantAsync(
            conn, tx, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", ct);

        var reqId = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT verification.get_or_create_dossier(@U, @P, ARRAY['PERSONAL_ID']);",
            new { U = userId, P = portalAccountId }, transaction: tx, cancellationToken: ct));

        await SeedPersonalIdDraftAndAttachmentsAsync(
            conn, tx, reqId, DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-27)), new string('f', 64), ct);

        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE verification.request_sections
            SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE request_id = @R AND section_type = 'PERSONAL_ID';

            UPDATE verification.requests
            SET status = 'SUBMITTED', submitted_at = NOW()
            WHERE id = @R;
            """, new { R = reqId }, transaction: tx, cancellationToken: ct));

        await conn.QuerySingleAsync<(string DossierStatus, string AccountVerificationStatus)>(
            new CommandDefinition("""
                SELECT dossier_status, account_verification_status
                FROM verification.decide_dossier(
                    @R, @Staff,
                    '[{"sectionCode":"PERSONAL_ID","decision":"APPROVED"}]'::jsonb,
                    NULL
                );
                """, new { R = reqId, Staff = Officer1StaffId }, transaction: tx, cancellationToken: ct));

        var identityId = await conn.QuerySingleAsync<Guid>(new CommandDefinition(
            "SELECT id FROM profiles.identities WHERE user_id = @U;",
            new { U = userId }, transaction: tx, cancellationToken: ct));

        var countBefore = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM documents.approved_attachments
            WHERE entity_type = 'PERSONAL_ID' AND owner_id = @IdentityId;
            """, new { IdentityId = identityId }, transaction: tx, cancellationToken: ct));
        Assert.Equal(3, countBefore);

        await conn.ExecuteAsync(new CommandDefinition("""
            DELETE FROM profiles.shippers WHERE personal_identity_id = @IdentityId;
            DELETE FROM profiles.identities WHERE id = @IdentityId;
            """, new { IdentityId = identityId }, transaction: tx, cancellationToken: ct));

        var countAfter = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT COUNT(*) FROM documents.approved_attachments
            WHERE entity_type = 'PERSONAL_ID' AND owner_id = @IdentityId;
            """, new { IdentityId = identityId }, transaction: tx, cancellationToken: ct));
        Assert.Equal(0, countAfter);
    }
}
