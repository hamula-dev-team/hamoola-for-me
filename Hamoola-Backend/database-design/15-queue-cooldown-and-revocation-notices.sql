-- ============================================================================
-- 15: Queue Cooldown Setting, Staff Cooldown Restrictions & Revocation Notices
--
-- Goals:
--   1. Seed `verification.queue.cooldown_minutes` (default 5, range 0..120)
--      under `VERIFICATION_QUEUE` in `settings.entries`.
--   2. Create `verification.staff_queue_restrictions` to track per-(request, staff)
--      cooldowns and pending center-screen revocation/expiration notices.
--   3. Apply cooldown + pending notice ONLY on:
--      - SUPER_ADMIN Unlock (`return_request_to_queue` with `p_is_voluntary_close = false`)
--      - SUPER_ADMIN Takeover (`takeover_request`)
--      - Timer Expiration (`release_expired_assignments`)
--      Voluntary Close without decision (`p_is_voluntary_close = true` by active
--      assignee) unlocks cleanly with NO cooldown and NO notice.
--   4. Block `pick_request` during active cooldown (`VERIFICATION_PICK_COOLDOWN_ACTIVE`)
--      for regular officers (`SUPER_ADMIN` bypasses cooldowns).
--   5. Provide `verification.acknowledge_staff_notice` and clear `blocked_until`
--      when requests finalize (`APPROVED` / `REJECTED` / `CANCELLED`).
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. SEED: verification.queue.cooldown_minutes in settings.entries
-- ============================================================================
INSERT INTO settings.entries (
    key,
    category,
    value_type,
    value_text,
    default_value_text,
    min_numeric_value,
    max_numeric_value,
    name_ar,
    name_en,
    description_ar,
    description_en,
    unit_ar,
    unit_en,
    is_editable,
    is_sensitive
) VALUES (
    'verification.queue.cooldown_minutes',
    'VERIFICATION_QUEUE',
    'INTEGER',
    '5',
    '5',
    0,
    120,
    'مهلة إعادة الظهور للموظف بعد السحب أو الانتهاء',
    'Officer Cooldown After Unassign',
    'المدة بالدقائق التي يُمنع فيها الموظف مؤقتاً من رؤية أو استلام طلب توثيق بعد فك قفله أو سحبه إدارياً أو انتهاء مهلة مراجعته.',
    'Cooldown duration in minutes before an officer can see or pick the same verification request again after admin unlock, takeover, or timer expiration.',
    'دقيقة',
    'minutes',
    true,
    false
)
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- 2. TABLE: verification.staff_queue_restrictions
-- ============================================================================
CREATE TABLE IF NOT EXISTS verification.staff_queue_restrictions (
    request_id UUID NOT NULL REFERENCES verification.requests(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL,
    blocked_until TIMESTAMPTZ NULL,
    reason_code VARCHAR(40) NOT NULL CHECK (
        reason_code IN ('UNLOCKED_BY_ADMIN', 'TAKEN_OVER_BY_ADMIN', 'EXPIRED')
    ),
    pending_notice_type VARCHAR(40) NULL CHECK (
        pending_notice_type IS NULL
        OR pending_notice_type IN ('UNLOCKED_BY_ADMIN', 'TAKEN_OVER_BY_ADMIN', 'EXPIRED')
    ),
    notice_created_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT pk_staff_queue_restrictions PRIMARY KEY (request_id, staff_id)
);

CREATE INDEX IF NOT EXISTS idx_staff_queue_restrictions_staff_block
    ON verification.staff_queue_restrictions (staff_id, blocked_until)
    WHERE blocked_until IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_staff_queue_restrictions_staff_notice
    ON verification.staff_queue_restrictions (staff_id, notice_created_at)
    WHERE pending_notice_type IS NOT NULL;

DROP TRIGGER IF EXISTS trg_staff_queue_restrictions_set_updated_at ON verification.staff_queue_restrictions;
CREATE TRIGGER trg_staff_queue_restrictions_set_updated_at
    BEFORE UPDATE ON verification.staff_queue_restrictions
    FOR EACH ROW EXECUTE FUNCTION verification.set_updated_at();

-- Clear cooldown blocks (keep unacknowledged notices) when a request reaches a terminal status
CREATE OR REPLACE FUNCTION verification.clear_cooldown_on_request_finalized()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    IF OLD.status = 'SUBMITTED' AND NEW.status IN ('APPROVED', 'REJECTED', 'CANCELLED') THEN
        UPDATE verification.staff_queue_restrictions
        SET blocked_until = NULL
        WHERE request_id = NEW.id
          AND blocked_until IS NOT NULL;
    END IF;
    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_requests_clear_cooldown_on_finalize ON verification.requests;
CREATE TRIGGER trg_requests_clear_cooldown_on_finalize
    AFTER UPDATE OF status ON verification.requests
    FOR EACH ROW EXECUTE FUNCTION verification.clear_cooldown_on_request_finalized();

-- ============================================================================
-- 3. INTERNAL HELPER: Read effective cooldown minutes (0..120, default 5)
-- ============================================================================
CREATE OR REPLACE FUNCTION verification.get_cooldown_minutes()
RETURNS integer
LANGUAGE plpgsql
STABLE
AS $function$
DECLARE
    v_val INTEGER;
BEGIN
    SELECT NULLIF(btrim(value_text), '')::integer
    INTO v_val
    FROM settings.entries
    WHERE key = 'verification.queue.cooldown_minutes';

    RETURN LEAST(GREATEST(COALESCE(v_val, 5), 0), 120);
EXCEPTION
    WHEN OTHERS THEN
        RETURN 5;
END;
$function$;

-- ============================================================================
-- 4. FUNCTION: verification.release_expired_assignments()
-- ============================================================================
CREATE OR REPLACE FUNCTION verification.release_expired_assignments()
RETURNS integer
LANGUAGE plpgsql
AS $function$
DECLARE
    v_now TIMESTAMPTZ := NOW();
    v_cooldown_minutes INTEGER := verification.get_cooldown_minutes();
    v_blocked_until TIMESTAMPTZ := NULL;
    v_released_count INTEGER := 0;
BEGIN
    IF v_cooldown_minutes > 0 THEN
        v_blocked_until := v_now + make_interval(mins => v_cooldown_minutes);
    END IF;

    WITH expired_targets AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
        FOR UPDATE OF r
    ),
    updated_requests AS (
        UPDATE verification.requests r
        SET assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = r.assignment_version + 1,
            review_draft_data = NULL,
            review_draft_notes = NULL
        FROM expired_targets et
        WHERE r.id = et.id
        RETURNING et.id AS request_id, et.prev_staff_id
    ),
    upserted_restrictions AS (
        INSERT INTO verification.staff_queue_restrictions (
            request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
        )
        SELECT
            ur.request_id,
            ur.prev_staff_id,
            v_blocked_until,
            'EXPIRED',
            'EXPIRED',
            v_now
        FROM updated_requests ur
        WHERE NOT staff.is_super_admin(ur.prev_staff_id)
        ON CONFLICT (request_id, staff_id) DO UPDATE SET
            blocked_until = EXCLUDED.blocked_until,
            reason_code = EXCLUDED.reason_code,
            pending_notice_type = EXCLUDED.pending_notice_type,
            notice_created_at = EXCLUDED.notice_created_at,
            updated_at = v_now
        RETURNING 1
    )
    SELECT COUNT(*)::int INTO v_released_count FROM updated_requests;

    RETURN COALESCE(v_released_count, 0);
END;
$function$;

-- ============================================================================
-- 5. FUNCTION: verification.pick_request(...)
-- ============================================================================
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

    -- Flush expired assignments belonging to this request or this caller before evaluating lock/max
    WITH expired_local AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
          AND (r.id = p_request_id OR r.assigned_staff_id = p_staff_id)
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

    IF NOT v_is_super_admin THEN
        IF EXISTS (
            SELECT 1
            FROM verification.staff_queue_restrictions sr
            WHERE sr.request_id = p_request_id
              AND sr.staff_id = p_staff_id
              AND sr.blocked_until IS NOT NULL
              AND sr.blocked_until > v_now
        ) THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_COOLDOWN_ACTIVE: Request % is in cooldown for employee %', p_request_id, p_staff_id;
        END IF;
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

-- ============================================================================
-- 6. FUNCTION: verification.return_request_to_queue(...)
-- ============================================================================
DROP FUNCTION IF EXISTS verification.return_request_to_queue(uuid, uuid, integer, jsonb, text);

CREATE OR REPLACE FUNCTION verification.return_request_to_queue(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_expected_assignment_version integer DEFAULT NULL::integer,
    p_draft_data jsonb DEFAULT NULL::jsonb,
    p_notes text DEFAULT NULL::text,
    p_is_voluntary_close boolean DEFAULT false,
    p_cooldown_minutes integer DEFAULT 5
)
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

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    -- Apply cooldown + blocking center-screen notice ONLY on explicit SUPER_ADMIN unlock of a non-super-admin lease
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

-- ============================================================================
-- 7. FUNCTION: verification.takeover_request(...)
-- ============================================================================
DROP FUNCTION IF EXISTS verification.takeover_request(uuid, uuid, integer, integer, boolean);

CREATE OR REPLACE FUNCTION verification.takeover_request(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT false,
    p_cooldown_minutes integer DEFAULT 5
)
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

    -- Flush actor's or target request's expired lease first cleanly
    WITH expired_local AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
          AND (r.id = p_request_id OR r.assigned_staff_id = p_actor_staff_id)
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

    v_prev_staff_id := v_req.assigned_staff_id;
    v_prev_expires_at := v_req.assignment_expires_at;

    UPDATE verification.requests
    SET assigned_staff_id = p_actor_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id
    RETURNING * INTO v_req;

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

-- ============================================================================
-- 8. FUNCTION: verification.acknowledge_staff_notice(...)
-- ============================================================================
CREATE OR REPLACE FUNCTION verification.acknowledge_staff_notice(
    p_staff_id uuid,
    p_request_id uuid
)
RETURNS integer
LANGUAGE plpgsql
AS $function$
DECLARE
    v_cleared INTEGER := 0;
BEGIN
    UPDATE verification.staff_queue_restrictions
    SET pending_notice_type = NULL
    WHERE staff_id = p_staff_id
      AND request_id = p_request_id
      AND pending_notice_type IS NOT NULL;

    GET DIAGNOSTICS v_cleared = ROW_COUNT;
    RETURN COALESCE(v_cleared, 0);
END;
$function$;

COMMIT;
