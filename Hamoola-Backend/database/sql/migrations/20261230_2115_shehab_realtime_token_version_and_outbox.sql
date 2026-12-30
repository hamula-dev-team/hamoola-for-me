-- Idempotent Phase 1A migration: Account token_version, covering auth validation indexes,
-- and isolated transactional outbox tables for Identity and Staff modules (Rule 18 & Rule 19).
BEGIN;

-- ============================================================================
-- 1. Account Security Version (token_version) on identity.users & staff.employees
-- ============================================================================
ALTER TABLE identity.users
    ADD COLUMN IF NOT EXISTS token_version bigint NOT NULL DEFAULT 1;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = 'identity'
          AND t.relname = 'users'
          AND c.conname = 'chk_users_token_version_positive'
    ) THEN
        ALTER TABLE identity.users
            ADD CONSTRAINT chk_users_token_version_positive CHECK (token_version >= 1);
    END IF;
END $$;

ALTER TABLE staff.employees
    ADD COLUMN IF NOT EXISTS token_version bigint NOT NULL DEFAULT 1;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = 'staff'
          AND t.relname = 'employees'
          AND c.conname = 'chk_staff_employees_token_version_positive'
    ) THEN
        ALTER TABLE staff.employees
            ADD CONSTRAINT chk_staff_employees_token_version_positive CHECK (token_version >= 1);
    END IF;
END $$;

-- ============================================================================
-- 2. Deterministic Covering Partial Indexes (Index-Only Scan, no NOW())
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_identity_users_auth_validation
    ON identity.users (id)
    INCLUDE (token_version, global_status, locked_until);

CREATE INDEX IF NOT EXISTS idx_identity_trusted_devices_active_lookup
    ON identity.trusted_devices (id, user_id)
    INCLUDE (trust_expires_at, is_primary)
    WHERE (revoked_at IS NULL);

CREATE INDEX IF NOT EXISTS idx_identity_refresh_tokens_active_family
    ON identity.refresh_tokens (token_family_id)
    INCLUDE (user_id, trusted_device_id, expires_at)
    WHERE (revoked_at IS NULL);

CREATE INDEX IF NOT EXISTS idx_staff_employees_auth_validation
    ON staff.employees (id)
    INCLUDE (token_version, employment_status, locked_until);

CREATE INDEX IF NOT EXISTS idx_staff_refresh_tokens_active_family
    ON staff.refresh_tokens (token_family_id)
    INCLUDE (staff_id, expires_at)
    WHERE (revoked_at IS NULL);

-- ============================================================================
-- 3. Transactional Outbox Tables: identity.outbox_messages & staff.outbox_messages
-- ============================================================================
CREATE TABLE IF NOT EXISTS identity.outbox_messages (
    outbox_message_id uuid NOT NULL DEFAULT uuidv7(),
    message_id uuid NOT NULL DEFAULT uuidv7(),
    event_type text NOT NULL,
    destination text NOT NULL DEFAULT 'Administration'::text,
    source_operation_type text NOT NULL,
    source_operation_id uuid NOT NULL,
    payload_json jsonb NOT NULL,
    message_status text NOT NULL DEFAULT 'Pending'::text,
    attempt_count integer NOT NULL DEFAULT 0,
    max_attempts integer NOT NULL DEFAULT 5,
    next_retry_at_utc timestamp with time zone,
    last_attempt_at_utc timestamp with time zone,
    lease_token uuid,
    lease_expires_at_utc timestamp with time zone,
    worker_id text,
    published_at_utc timestamp with time zone,
    dead_lettered_at_utc timestamp with time zone,
    last_error_code text,
    last_error_message text,
    concurrency_version integer NOT NULL DEFAULT 1,
    created_at_utc timestamp with time zone NOT NULL DEFAULT now(),
    updated_at_utc timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT pk_identity_outbox_messages PRIMARY KEY (outbox_message_id),
    CONSTRAINT uq_identity_outbox_message_id UNIQUE (message_id),
    CONSTRAINT chk_identity_outbox_attempts CHECK (attempt_count >= 0 AND max_attempts >= 1 AND attempt_count <= max_attempts),
    CONSTRAINT chk_identity_outbox_dead_letter_ts CHECK ((message_status = 'DeadLetter'::text AND dead_lettered_at_utc IS NOT NULL) OR (message_status <> 'DeadLetter'::text AND dead_lettered_at_utc IS NULL)),
    CONSTRAINT chk_identity_outbox_payload CHECK (jsonb_typeof(payload_json) = 'object'::text),
    CONSTRAINT chk_identity_outbox_retry_ts CHECK ((message_status = 'RetryScheduled'::text AND next_retry_at_utc IS NOT NULL) OR (message_status <> 'RetryScheduled'::text AND next_retry_at_utc IS NULL)),
    CONSTRAINT chk_identity_outbox_status CHECK (message_status = ANY (ARRAY['Pending'::text, 'Publishing'::text, 'RetryScheduled'::text, 'Published'::text, 'DeadLetter'::text])),
    CONSTRAINT chk_identity_outbox_version CHECK (concurrency_version >= 1)
);

CREATE INDEX IF NOT EXISTS ix_identity_outbox_pending
    ON identity.outbox_messages (created_at_utc)
    WHERE (message_status = 'Pending'::text);

CREATE INDEX IF NOT EXISTS ix_identity_outbox_retry_due
    ON identity.outbox_messages (next_retry_at_utc)
    WHERE (message_status = 'RetryScheduled'::text);

CREATE INDEX IF NOT EXISTS ix_identity_outbox_dead_letter
    ON identity.outbox_messages (dead_lettered_at_utc DESC)
    WHERE (message_status = 'DeadLetter'::text);

CREATE TABLE IF NOT EXISTS staff.outbox_messages (
    outbox_message_id uuid NOT NULL DEFAULT uuidv7(),
    message_id uuid NOT NULL DEFAULT uuidv7(),
    event_type text NOT NULL,
    destination text NOT NULL DEFAULT 'Administration'::text,
    source_operation_type text NOT NULL,
    source_operation_id uuid NOT NULL,
    payload_json jsonb NOT NULL,
    message_status text NOT NULL DEFAULT 'Pending'::text,
    attempt_count integer NOT NULL DEFAULT 0,
    max_attempts integer NOT NULL DEFAULT 5,
    next_retry_at_utc timestamp with time zone,
    last_attempt_at_utc timestamp with time zone,
    lease_token uuid,
    lease_expires_at_utc timestamp with time zone,
    worker_id text,
    published_at_utc timestamp with time zone,
    dead_lettered_at_utc timestamp with time zone,
    last_error_code text,
    last_error_message text,
    concurrency_version integer NOT NULL DEFAULT 1,
    created_at_utc timestamp with time zone NOT NULL DEFAULT now(),
    updated_at_utc timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT pk_staff_outbox_messages PRIMARY KEY (outbox_message_id),
    CONSTRAINT uq_staff_outbox_message_id UNIQUE (message_id),
    CONSTRAINT chk_staff_outbox_attempts CHECK (attempt_count >= 0 AND max_attempts >= 1 AND attempt_count <= max_attempts),
    CONSTRAINT chk_staff_outbox_dead_letter_ts CHECK ((message_status = 'DeadLetter'::text AND dead_lettered_at_utc IS NOT NULL) OR (message_status <> 'DeadLetter'::text AND dead_lettered_at_utc IS NULL)),
    CONSTRAINT chk_staff_outbox_payload CHECK (jsonb_typeof(payload_json) = 'object'::text),
    CONSTRAINT chk_staff_outbox_retry_ts CHECK ((message_status = 'RetryScheduled'::text AND next_retry_at_utc IS NOT NULL) OR (message_status <> 'RetryScheduled'::text AND next_retry_at_utc IS NULL)),
    CONSTRAINT chk_staff_outbox_status CHECK (message_status = ANY (ARRAY['Pending'::text, 'Publishing'::text, 'RetryScheduled'::text, 'Published'::text, 'DeadLetter'::text])),
    CONSTRAINT chk_staff_outbox_version CHECK (concurrency_version >= 1)
);

CREATE INDEX IF NOT EXISTS ix_staff_outbox_pending
    ON staff.outbox_messages (created_at_utc)
    WHERE (message_status = 'Pending'::text);

CREATE INDEX IF NOT EXISTS ix_staff_outbox_retry_due
    ON staff.outbox_messages (next_retry_at_utc)
    WHERE (message_status = 'RetryScheduled'::text);

CREATE INDEX IF NOT EXISTS ix_staff_outbox_dead_letter
    ON staff.outbox_messages (dead_lettered_at_utc DESC)
    WHERE (message_status = 'DeadLetter'::text);

COMMIT;
