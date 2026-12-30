using System.Text.Json;
using Dapper;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Domain;
using Npgsql;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence;

internal sealed class VerificationQueueRepository(NpgsqlDataSource dataSource) : IVerificationQueueRepository
{
    public async Task<(int AvailableCount, int MyActiveCount, int TeamActiveCount, int RejectedCount)> GetAdminQueueCountsAsync(
        Guid callerStaffId,
        bool applyCooldownFilter,
        IReadOnlyCollection<Guid> superAdminStaffIds,
        CancellationToken cancellationToken)
    {
        var superAdminIds = superAdminStaffIds as Guid[] ?? superAdminStaffIds.ToArray();
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);

        const string sql = """
            SELECT
                COUNT(*) FILTER (
                    WHERE r.status = 'SUBMITTED'
                      AND (r.assigned_staff_id IS NULL OR r.assignment_expires_at <= NOW())
                      AND (
                          NOT @ApplyCooldownFilter
                          OR NOT EXISTS (
                              SELECT 1
                              FROM verification.staff_queue_restrictions sr
                              WHERE sr.request_id = r.id
                                AND sr.staff_id = @CallerStaffId
                                AND sr.blocked_until IS NOT NULL
                                AND sr.blocked_until > NOW()
                          )
                      )
                )::int AS AvailableCount,
                COUNT(*) FILTER (
                    WHERE r.status = 'SUBMITTED'
                      AND r.assigned_staff_id = @CallerStaffId
                      AND r.assignment_expires_at > NOW()
                )::int AS MyActiveCount,
                COUNT(*) FILTER (
                    WHERE r.status = 'SUBMITTED'
                      AND r.assigned_staff_id IS NOT NULL
                      AND r.assignment_expires_at > NOW()
                      AND NOT (r.assigned_staff_id = ANY(@SuperAdminStaffIds))
                )::int AS TeamActiveCount,
                COUNT(*) FILTER (
                    WHERE r.status IN ('REJECTED', 'PARTIALLY_REJECTED')
                )::int AS RejectedCount
            FROM verification.requests r;
            """;

        var row = await conn.QueryFirstAsync<QueueCountRow>(new CommandDefinition(
            sql,
            new { CallerStaffId = callerStaffId, ApplyCooldownFilter = applyCooldownFilter, SuperAdminStaffIds = superAdminIds },
            cancellationToken: cancellationToken));

        return (row.AvailableCount, row.MyActiveCount, row.TeamActiveCount, row.RejectedCount);
    }

    public async Task<IReadOnlyList<AdminQueueNoticeDto>> ListPendingStaffNoticesAsync(
        Guid staffId,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        const string sql = """
            SELECT
                sr.request_id AS RequestId,
                r.request_type AS RequestType,
                sr.pending_notice_type AS ReasonCode,
                sr.notice_created_at AS CreatedAt,
                sr.blocked_until AS BlockedUntil
            FROM verification.staff_queue_restrictions sr
            JOIN verification.requests r ON r.id = sr.request_id
            WHERE sr.staff_id = @StaffId
              AND sr.pending_notice_type IS NOT NULL
            ORDER BY sr.notice_created_at ASC;
            """;

        var rows = await conn.QueryAsync<PendingNoticeRow>(new CommandDefinition(
            sql,
            new { StaffId = staffId },
            cancellationToken: cancellationToken));

        return rows
            .Select(x => new AdminQueueNoticeDto(
                x.RequestId,
                x.RequestType,
                x.ReasonCode,
                new DateTimeOffset(DateTime.SpecifyKind(x.CreatedAt, DateTimeKind.Utc)),
                x.BlockedUntil.HasValue ? new DateTimeOffset(DateTime.SpecifyKind(x.BlockedUntil.Value, DateTimeKind.Utc)) : null))
            .ToList();
    }

    public async Task AcknowledgeStaffNoticeAsync(
        Guid staffId,
        Guid requestId,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT verification.acknowledge_staff_notice(@StaffId, @RequestId);",
            new { StaffId = staffId, RequestId = requestId },
            cancellationToken: cancellationToken));
    }

    public async Task<(IReadOnlyList<AdminVerificationRequestRecord> Items, int TotalCount)> ListAdminVerificationRequestsAsync(
        string? statusFilter,
        string? requestTypeFilter,
        string? scopeFilter,
        string? pathwayFilter,
        Guid callerStaffId,
        bool canManageQueue,
        IReadOnlyCollection<Guid> superAdminStaffIds,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, 200);
        var offset = (safePage - 1) * safePageSize;
        var superAdminIds = superAdminStaffIds as Guid[] ?? superAdminStaffIds.ToArray();
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);

        const string reqSql = """
            SELECT
                COUNT(*) OVER()::int AS TotalCount,
                r.id AS RequestId,
                r.user_id AS UserId,
                r.portal_account_id AS PortalAccountId,
                r.request_type AS RequestType,
                r.submission_group_id AS SubmissionGroupId,
                r.attempt_number AS AttemptNumber,
                r.status AS Status,
                r.submitted_at AS SubmittedAt,
                r.reviewed_at AS ReviewedAt,
                r.reviewed_by_staff_id AS ReviewedByStaffId,
                r.rejection_reason AS RejectionReason,
                r.assigned_staff_id AS AssignedStaffId,
                r.assigned_at AS AssignedAt,
                r.assignment_expires_at AS AssignmentExpiresAt,
                r.assignment_version AS AssignmentVersion,
                id_d.first_name,
                id_d.second_name,
                id_d.third_name,
                id_d.last_name,
                id_d.id_document_type,
                btrim(id_d.nationality_code) AS nationality_code,
                id_d.id_number,
                id_d.id_issuing_authority,
                id_d.id_issue_date,
                id_d.id_expiry_date,
                id_d.place_of_birth,
                id_d.date_of_birth,
                cmp_d.company_role,
                cmp_d.enterprise_name,
                cmp_d.commercial_registration_number,
                cmp_d.cr_expiry_date,
                cmp_d.transport_license_number,
                cmp_d.transport_license_expiry_date,
                drv_d.driver_type,
                drv_d.license_number,
                drv_d.license_category,
                drv_d.license_expiry_date
            FROM verification.requests r
            LEFT JOIN identity.user_portal_accounts upa ON upa.id = r.portal_account_id
            LEFT JOIN verification.id_drafts id_d ON id_d.request_id = r.id
            LEFT JOIN verification.company_drafts cmp_d ON cmp_d.request_id = r.id
            LEFT JOIN verification.driver_drafts drv_d ON drv_d.request_id = r.id
            WHERE r.status <> 'DRAFT'
              AND (
                    @RequestType IS NULL
                 OR (
                        @RequestType = 'INDIVIDUAL_SHIPPER'
                    AND r.request_type IN ('PERSONAL_ID', 'DOSSIER')
                    AND NOT EXISTS (
                        SELECT 1
                        FROM verification.request_sections rs
                        WHERE rs.request_id = r.id
                          AND rs.section_type IN ('COMPANY_DOCS', 'DRIVER_LICENSE')
                    )
                    AND cmp_d.request_id IS NULL
                    AND drv_d.request_id IS NULL
                 )
                 OR (
                        @RequestType = 'BUSINESS_SHIPPER'
                    AND (
                            r.request_type = 'COMPANY'
                         OR EXISTS (
                             SELECT 1
                             FROM verification.request_sections rs
                             WHERE rs.request_id = r.id
                               AND rs.section_type = 'COMPANY_DOCS'
                         )
                         OR cmp_d.request_id IS NOT NULL
                    )
                    AND COALESCE(cmp_d.company_role, '') NOT IN ('PARTNER', 'TRANSPORT_PARTNER')
                 )
                 OR (
                        @RequestType = 'TRANSPORT_PARTNER'
                    AND cmp_d.company_role IN ('PARTNER', 'TRANSPORT_PARTNER')
                 )
                 OR (
                        @RequestType = 'INDEPENDENT_DRIVER'
                    AND (
                            r.request_type = 'DRIVER'
                         OR EXISTS (
                             SELECT 1
                             FROM verification.request_sections rs
                             WHERE rs.request_id = r.id
                               AND rs.section_type = 'DRIVER_LICENSE'
                         )
                         OR drv_d.request_id IS NOT NULL
                    )
                    AND NOT (
                            r.request_type = 'COMPANY'
                         OR EXISTS (
                             SELECT 1
                             FROM verification.request_sections rs
                             WHERE rs.request_id = r.id
                               AND rs.section_type = 'COMPANY_DOCS'
                         )
                         OR cmp_d.request_id IS NOT NULL
                    )
                    AND drv_d.driver_type = 'INDEPENDENT'
                 )
                 OR (
                        @RequestType = 'FLEET_DRIVER'
                    AND (
                            r.request_type = 'DRIVER'
                         OR EXISTS (
                             SELECT 1
                             FROM verification.request_sections rs
                             WHERE rs.request_id = r.id
                               AND rs.section_type = 'DRIVER_LICENSE'
                         )
                         OR drv_d.request_id IS NOT NULL
                    )
                    AND NOT (
                            r.request_type = 'COMPANY'
                         OR EXISTS (
                             SELECT 1
                             FROM verification.request_sections rs
                             WHERE rs.request_id = r.id
                               AND rs.section_type = 'COMPANY_DOCS'
                         )
                         OR cmp_d.request_id IS NOT NULL
                    )
                    AND COALESCE(drv_d.driver_type, '') <> 'INDEPENDENT'
                 )
                 OR (
                        @RequestType NOT IN (
                            'INDIVIDUAL_SHIPPER',
                            'BUSINESS_SHIPPER',
                            'TRANSPORT_PARTNER',
                            'INDEPENDENT_DRIVER',
                            'FLEET_DRIVER'
                        )
                    AND r.request_type = @RequestType
                 )
              )
              AND (
                    @Pathway IS NULL
                 OR (
                        @Pathway = 'ACCOUNT_UPGRADE'
                    AND (cmp_d.company_role = 'BUSINESS_SHIPPER' OR upa.account_type = 'SHIPPER_BUSINESS')
                    AND r.attempt_number = 1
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
                 )
                 OR (
                        @Pathway = 'DOCUMENT_UPDATE'
                    AND NOT (
                            (cmp_d.company_role = 'BUSINESS_SHIPPER' OR upa.account_type = 'SHIPPER_BUSINESS')
                        AND r.attempt_number = 1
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
                    )
                    AND r.attempt_number > 1
                    AND EXISTS (
                        SELECT 1
                        FROM verification.request_sections rs
                        WHERE rs.request_id = r.id
                          AND rs.status = 'APPROVED'
                    )
                    AND NOT EXISTS (
                        SELECT 1
                        FROM verification.request_sections rs
                        WHERE rs.request_id = r.id
                          AND rs.status = 'REJECTED'
                    )
                 )
                 OR (
                        @Pathway = 'INITIAL_VERIFICATION'
                    AND NOT (
                            (cmp_d.company_role = 'BUSINESS_SHIPPER' OR upa.account_type = 'SHIPPER_BUSINESS')
                        AND r.attempt_number = 1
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
                    )
                    AND NOT (
                            r.attempt_number > 1
                        AND EXISTS (
                            SELECT 1
                            FROM verification.request_sections rs
                            WHERE rs.request_id = r.id
                              AND rs.status = 'APPROVED'
                        )
                        AND NOT EXISTS (
                            SELECT 1
                            FROM verification.request_sections rs
                            WHERE rs.request_id = r.id
                              AND rs.status = 'REJECTED'
                        )
                    )
                 )
              )
              AND (
                    (@Scope = 'MINE' AND r.status = 'SUBMITTED' AND r.assigned_staff_id = @CallerStaffId AND r.assignment_expires_at > NOW())
                 OR (
                        @Scope = 'AVAILABLE'
                    AND r.status = 'SUBMITTED'
                    AND (r.assigned_staff_id IS NULL OR r.assignment_expires_at <= NOW())
                    AND (
                        @CanManageQueue = TRUE
                        OR NOT EXISTS (
                            SELECT 1
                            FROM verification.staff_queue_restrictions sr
                            WHERE sr.request_id = r.id
                              AND sr.staff_id = @CallerStaffId
                              AND sr.blocked_until IS NOT NULL
                              AND sr.blocked_until > NOW()
                        )
                    )
                 )
                 OR (
                        @Scope = 'TEAM'
                    AND r.status = 'SUBMITTED'
                    AND r.assigned_staff_id IS NOT NULL
                    AND r.assignment_expires_at > NOW()
                    AND NOT (r.assigned_staff_id = ANY(@SuperAdminStaffIds))
                 )
                 OR (@Scope = 'REJECTED' AND r.status IN ('REJECTED', 'PARTIALLY_REJECTED'))
                 OR (@Scope = 'HISTORY' AND r.status IN ('APPROVED', 'CANCELLED'))
                 OR (
                        @Scope IS NULL
                    AND (@Status IS NULL OR r.status = @Status)
                    AND (
                            r.status <> 'SUBMITTED'
                         OR (
                                (r.assigned_staff_id IS NULL OR r.assignment_expires_at <= NOW())
                            AND (
                                @CanManageQueue = TRUE
                                OR NOT EXISTS (
                                    SELECT 1
                                    FROM verification.staff_queue_restrictions sr
                                    WHERE sr.request_id = r.id
                                      AND sr.staff_id = @CallerStaffId
                                      AND sr.blocked_until IS NOT NULL
                                      AND sr.blocked_until > NOW()
                                )
                            )
                         )
                         OR r.assigned_staff_id = @CallerStaffId
                         OR (r.assigned_staff_id IS NOT NULL AND NOT (r.assigned_staff_id = ANY(@SuperAdminStaffIds)))
                        )
                    )
                  )
            ORDER BY
                CASE WHEN @Scope IN ('HISTORY', 'REJECTED') THEN r.reviewed_at END DESC NULLS LAST,
                CASE WHEN @Scope = 'MINE' THEN r.assignment_expires_at END ASC NULLS LAST,
                r.submitted_at ASC NULLS LAST,
                r.created_at ASC
            LIMIT @PageSize OFFSET @Offset;
            """;

        var rawRows = (await conn.QueryAsync<AdminRequestQueryRow>(new CommandDefinition(
            reqSql,
            new
            {
                Status = statusFilter,
                RequestType = requestTypeFilter,
                Scope = scopeFilter,
                Pathway = pathwayFilter,
                CallerStaffId = callerStaffId,
                CanManageQueue = canManageQueue,
                SuperAdminStaffIds = superAdminIds,
                PageSize = safePageSize,
                Offset = offset
            },
            cancellationToken: cancellationToken))).AsList();

        if (rawRows.Count == 0)
        {
            return ([], 0);
        }

        var totalCount = rawRows[0].TotalCount;
        var reqIds = rawRows.Select(r => r.RequestId).ToArray();
        var docsByRequest = await LoadDocumentsByRequestIdsAsync(conn, reqIds, cancellationToken);
        var sectionsByRequest = await LoadSectionsByRequestIdsAsync(conn, reqIds, cancellationToken);
        return (rawRows.Select(r => MapAdminRecord(r, docsByRequest, sectionsByRequest)).ToList(), totalCount);
    }

    public async Task<AdminVerificationRequestRecord?> GetAdminVerificationRequestByIdAsync(
        Guid requestId,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);

        const string reqSql = """
            SELECT
                0 AS TotalCount,
                r.id AS RequestId,
                r.user_id AS UserId,
                r.portal_account_id AS PortalAccountId,
                r.request_type AS RequestType,
                r.submission_group_id AS SubmissionGroupId,
                r.attempt_number AS AttemptNumber,
                r.status AS Status,
                r.submitted_at AS SubmittedAt,
                r.reviewed_at AS ReviewedAt,
                r.reviewed_by_staff_id AS ReviewedByStaffId,
                r.rejection_reason AS RejectionReason,
                r.assigned_staff_id AS AssignedStaffId,
                r.assigned_at AS AssignedAt,
                r.assignment_expires_at AS AssignmentExpiresAt,
                r.assignment_version AS AssignmentVersion,
                id_d.first_name,
                id_d.second_name,
                id_d.third_name,
                id_d.last_name,
                id_d.id_document_type,
                btrim(id_d.nationality_code) AS nationality_code,
                id_d.id_number,
                id_d.id_issuing_authority,
                id_d.id_issue_date,
                id_d.id_expiry_date,
                id_d.place_of_birth,
                id_d.date_of_birth,
                cmp_d.company_role,
                cmp_d.enterprise_name,
                cmp_d.commercial_registration_number,
                cmp_d.cr_expiry_date,
                cmp_d.transport_license_number,
                cmp_d.transport_license_expiry_date,
                drv_d.driver_type,
                drv_d.license_number,
                drv_d.license_category,
                drv_d.license_expiry_date
            FROM verification.requests r
            LEFT JOIN verification.id_drafts id_d ON id_d.request_id = r.id
            LEFT JOIN verification.company_drafts cmp_d ON cmp_d.request_id = r.id
            LEFT JOIN verification.driver_drafts drv_d ON drv_d.request_id = r.id
            WHERE r.id = @RequestId
            LIMIT 1;
            """;

        var row = await conn.QueryFirstOrDefaultAsync<AdminRequestQueryRow>(new CommandDefinition(
            reqSql,
            new { RequestId = requestId },
            cancellationToken: cancellationToken));

        if (row is null)
        {
            return null;
        }

        var docsByRequest = await LoadDocumentsByRequestIdsAsync(conn, [requestId], cancellationToken);
        var sectionsByRequest = await LoadSectionsByRequestIdsAsync(conn, [requestId], cancellationToken);
        return MapAdminRecord(row, docsByRequest, sectionsByRequest);
    }

    public Task<QueueOperationOutcome> PickRequestAtomicAsync(
        Guid requestId,
        Guid staffId,
        int timeoutMinutes,
        int maxActiveAssignments,
        bool ignoreMaxLimit,
        CancellationToken cancellationToken)
        => ExecuteQueueMutationAsync(
            "SELECT id FROM verification.pick_request(@RequestId, @StaffId, @TimeoutMinutes, @MaxActive, @IgnoreMax);",
            new
            {
                RequestId = requestId,
                StaffId = staffId,
                TimeoutMinutes = timeoutMinutes,
                MaxActive = maxActiveAssignments,
                IgnoreMax = ignoreMaxLimit
            },
            VerificationErrors.AdminQueuePickInvalidStatus,
            cancellationToken);

    public Task<QueueOperationOutcome> ReturnRequestToQueueAtomicAsync(
        Guid requestId,
        Guid actorStaffId,
        int? expectedAssignmentVersion,
        CancellationToken cancellationToken)
    {
        return ExecuteQueueMutationAsync(
            "SELECT id FROM verification.return_request_to_queue(@RequestId, @ActorStaffId, @ExpectedVersion);",
            new
            {
                RequestId = requestId,
                ActorStaffId = actorStaffId,
                ExpectedVersion = expectedAssignmentVersion
            },
            VerificationErrors.AdminQueueReturnInvalidStatus,
            cancellationToken);
    }

    public Task<QueueOperationOutcome> TakeoverRequestAtomicAsync(
        Guid requestId,
        Guid actorStaffId,
        int timeoutMinutes,
        int maxActiveAssignments,
        bool ignoreMaxLimit,
        int cooldownMinutes,
        CancellationToken cancellationToken)
        => ExecuteQueueMutationAsync(
            "SELECT id FROM verification.takeover_request(@RequestId, @ActorStaffId, @TimeoutMinutes, @MaxActive, @IgnoreMax, @CooldownMinutes);",
            new
            {
                RequestId = requestId,
                ActorStaffId = actorStaffId,
                TimeoutMinutes = timeoutMinutes,
                MaxActive = maxActiveAssignments,
                IgnoreMax = ignoreMaxLimit,
                CooldownMinutes = cooldownMinutes
            },
            VerificationErrors.AdminQueueTakeoverInvalidStatus,
            cancellationToken);

    public async Task<CloseVerificationOutcome> CloseRequestAtomicAsync(
        Guid requestId,
        Guid actorStaffId,
        string? closureReason,
        int? expectedAssignmentVersion,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);

        try
        {
            const string sql = "SELECT verification.close_request(@RequestId, @ActorStaffId, @Reason, @ExpectedVersion);";
            await conn.ExecuteScalarAsync<Guid>(new CommandDefinition(
                sql,
                new
                {
                    RequestId = requestId,
                    ActorStaffId = actorStaffId,
                    Reason = closureReason,
                    ExpectedVersion = expectedAssignmentVersion
                },
                tx,
                cancellationToken: cancellationToken));

            await tx.CommitAsync(cancellationToken);
            return new CloseVerificationOutcome(true, null);
        }
        catch (PostgresException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            return new CloseVerificationOutcome(false, VerificationPostgresExceptionMapper.MapClose(ex));
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<int> ReleaseStaffAssignmentsAsync(
        Guid staffId,
        CancellationToken cancellationToken)
    {
        if (staffId == Guid.Empty)
        {
            return 0;
        }

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT verification.release_staff_assignments(@StaffId);",
            new { StaffId = staffId },
            cancellationToken: cancellationToken));
    }

    public async Task<IReadOnlyList<RejectionReasonDto>> ListRejectionReasonsAsync(
        bool activeOnly,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        const string sql = """
            SELECT
                code AS Code,
                title_ar AS TitleAr,
                title_en AS TitleEn,
                description_ar AS DescriptionAr,
                description_en AS DescriptionEn,
                default_reject_type AS DefaultRejectType,
                applicable_sections AS ApplicableSections,
                is_active AS IsActive,
                sort_order AS SortOrder,
                xmin::text AS RowVersion
            FROM verification.rejection_reasons
            WHERE (@ActiveOnly = FALSE OR is_active = TRUE)
            ORDER BY sort_order ASC, code ASC;
            """;

        var rows = await conn.QueryAsync<RejectionReasonQueryRow>(new CommandDefinition(
            sql,
            new { ActiveOnly = activeOnly },
            cancellationToken: cancellationToken));

        return rows.Select(r => new RejectionReasonDto(
            r.Code,
            r.TitleAr,
            r.TitleEn,
            r.DescriptionAr,
            r.DescriptionEn,
            r.DefaultRejectType,
            r.ApplicableSections ?? [],
            r.IsActive,
            r.SortOrder,
            r.RowVersion)).ToList();
    }

    public async Task<RejectionReasonDto?> UpsertRejectionReasonAsync(
        UpsertRejectionReasonRequest request,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var hasExpectedRowVersion = !string.IsNullOrWhiteSpace(request.ExpectedRowVersion);
        var sql = hasExpectedRowVersion
            ? """
              INSERT INTO verification.rejection_reasons (
                  code, title_ar, title_en, description_ar, description_en,
                  default_reject_type, applicable_sections, is_active, sort_order
              ) VALUES (
                  @Code, @TitleAr, @TitleEn, @DescriptionAr, @DescriptionEn,
                  @DefaultRejectType, @ApplicableSections, @IsActive, @SortOrder
              )
              ON CONFLICT (code) DO UPDATE SET
                  title_ar = EXCLUDED.title_ar,
                  title_en = EXCLUDED.title_en,
                  description_ar = EXCLUDED.description_ar,
                  description_en = EXCLUDED.description_en,
                  default_reject_type = EXCLUDED.default_reject_type,
                  applicable_sections = EXCLUDED.applicable_sections,
                  is_active = EXCLUDED.is_active,
                  sort_order = EXCLUDED.sort_order,
                  updated_at = NOW()
              WHERE verification.rejection_reasons.xmin::text = @ExpectedRowVersion
              RETURNING
                  code AS Code,
                  title_ar AS TitleAr,
                  title_en AS TitleEn,
                  description_ar AS DescriptionAr,
                  description_en AS DescriptionEn,
                  default_reject_type AS DefaultRejectType,
                  applicable_sections AS ApplicableSections,
                  is_active AS IsActive,
                  sort_order AS SortOrder,
                  xmin::text AS RowVersion;
              """
            : """
              INSERT INTO verification.rejection_reasons (
                  code, title_ar, title_en, description_ar, description_en,
                  default_reject_type, applicable_sections, is_active, sort_order
              ) VALUES (
                  @Code, @TitleAr, @TitleEn, @DescriptionAr, @DescriptionEn,
                  @DefaultRejectType, @ApplicableSections, @IsActive, @SortOrder
              )
              ON CONFLICT (code) DO UPDATE SET
                  title_ar = EXCLUDED.title_ar,
                  title_en = EXCLUDED.title_en,
                  description_ar = EXCLUDED.description_ar,
                  description_en = EXCLUDED.description_en,
                  default_reject_type = EXCLUDED.default_reject_type,
                  applicable_sections = EXCLUDED.applicable_sections,
                  is_active = EXCLUDED.is_active,
                  sort_order = EXCLUDED.sort_order,
                  updated_at = NOW()
              RETURNING
                  code AS Code,
                  title_ar AS TitleAr,
                  title_en AS TitleEn,
                  description_ar AS DescriptionAr,
                  description_en AS DescriptionEn,
                  default_reject_type AS DefaultRejectType,
                  applicable_sections AS ApplicableSections,
                  is_active AS IsActive,
                  sort_order AS SortOrder,
                  xmin::text AS RowVersion;
              """;

        var row = await conn.QueryFirstOrDefaultAsync<RejectionReasonQueryRow>(new CommandDefinition(
            sql,
            new
            {
                Code = request.Code.Trim().ToUpperInvariant(),
                TitleAr = request.TitleAr.Trim(),
                TitleEn = request.TitleEn.Trim(),
                DescriptionAr = string.IsNullOrWhiteSpace(request.DescriptionAr) ? null : request.DescriptionAr.Trim(),
                DescriptionEn = string.IsNullOrWhiteSpace(request.DescriptionEn) ? null : request.DescriptionEn.Trim(),
                DefaultRejectType = request.DefaultRejectType.Trim().ToUpperInvariant(),
                ApplicableSections = request.ApplicableSections.Select(s => s.Trim().ToUpperInvariant()).ToArray(),
                request.IsActive,
                request.SortOrder,
                ExpectedRowVersion = request.ExpectedRowVersion?.Trim()
            },
            cancellationToken: cancellationToken));

        if (row is null)
        {
            return null;
        }

        return new RejectionReasonDto(
            row.Code,
            row.TitleAr,
            row.TitleEn,
            row.DescriptionAr,
            row.DescriptionEn,
            row.DefaultRejectType,
            row.ApplicableSections ?? [],
            row.IsActive,
            row.SortOrder,
            row.RowVersion);
    }

    public async Task<(IReadOnlyList<VerificationAuditEventDto> Items, int TotalCount)> ListAuditEventsAsync(
        Guid requestId,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var offset = (page - 1) * pageSize;
        const string countSql = """
            SELECT COUNT(*)::int
            FROM verification.audit_events
            WHERE request_id = @RequestId;
            """;
        const string sql = """
            SELECT
                id AS Id,
                request_id AS RequestId,
                section_code AS SectionCode,
                event_type AS EventType,
                actor_type AS ActorType,
                actor_id AS ActorId,
                payload::text AS Payload,
                created_at AS CreatedAt
            FROM verification.audit_events
            WHERE request_id = @RequestId
            ORDER BY created_at DESC
            LIMIT @PageSize OFFSET @Offset;
            """;

        var totalCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            countSql,
            new { RequestId = requestId },
            cancellationToken: cancellationToken));

        var rows = await conn.QueryAsync<AuditEventQueryRow>(new CommandDefinition(
            sql,
            new { RequestId = requestId, PageSize = pageSize, Offset = offset },
            cancellationToken: cancellationToken));

        var items = rows.Select(e => new VerificationAuditEventDto(
            e.Id,
            e.RequestId,
            e.SectionCode,
            e.EventType,
            e.ActorType,
            e.ActorId,
            e.Payload,
            new DateTimeOffset(DateTime.SpecifyKind(e.CreatedAt, DateTimeKind.Utc)))).ToList();

        return (items, totalCount);
    }

    private async Task<QueueOperationOutcome> ExecuteQueueMutationAsync(
        string functionSql,
        object parameters,
        string defaultStatusError,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);

        Guid resultRequestId;
        try
        {
            resultRequestId = await conn.ExecuteScalarAsync<Guid>(new CommandDefinition(
                functionSql,
                parameters,
                tx,
                cancellationToken: cancellationToken));

            await tx.CommitAsync(cancellationToken);
        }
        catch (PostgresException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            return new QueueOperationOutcome(false, VerificationPostgresExceptionMapper.MapQueue(ex, defaultStatusError), null);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }

        var updated = await GetAdminVerificationRequestByIdAsync(resultRequestId, cancellationToken);
        return updated is null
            ? new QueueOperationOutcome(false, VerificationErrors.AdminQueueNotFound, null)
            : new QueueOperationOutcome(true, null, updated);
    }

    private static async Task<IReadOnlyDictionary<Guid, IReadOnlyList<VerificationDocumentDto>>> LoadDocumentsByRequestIdsAsync(
        NpgsqlConnection conn,
        Guid[] requestIds,
        CancellationToken cancellationToken)
    {
        const string docsSql = """
            SELECT
                d.id AS Id,
                d.request_id AS RequestId,
                d.document_type AS DocumentType,
                d.section_type AS SectionType,
                d.mime_type AS MimeType,
                d.file_size_bytes AS FileSizeBytes,
                d.checksum_sha256 AS ChecksumSha256,
                d.updated_at AS UpdatedAt
            FROM documents.attachments d
            JOIN verification.requests r ON r.id = d.request_id
            WHERE d.request_id = ANY(@RequestIds)
              AND r.status IN ('SUBMITTED', 'REJECTED', 'PARTIALLY_REJECTED')
            UNION ALL
            SELECT
                aa.id AS Id,
                aa.source_request_id AS RequestId,
                aa.document_type AS DocumentType,
                documents.section_for_document_type(aa.document_type) AS SectionType,
                aa.mime_type AS MimeType,
                aa.file_size_bytes AS FileSizeBytes,
                aa.checksum_sha256 AS ChecksumSha256,
                aa.updated_at AS UpdatedAt
            FROM documents.approved_attachments aa
            WHERE aa.source_request_id = ANY(@RequestIds)
              AND aa.is_current = TRUE
              AND NOT EXISTS (
                  SELECT 1 FROM documents.attachments d2
                  WHERE d2.request_id = aa.source_request_id
                    AND d2.document_type = aa.document_type
              )
            ORDER BY DocumentType;
            """;

        var docsRows = (await conn.QueryAsync<DocQueryRow>(new CommandDefinition(
            docsSql,
            new { RequestIds = requestIds },
            cancellationToken: cancellationToken))).AsList();

        return docsRows
            .GroupBy(x => x.RequestId)
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<VerificationDocumentDto>)g
                    .Select(d => new VerificationDocumentDto(
                        d.Id,
                        d.DocumentType,
                        d.MimeType,
                        d.FileSizeBytes,
                        new DateTimeOffset(DateTime.SpecifyKind(d.UpdatedAt, DateTimeKind.Utc)),
                        d.SectionType,
                        $"/api/v1/verification/documents/{d.Id}/stream",
                        d.ChecksumSha256))
                    .ToList());
    }

    private static async Task<IReadOnlyDictionary<Guid, IReadOnlyList<VerificationSectionDto>>> LoadSectionsByRequestIdsAsync(
        NpgsqlConnection conn,
        Guid[] requestIds,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                request_id AS RequestId,
                section_type AS SectionType,
                status AS Status,
                rejection_reason AS RejectionReason,
                reject_type AS RejectType,
                rejection_code AS RejectionCode,
                submitted_at AS SubmittedAt,
                reviewed_at AS ReviewedAt
            FROM verification.request_sections
            WHERE request_id = ANY(@RequestIds)
            ORDER BY section_type;
            """;

        var rows = (await conn.QueryAsync<SectionQueryRow>(new CommandDefinition(
            sql,
            new { RequestIds = requestIds },
            cancellationToken: cancellationToken))).AsList();

        return rows
            .GroupBy(x => x.RequestId)
            .ToDictionary(
                g => g.Key,
                g => (IReadOnlyList<VerificationSectionDto>)g
                    .Select(s => new VerificationSectionDto(
                        s.SectionType,
                        s.Status,
                        s.RejectionReason,
                        ToUtcOffset(s.SubmittedAt),
                        ToUtcOffset(s.ReviewedAt),
                        s.Status != "SUBMITTED" && !string.Equals(s.RejectType, "FINAL", StringComparison.OrdinalIgnoreCase),
                        s.RejectType,
                        s.RejectionCode))
                    .ToList());
    }

    private static AdminVerificationRequestRecord MapAdminRecord(
        AdminRequestQueryRow row,
        IReadOnlyDictionary<Guid, IReadOnlyList<VerificationDocumentDto>> docsByRequest,
        IReadOnlyDictionary<Guid, IReadOnlyList<VerificationSectionDto>> sectionsByRequest)
    {
        var reqId = row.RequestId;
        var draft = new Dictionary<string, string>(StringComparer.Ordinal);
        AddIfNotEmpty(draft, "first_name", row.first_name);
        AddIfNotEmpty(draft, "second_name", row.second_name);
        AddIfNotEmpty(draft, "third_name", row.third_name);
        AddIfNotEmpty(draft, "last_name", row.last_name);
        AddIfNotEmpty(draft, "id_document_type", row.id_document_type);
        AddIfNotEmpty(draft, "nationality_code", row.nationality_code);
        AddIfNotEmpty(draft, "id_number", row.id_number);
        AddIfNotEmpty(draft, "id_issuing_authority", row.id_issuing_authority);
        AddDateIfNotNull(draft, "id_issue_date", row.id_issue_date);
        AddDateIfNotNull(draft, "id_expiry_date", row.id_expiry_date);
        AddIfNotEmpty(draft, "place_of_birth", row.place_of_birth);
        AddDateIfNotNull(draft, "date_of_birth", row.date_of_birth);
        AddIfNotEmpty(draft, "company_role", row.company_role);
        AddIfNotEmpty(draft, "enterprise_name", row.enterprise_name);
        AddIfNotEmpty(draft, "commercial_registration_number", row.commercial_registration_number);
        AddDateIfNotNull(draft, "cr_expiry_date", row.cr_expiry_date);
        AddIfNotEmpty(draft, "transport_license_number", row.transport_license_number);
        AddDateIfNotNull(draft, "transport_license_expiry_date", row.transport_license_expiry_date);
        AddIfNotEmpty(draft, "driver_type", row.driver_type);
        AddIfNotEmpty(draft, "license_number", row.license_number);
        AddIfNotEmpty(draft, "license_category", row.license_category);
        AddDateIfNotNull(draft, "license_expiry_date", row.license_expiry_date);

        return new AdminVerificationRequestRecord(
            reqId,
            row.UserId,
            row.PortalAccountId,
            row.RequestType,
            row.SubmissionGroupId,
            row.AttemptNumber,
            row.Status,
            ToUtcOffset(row.SubmittedAt),
            ToUtcOffset(row.ReviewedAt),
            row.ReviewedByStaffId,
            row.RejectionReason,
            row.AssignedStaffId,
            ToUtcOffset(row.AssignedAt),
            ToUtcOffset(row.AssignmentExpiresAt),
            row.AssignmentVersion,
            draft,
            docsByRequest.TryGetValue(reqId, out var docs) ? docs : [],
            sectionsByRequest.TryGetValue(reqId, out var sections) ? sections : []);
    }

    private sealed class SectionQueryRow
    {
        public Guid RequestId { get; init; }
        public string SectionType { get; init; } = string.Empty;
        public string Status { get; init; } = string.Empty;
        public string? RejectionReason { get; init; }
        public string? RejectType { get; init; }
        public string? RejectionCode { get; init; }
        public DateTime? SubmittedAt { get; init; }
        public DateTime? ReviewedAt { get; init; }
    }

    private static DateTimeOffset? ToUtcOffset(DateTime? dt)
        => dt.HasValue ? new DateTimeOffset(DateTime.SpecifyKind(dt.Value, DateTimeKind.Utc)) : null;

    private static void AddIfNotEmpty(IDictionary<string, string> dict, string key, string? value)
    {
        if (!string.IsNullOrWhiteSpace(value))
        {
            dict[key] = value.Trim();
        }
    }

    private static void AddDateIfNotNull(IDictionary<string, string> dict, string key, object? value)
    {
        switch (value)
        {
            case DateOnly d:
                dict[key] = d.ToString("yyyy-MM-dd");
                break;
            case DateTime dt:
                dict[key] = dt.ToString("yyyy-MM-dd");
                break;
        }
    }

    private sealed class QueueCountRow
    {
        public int AvailableCount { get; init; }
        public int MyActiveCount { get; init; }
        public int TeamActiveCount { get; init; }
        public int RejectedCount { get; init; }
    }

    private sealed class PendingNoticeRow
    {
        public Guid RequestId { get; init; }
        public string RequestType { get; init; } = string.Empty;
        public string ReasonCode { get; init; } = string.Empty;
        public DateTime CreatedAt { get; init; }
        public DateTime? BlockedUntil { get; init; }
    }

    private sealed class AdminRequestQueryRow
    {
        public int TotalCount { get; init; }
        public Guid RequestId { get; init; }
        public Guid UserId { get; init; }
        public Guid PortalAccountId { get; init; }
        public string RequestType { get; init; } = string.Empty;
        public Guid? SubmissionGroupId { get; init; }
        public short AttemptNumber { get; init; }
        public string Status { get; init; } = string.Empty;
        public DateTime? SubmittedAt { get; init; }
        public DateTime? ReviewedAt { get; init; }
        public Guid? ReviewedByStaffId { get; init; }
        public string? RejectionReason { get; init; }
        public Guid? AssignedStaffId { get; init; }
        public DateTime? AssignedAt { get; init; }
        public DateTime? AssignmentExpiresAt { get; init; }
        public int AssignmentVersion { get; init; }
        public string? first_name { get; init; }
        public string? second_name { get; init; }
        public string? third_name { get; init; }
        public string? last_name { get; init; }
        public string? id_document_type { get; init; }
        public string? nationality_code { get; init; }
        public string? id_number { get; init; }
        public string? id_issuing_authority { get; init; }
        public object? id_issue_date { get; init; }
        public object? id_expiry_date { get; init; }
        public string? place_of_birth { get; init; }
        public object? date_of_birth { get; init; }
        public string? company_role { get; init; }
        public string? enterprise_name { get; init; }
        public string? commercial_registration_number { get; init; }
        public object? cr_expiry_date { get; init; }
        public string? transport_license_number { get; init; }
        public object? transport_license_expiry_date { get; init; }
        public string? driver_type { get; init; }
        public string? license_number { get; init; }
        public string? license_category { get; init; }
        public object? license_expiry_date { get; init; }
    }

    private sealed class DocQueryRow
    {
        public Guid Id { get; init; }
        public Guid RequestId { get; init; }
        public string DocumentType { get; init; } = string.Empty;
        public string? SectionType { get; init; }
        public string MimeType { get; init; } = string.Empty;
        public int FileSizeBytes { get; init; }
        public string? ChecksumSha256 { get; init; }
        public DateTime UpdatedAt { get; init; }
    }

    private sealed class RejectionReasonQueryRow
    {
        public string Code { get; init; } = string.Empty;
        public string TitleAr { get; init; } = string.Empty;
        public string TitleEn { get; init; } = string.Empty;
        public string? DescriptionAr { get; init; }
        public string? DescriptionEn { get; init; }
        public string DefaultRejectType { get; init; } = "RETRY";
        public string[]? ApplicableSections { get; init; }
        public bool IsActive { get; init; }
        public int SortOrder { get; init; }
        public string? RowVersion { get; init; }
    }

    private sealed class AuditEventQueryRow
    {
        public Guid Id { get; init; }
        public Guid RequestId { get; init; }
        public string? SectionCode { get; init; }
        public string EventType { get; init; } = string.Empty;
        public string ActorType { get; init; } = string.Empty;
        public Guid? ActorId { get; init; }
        public string Payload { get; init; } = "{}";
        public DateTime CreatedAt { get; init; }
    }
}
