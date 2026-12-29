-- =============================================================================
-- Migration 17 (LOCAL TEMP NUMBER — coordinate final numbering with Shehab)
-- P0-1B: Operational Security Deposit Eligibility & 3-State MaxPendingBids Policy
-- Additive, idempotent, safe on both clean DB (00..17) and existing upgraded DB.
-- =============================================================================

-- 1. Configurable default pending bids cap for TransportPartner (initial = 50).
--    Existing system_settings rows preserve their historical settings_version and
--    IndependentDriver cap unchanged.
ALTER TABLE administration.system_settings
    ADD COLUMN IF NOT EXISTS max_pending_bids_per_transport_partner integer NOT NULL DEFAULT 50;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_ss_max_pending_bids_partner_positive'
          AND conrelid = 'administration.system_settings'::regclass
    ) THEN
        ALTER TABLE administration.system_settings
            ADD CONSTRAINT chk_ss_max_pending_bids_partner_positive
                CHECK (max_pending_bids_per_transport_partner >= 1);
    END IF;
END $$;

-- 2. Explicit 3-state MaxPendingBids mode on actor_operation_policies:
--      InheritDefault : max_pending_bids_override MUST be NULL
--      CustomLimit    : max_pending_bids_override MUST be >= 1
--      Unlimited      : max_pending_bids_override MUST be NULL (explicit admin decision only)
--    Conservative migration rules (initial upgrade only):
--      - Legacy NULL                                 -> InheritDefault (ZERO rows auto-converted to Unlimited)
--      - Untouched IndependentDriver baseline seed 5 -> InheritDefault (override cleared to NULL)
--        ONLY when ALL of these hold (do NOT rely on updated_by_admin_user_id IS NULL alone):
--          1) actor_role_code = 'IndependentDriver'
--          2) max_pending_bids_override = 5 (original baseline seed literal)
--          3) v_driver_default = 5 (global setting was NOT changed before migration, e.g. to 8)
--          4) updated_by_admin_user_id IS NULL
--          5) updated_at_utc is unmodified since creation (abs diff < 1s)
--          6) zero ActorOperationPolicy audit log entries reference IndependentDriver
--      - Any explicit or ambiguous value (e.g. seed 5 when global default is 8, or admin custom 5)
--                                                    -> CustomLimit (exact value preserved)
--      - Legacy value < 1                            -> RAISE EXCEPTION
--    Idempotency rule:
--      - If max_pending_bids_mode ALREADY exists, DO NOT overwrite ANY existing mode/override
--        (admin-configured Unlimited/CustomLimit/InheritDefault policies are NEVER reset on re-run).
DO $$
DECLARE
    v_mode_col_exists boolean;
    v_invalid_count integer;
    v_driver_default integer;
    v_has_driver_audit boolean := false;
    v_ambiguous_count integer := 0;
BEGIN
    SELECT max_pending_bids_per_independent_driver
    INTO v_driver_default
    FROM administration.system_settings
    WHERE is_current = true
    LIMIT 1;

    SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'administration'
          AND table_name = 'actor_operation_policies'
          AND column_name = 'max_pending_bids_mode'
    ) INTO v_mode_col_exists;

    IF NOT v_mode_col_exists THEN
        SELECT COUNT(*) INTO v_invalid_count
        FROM administration.actor_operation_policies
        WHERE max_pending_bids_override IS NOT NULL
          AND max_pending_bids_override < 1;

        IF v_invalid_count > 0 THEN
            RAISE EXCEPTION 'P0-1B migration aborted: found % row(s) in administration.actor_operation_policies with max_pending_bids_override < 1.', v_invalid_count;
        END IF;

        IF to_regclass('administration.admin_audit_log') IS NOT NULL THEN
            SELECT EXISTS (
                SELECT 1
                FROM administration.admin_audit_log
                WHERE target_entity_type = 'ActorOperationPolicy'
                  AND (
                      summary ILIKE '%IndependentDriver%'
                      OR COALESCE(new_state_json::text, '') ILIKE '%"IndependentDriver"%'
                      OR COALESCE(previous_state_json::text, '') ILIKE '%"IndependentDriver"%'
                  )
            ) INTO v_has_driver_audit;
        END IF;

        ALTER TABLE administration.actor_operation_policies
            ADD COLUMN max_pending_bids_mode text NOT NULL DEFAULT 'InheritDefault';

        UPDATE administration.actor_operation_policies
        SET
            max_pending_bids_mode = CASE
                WHEN max_pending_bids_override IS NULL THEN 'InheritDefault'
                WHEN actor_role_code = 'IndependentDriver'
                     AND max_pending_bids_override = 5
                     AND v_driver_default = 5
                     AND updated_by_admin_user_id IS NULL
                     AND abs(extract(epoch FROM (updated_at_utc - created_at_utc))) < 1
                     AND NOT v_has_driver_audit THEN 'InheritDefault'
                ELSE 'CustomLimit'
            END,
            max_pending_bids_override = CASE
                WHEN actor_role_code = 'IndependentDriver'
                     AND max_pending_bids_override = 5
                     AND v_driver_default = 5
                     AND updated_by_admin_user_id IS NULL
                     AND abs(extract(epoch FROM (updated_at_utc - created_at_utc))) < 1
                     AND NOT v_has_driver_audit THEN NULL
                ELSE max_pending_bids_override
            END;
    ELSE
        -- Pure idempotency: NEVER mutate existing modes or overrides on re-run.
        -- Emit a diagnostic notice if an ambiguous CustomLimit row lacks updated_by_admin_user_id.
        SELECT COUNT(*) INTO v_ambiguous_count
        FROM administration.actor_operation_policies
        WHERE actor_role_code = 'IndependentDriver'
          AND max_pending_bids_mode = 'CustomLimit'
          AND updated_by_admin_user_id IS NULL
          AND v_driver_default IS NOT NULL
          AND max_pending_bids_override = v_driver_default;

        IF v_ambiguous_count > 0 THEN
            RAISE NOTICE 'P0-1B migration 17 re-run: % IndependentDriver CustomLimit row(s) match system default (%) with updated_by_admin_user_id IS NULL; preserved unchanged for manual review.', v_ambiguous_count, v_driver_default;
        END IF;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_aop_max_pending_bids_mode'
          AND conrelid = 'administration.actor_operation_policies'::regclass
    ) THEN
        ALTER TABLE administration.actor_operation_policies
            ADD CONSTRAINT chk_aop_max_pending_bids_mode
                CHECK (max_pending_bids_mode IN ('InheritDefault', 'CustomLimit', 'Unlimited'));
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_aop_max_pending_bids_coupling'
          AND conrelid = 'administration.actor_operation_policies'::regclass
    ) THEN
        ALTER TABLE administration.actor_operation_policies
            ADD CONSTRAINT chk_aop_max_pending_bids_coupling
                CHECK (
                    (max_pending_bids_mode = 'InheritDefault' AND max_pending_bids_override IS NULL)
                    OR (max_pending_bids_mode = 'CustomLimit' AND max_pending_bids_override IS NOT NULL AND max_pending_bids_override >= 1)
                    OR (max_pending_bids_mode = 'Unlimited' AND max_pending_bids_override IS NULL)
                );
    END IF;
END $$;

-- 3. Partial index accelerating Pending bid count checks inside bidder advisory lock.
CREATE INDEX IF NOT EXISTS ix_bids_bidder_pending
    ON marketplace.bids (bidder_account_id)
    WHERE bid_status = 'Pending';
