-- ============================================================================
-- Slice 4 (DB): Atomic submission_group_id handling across Queue & Decisions
-- Ensures parallel bundles (DRIVER & TRANSPORT_PARTNER) are picked, returned,
-- taken over, closed, and rejected atomically as a single ApplicantCase, and
-- counted as 1 active assignment in maxActiveAssignments checks.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION verification.pick_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT false)
 RETURNS verification.requests
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_cooldown_minutes INTEGER := verification.get_cooldown_minutes();
    v_blocked_until TIMESTAMPTZ := NULL;
    v_active_count INTEGER;
    v_is_super_admin BOOLEAN := staff.is_super_admin(p_staff_id);
BEGIN
    IF p_timeout_minutes IS NULL OR p_timeout_minutes < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_TIMEOUT: timeout must be >= 1 minute';
    END IF;
    IF p_max_active IS NULL OR p_max_active < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_MAX_ACTIVE: max_active must be >= 1';
    END IF;

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_FORBIDDEN: Employee % lacks verification.manage', p_staff_id;
    END IF;

    IF v_cooldown_minutes > 0 THEN
        v_blocked_until := v_now + make_interval(mins => v_cooldown_minutes);
    END IF;

    -- Flush expired assignments belonging to this request/group or this caller before evaluating lock/max
    WITH target_group AS (
        SELECT submission_group_id
        FROM verification.requests
        WHERE id = p_request_id
    ),
    expired_local AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        CROSS JOIN target_group tg
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
          AND (
              r.id = p_request_id
              OR (tg.submission_group_id IS NOT NULL AND r.submission_group_id = tg.submission_group_id)
              OR r.assigned_staff_id = p_staff_id
          )
        FOR UPDATE OF r
    ),
    updated_local AS (
        UPDATE verification.requests r
        SET assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = r.assignment_version + 1,
            review_draft_data = NULL,
            review_draft_notes = NULL
        FROM expired_local el
        WHERE r.id = el.id
        RETURNING el.id AS request_id, el.prev_staff_id
    )
    INSERT INTO verification.staff_queue_restrictions (
        request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
    )
    SELECT
        ul.request_id,
        ul.prev_staff_id,
        v_blocked_until,
        'EXPIRED',
        'EXPIRED',
        v_now
    FROM updated_local ul
    WHERE NOT staff.is_super_admin(ul.prev_staff_id)
    ON CONFLICT (request_id, staff_id) DO UPDATE SET
        blocked_until = EXCLUDED.blocked_until,
        reason_code = EXCLUDED.reason_code,
        pending_notice_type = EXCLUDED.pending_notice_type,
        notice_created_at = EXCLUDED.notice_created_at,
        updated_at = v_now;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    -- Lock any sibling requests in the same parallel submission_group_id
    IF v_req.submission_group_id IS NOT NULL THEN
        PERFORM 1
        FROM verification.requests r
        WHERE r.submission_group_id = v_req.submission_group_id
          AND r.id <> p_request_id
          AND r.status = 'SUBMITTED'
        FOR UPDATE;

        IF EXISTS (
            SELECT 1
            FROM verification.requests r
            WHERE r.submission_group_id = v_req.submission_group_id
              AND r.status = 'SUBMITTED'
              AND r.assigned_staff_id IS NOT NULL
              AND r.assigned_staff_id <> p_staff_id
              AND r.assignment_expires_at > v_now
        ) THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_ALREADY_ASSIGNED: Request group % is already assigned', v_req.submission_group_id;
        END IF;
    END IF;

    IF v_req.assigned_staff_id = p_staff_id
       AND v_req.assignment_expires_at IS NOT NULL
       AND v_req.assignment_expires_at > v_now THEN
        IF v_req.submission_group_id IS NOT NULL THEN
            UPDATE verification.requests
            SET assigned_staff_id = p_staff_id,
                assigned_at = COALESCE(assigned_at, v_now),
                assignment_expires_at = v_req.assignment_expires_at,
                assignment_version = assignment_version + 1
            WHERE submission_group_id = v_req.submission_group_id
              AND id <> p_request_id
              AND status = 'SUBMITTED'
              AND (assigned_staff_id IS DISTINCT FROM p_staff_id OR assignment_expires_at IS NULL OR assignment_expires_at <= v_now);
        END IF;
        RETURN v_req;
    END IF;

    IF v_req.assigned_staff_id IS NOT NULL
       AND v_req.assigned_staff_id <> p_staff_id
       AND v_req.assignment_expires_at > v_now THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_ALREADY_ASSIGNED: Request % is already assigned', p_request_id;
    END IF;

    IF NOT v_is_super_admin THEN
        IF EXISTS (
            SELECT 1
            FROM verification.staff_queue_restrictions sr
            JOIN verification.requests r ON r.id = sr.request_id
            WHERE sr.staff_id = p_staff_id
              AND sr.blocked_until IS NOT NULL
              AND sr.blocked_until > v_now
              AND (
                  sr.request_id = p_request_id
                  OR (v_req.submission_group_id IS NOT NULL AND r.submission_group_id = v_req.submission_group_id)
              )
        ) THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_COOLDOWN_ACTIVE: Request % is in cooldown for employee %', p_request_id, p_staff_id;
        END IF;
    END IF;

    IF NOT COALESCE(p_ignore_max_limit, FALSE) THEN
        SELECT COUNT(DISTINCT COALESCE(r.submission_group_id, r.id))::int INTO v_active_count
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id = p_staff_id
          AND r.assignment_expires_at > v_now
          AND r.id <> p_request_id
          AND (v_req.submission_group_id IS NULL OR r.submission_group_id IS DISTINCT FROM v_req.submission_group_id);

        IF v_active_count >= p_max_active THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_MAX_ACTIVE_REACHED: Staff % already holds % active requests', p_staff_id, v_active_count;
        END IF;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = p_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
       OR (v_req.submission_group_id IS NOT NULL AND submission_group_id = v_req.submission_group_id AND status = 'SUBMITTED');

    SELECT * INTO v_req FROM verification.requests WHERE id = p_request_id;
    RETURN v_req;
END;
$function$;


CREATE OR REPLACE FUNCTION verification.return_request_to_queue(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_expected_assignment_version integer DEFAULT NULL::integer,
    p_draft_data jsonb DEFAULT NULL::jsonb,
    p_notes text DEFAULT NULL::text,
    p_is_voluntary_close boolean DEFAULT false,
    p_cooldown_minutes integer DEFAULT 5)
 RETURNS verification.requests
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_is_active_assignee BOOLEAN := FALSE;
    v_is_super_admin BOOLEAN := staff.is_super_admin(p_actor_staff_id);
    v_prev_staff_id UUID;
    v_had_active_lease BOOLEAN := FALSE;
    v_effective_cooldown INTEGER := LEAST(GREATEST(COALESCE(p_cooldown_minutes, 5), 0), 120);
    v_blocked_until TIMESTAMPTZ := NULL;
BEGIN
    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_RETURN_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    v_is_active_assignee := v_req.assigned_staff_id = p_actor_staff_id
        AND v_req.assignment_expires_at IS NOT NULL
        AND v_req.assignment_expires_at > v_now;

    IF COALESCE(p_is_voluntary_close, FALSE) THEN
        IF NOT v_is_active_assignee AND NOT v_is_super_admin THEN
            RAISE EXCEPTION 'VERIFICATION_RETURN_FORBIDDEN: Staff % is not the active assignee for voluntary close on %', p_actor_staff_id, p_request_id;
        END IF;
    ELSE
        IF NOT v_is_super_admin THEN
            RAISE EXCEPTION 'VERIFICATION_RETURN_FORBIDDEN: Staff % lacks SUPER_ADMIN unlock privilege on %', p_actor_staff_id, p_request_id;
        END IF;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    v_prev_staff_id := v_req.assigned_staff_id;
    v_had_active_lease := v_prev_staff_id IS NOT NULL
        AND v_req.assignment_expires_at IS NOT NULL
        AND v_req.assignment_expires_at > v_now;

    IF v_req.submission_group_id IS NOT NULL THEN
        PERFORM 1
        FROM verification.requests r
        WHERE r.submission_group_id = v_req.submission_group_id
          AND r.id <> p_request_id
          AND r.status = 'SUBMITTED'
        FOR UPDATE;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
       OR (v_req.submission_group_id IS NOT NULL AND submission_group_id = v_req.submission_group_id AND status = 'SUBMITTED');

    SELECT * INTO v_req FROM verification.requests WHERE id = p_request_id;

    IF NOT COALESCE(p_is_voluntary_close, FALSE)
       AND v_had_active_lease
       AND v_prev_staff_id IS NOT NULL
       AND NOT staff.is_super_admin(v_prev_staff_id) THEN
        IF v_effective_cooldown > 0 THEN
            v_blocked_until := v_now + make_interval(mins => v_effective_cooldown);
        END IF;

        INSERT INTO verification.staff_queue_restrictions (
            request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
        ) VALUES (
            p_request_id,
            v_prev_staff_id,
            v_blocked_until,
            'UNLOCKED_BY_ADMIN',
            'UNLOCKED_BY_ADMIN',
            v_now
        )
        ON CONFLICT (request_id, staff_id) DO UPDATE SET
            blocked_until = EXCLUDED.blocked_until,
            reason_code = EXCLUDED.reason_code,
            pending_notice_type = EXCLUDED.pending_notice_type,
            notice_created_at = EXCLUDED.notice_created_at,
            updated_at = v_now;
    END IF;

    RETURN v_req;
END;
$function$;


CREATE OR REPLACE FUNCTION verification.takeover_request(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT false,
    p_cooldown_minutes integer DEFAULT 5)
 RETURNS verification.requests
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_active_count INTEGER;
    v_prev_staff_id UUID;
    v_prev_expires_at TIMESTAMPTZ;
    v_effective_cooldown INTEGER := LEAST(GREATEST(COALESCE(p_cooldown_minutes, 5), 0), 120);
    v_blocked_until TIMESTAMPTZ := NULL;
BEGIN
    IF p_timeout_minutes IS NULL OR p_timeout_minutes < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_TIMEOUT: timeout must be >= 1 minute';
    END IF;
    IF p_max_active IS NULL OR p_max_active < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_MAX_ACTIVE: max_active must be >= 1';
    END IF;

    IF NOT staff.is_super_admin(p_actor_staff_id) THEN
        RAISE EXCEPTION 'VERIFICATION_TAKEOVER_FORBIDDEN: Employee % lacks SUPER_ADMIN role', p_actor_staff_id;
    END IF;

    IF v_effective_cooldown > 0 THEN
        v_blocked_until := v_now + make_interval(mins => v_effective_cooldown);
    END IF;

    WITH target_group AS (
        SELECT submission_group_id
        FROM verification.requests
        WHERE id = p_request_id
    ),
    expired_local AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        CROSS JOIN target_group tg
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
          AND (
              r.id = p_request_id
              OR (tg.submission_group_id IS NOT NULL AND r.submission_group_id = tg.submission_group_id)
              OR r.assigned_staff_id = p_actor_staff_id
          )
        FOR UPDATE OF r
    ),
    updated_local AS (
        UPDATE verification.requests r
        SET assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = r.assignment_version + 1,
            review_draft_data = NULL,
            review_draft_notes = NULL
        FROM expired_local el
        WHERE r.id = el.id
        RETURNING el.id AS request_id, el.prev_staff_id
    )
    INSERT INTO verification.staff_queue_restrictions (
        request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
    )
    SELECT
        ul.request_id,
        ul.prev_staff_id,
        v_blocked_until,
        'EXPIRED',
        'EXPIRED',
        v_now
    FROM updated_local ul
    WHERE NOT staff.is_super_admin(ul.prev_staff_id)
    ON CONFLICT (request_id, staff_id) DO UPDATE SET
        blocked_until = EXCLUDED.blocked_until,
        reason_code = EXCLUDED.reason_code,
        pending_notice_type = EXCLUDED.pending_notice_type,
        notice_created_at = EXCLUDED.notice_created_at,
        updated_at = v_now;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_TAKEOVER_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF v_req.submission_group_id IS NOT NULL THEN
        PERFORM 1
        FROM verification.requests r
        WHERE r.submission_group_id = v_req.submission_group_id
          AND r.id <> p_request_id
          AND r.status = 'SUBMITTED'
        FOR UPDATE;
    END IF;

    IF NOT COALESCE(p_ignore_max_limit, FALSE) THEN
        SELECT COUNT(DISTINCT COALESCE(r.submission_group_id, r.id))::int INTO v_active_count
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id = p_actor_staff_id
          AND r.assignment_expires_at > v_now
          AND r.id <> p_request_id
          AND (v_req.submission_group_id IS NULL OR r.submission_group_id IS DISTINCT FROM v_req.submission_group_id);

        IF v_active_count >= p_max_active THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_MAX_ACTIVE_REACHED: Staff % already holds % active requests', p_actor_staff_id, v_active_count;
        END IF;
    END IF;

    v_prev_staff_id := v_req.assigned_staff_id;
    v_prev_expires_at := v_req.assignment_expires_at;

    UPDATE verification.requests
    SET assigned_staff_id = p_actor_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
       OR (v_req.submission_group_id IS NOT NULL AND submission_group_id = v_req.submission_group_id AND status = 'SUBMITTED');

    SELECT * INTO v_req FROM verification.requests WHERE id = p_request_id;

    IF v_prev_staff_id IS NOT NULL
       AND v_prev_staff_id <> p_actor_staff_id
       AND v_prev_expires_at IS NOT NULL
       AND v_prev_expires_at > v_now
       AND NOT staff.is_super_admin(v_prev_staff_id) THEN
        INSERT INTO verification.staff_queue_restrictions (
            request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
        ) VALUES (
            p_request_id,
            v_prev_staff_id,
            v_blocked_until,
            'TAKEN_OVER_BY_ADMIN',
            'TAKEN_OVER_BY_ADMIN',
            v_now
        )
        ON CONFLICT (request_id, staff_id) DO UPDATE SET
            blocked_until = EXCLUDED.blocked_until,
            reason_code = EXCLUDED.reason_code,
            pending_notice_type = EXCLUDED.pending_notice_type,
            notice_created_at = EXCLUDED.notice_created_at,
            updated_at = v_now;
    END IF;

    RETURN v_req;
END;
$function$;


CREATE OR REPLACE FUNCTION verification.close_request(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_closure_reason text DEFAULT NULL::text,
    p_expected_assignment_version integer DEFAULT NULL::integer)
 RETURNS uuid
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc_verif_status VARCHAR(25);
    v_clean_reason TEXT := NULLIF(btrim(p_closure_reason), '');
    v_group_ids UUID[];
BEGIN
    IF NOT staff.is_super_admin(p_actor_staff_id) THEN
        RAISE EXCEPTION 'VERIFICATION_CLOSE_FORBIDDEN: Employee % lacks SUPER_ADMIN role', p_actor_staff_id;
    END IF;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_CLOSE_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    SELECT ARRAY(
        SELECT r.id
        FROM verification.requests r
        WHERE r.id = p_request_id
           OR (v_req.submission_group_id IS NOT NULL AND r.submission_group_id = v_req.submission_group_id AND r.status = 'SUBMITTED')
        FOR UPDATE OF r
    ) INTO v_group_ids;

    UPDATE verification.requests
    SET status = 'CANCELLED',
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = ANY(v_group_ids);

    PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
    DELETE FROM documents.attachments WHERE request_id = ANY(v_group_ids);

    SELECT verification_status INTO v_acc_verif_status
    FROM identity.user_portal_accounts
    WHERE id = v_req.portal_account_id
    FOR UPDATE;

    IF v_acc_verif_status = 'UNDER_REVIEW' THEN
        IF v_req.request_type = 'DRIVER' THEN
            UPDATE identity.user_portal_accounts
            SET account_type = 'DRIVER',
                verification_status = 'UNVERIFIED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        ELSE
            UPDATE identity.user_portal_accounts
            SET verification_status = 'UNVERIFIED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        END IF;
    END IF;

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        'STAFF', p_actor_staff_id, NULL, 'VERIFICATION_CLOSED',
        'verification', 'requests', p_request_id,
        v_clean_reason,
        jsonb_build_object(
            'request_type', v_req.request_type,
            'portal_account_id', v_req.portal_account_id,
            'attempt_number', v_req.attempt_number,
            'submission_group_id', v_req.submission_group_id,
            'closed_request_ids', v_group_ids
        )
    );

    RETURN p_request_id;
END;
$function$;


CREATE OR REPLACE FUNCTION verification.reject_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_rejection_reason text,
    p_expected_assignment_version integer DEFAULT NULL::integer)
 RETURNS uuid
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc_verif_status VARCHAR(25);
    v_clean_reason TEXT := btrim(p_rejection_reason);
    v_now TIMESTAMPTZ := NOW();
    v_group_ids UUID[];
BEGIN
    IF v_clean_reason IS NULL OR length(v_clean_reason) = 0 THEN
        RAISE EXCEPTION 'Rejection reason is required and cannot be empty';
    END IF;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'Verification request % must be in SUBMITTED status to reject (current: %)',
            p_request_id, v_req.status;
    END IF;

    IF v_req.assigned_staff_id IS NOT NULL
       AND v_req.assigned_staff_id <> p_staff_id
       AND v_req.assignment_expires_at > v_now THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_CONFLICT: Verification request % is currently assigned to another officer', p_request_id;
    END IF;

    IF p_expected_assignment_version IS NOT NULL THEN
        IF v_req.assigned_staff_id IS DISTINCT FROM p_staff_id
           OR v_req.assignment_expires_at IS NULL
           OR v_req.assignment_expires_at <= v_now
           OR v_req.assignment_version <> p_expected_assignment_version THEN
            RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Verification request % assignment is no longer active or version mismatch', p_request_id;
        END IF;
    END IF;

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'Staff member % lacks verification.manage permission for % request %',
            p_staff_id, v_req.request_type, p_request_id;
    END IF;

    SELECT ARRAY(
        SELECT r.id
        FROM verification.requests r
        WHERE r.id = p_request_id
           OR (v_req.submission_group_id IS NOT NULL AND r.submission_group_id = v_req.submission_group_id AND r.status = 'SUBMITTED')
        FOR UPDATE OF r
    ) INTO v_group_ids;

    UPDATE verification.requests
    SET status = 'REJECTED',
        reviewed_by_staff_id = p_staff_id,
        reviewed_at = v_now,
        rejection_reason = v_clean_reason,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = ANY(v_group_ids);

    PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
    DELETE FROM documents.attachments WHERE request_id = ANY(v_group_ids);

    SELECT verification_status INTO v_acc_verif_status
    FROM identity.user_portal_accounts
    WHERE id = v_req.portal_account_id
    FOR UPDATE;

    IF v_acc_verif_status = 'UNDER_REVIEW' THEN
        IF v_req.request_type = 'DRIVER' THEN
            UPDATE identity.user_portal_accounts
            SET account_type = 'DRIVER',
                verification_status = 'REJECTED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        ELSE
            UPDATE identity.user_portal_accounts
            SET verification_status = 'REJECTED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        END IF;
    END IF;

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        'STAFF', p_staff_id, 'verification.manage', 'VERIFICATION_REJECTED',
        'verification', 'requests', p_request_id,
        v_clean_reason,
        jsonb_build_object(
            'request_type', v_req.request_type,
            'portal_account_id', v_req.portal_account_id,
            'attempt_number', v_req.attempt_number,
            'submission_group_id', v_req.submission_group_id,
            'rejected_request_ids', v_group_ids
        )
    );

    RETURN p_request_id;
END;
$function$;

COMMIT;
