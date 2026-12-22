-- Migration 12: Clear reviewer temporary drafts and notes whenever a request assignment is released,
-- expired, returned to queue, picked fresh, or taken over by SUPER_ADMIN.
BEGIN;

CREATE OR REPLACE FUNCTION verification.release_expired_assignments()
RETURNS integer
LANGUAGE plpgsql
AS $function$
DECLARE
    v_released_count INTEGER;
BEGIN
    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id IS NOT NULL
      AND assignment_expires_at <= NOW();

    GET DIAGNOSTICS v_released_count = ROW_COUNT;
    RETURN v_released_count;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.release_staff_assignments(p_staff_id uuid)
RETURNS integer
LANGUAGE plpgsql
AS $function$
DECLARE
    v_released_count INTEGER;
BEGIN
    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id = p_staff_id;

    GET DIAGNOSTICS v_released_count = ROW_COUNT;
    RETURN v_released_count;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.pick_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT false
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_active_count INTEGER;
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

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id = p_staff_id
      AND assignment_expires_at <= v_now;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF v_req.assigned_staff_id = p_staff_id
       AND v_req.assignment_expires_at IS NOT NULL
       AND v_req.assignment_expires_at > v_now THEN
        RETURN v_req;
    END IF;

    IF v_req.assigned_staff_id IS NOT NULL
       AND v_req.assigned_staff_id <> p_staff_id
       AND v_req.assignment_expires_at > v_now THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_ALREADY_ASSIGNED: Request % is already assigned', p_request_id;
    END IF;

    IF NOT COALESCE(p_ignore_max_limit, FALSE) THEN
        SELECT COUNT(*)::int INTO v_active_count
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id = p_staff_id
          AND r.assignment_expires_at > v_now
          AND r.id <> p_request_id;

        IF v_active_count >= p_max_active THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_MAX_ACTIVE_REACHED: Staff % already holds % active requests', p_staff_id, v_active_count;
        END IF;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = p_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.return_request_to_queue(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_expected_assignment_version integer DEFAULT NULL::integer,
    p_draft_data jsonb DEFAULT NULL::jsonb,
    p_notes text DEFAULT NULL::text
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_is_assignee BOOLEAN := FALSE;
    v_is_super_admin BOOLEAN := FALSE;
BEGIN
    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_RETURN_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    v_is_assignee := v_req.assigned_staff_id = p_actor_staff_id
        AND v_req.assignment_expires_at IS NOT NULL
        AND v_req.assignment_expires_at > v_now;
    v_is_super_admin := staff.is_super_admin(p_actor_staff_id);

    IF NOT v_is_assignee AND NOT v_is_super_admin THEN
        RAISE EXCEPTION 'VERIFICATION_RETURN_FORBIDDEN: Staff % cannot return request %', p_actor_staff_id, p_request_id;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.takeover_request(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT false
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_active_count INTEGER;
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

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id = p_actor_staff_id
      AND assignment_expires_at <= v_now;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_TAKEOVER_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF NOT COALESCE(p_ignore_max_limit, FALSE) THEN
        SELECT COUNT(*)::int INTO v_active_count
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id = p_actor_staff_id
          AND r.assignment_expires_at > v_now
          AND r.id <> p_request_id;

        IF v_active_count >= p_max_active THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_MAX_ACTIVE_REACHED: Staff % already holds % active requests', p_actor_staff_id, v_active_count;
        END IF;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = p_actor_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

UPDATE verification.requests
SET review_draft_data = NULL,
    review_draft_notes = NULL
WHERE status = 'SUBMITTED'
  AND assigned_staff_id IS NULL
  AND (review_draft_data IS NOT NULL OR review_draft_notes IS NOT NULL);

COMMIT;
