-- ============================================================================
-- 17: Hybrid Refresh Tokens (Staff & Identity) + Central Lifetime Settings
--
-- Goals:
--   1. Create `staff.refresh_tokens` with per-device token_family_id, SHA-256
--      hash storage, and reuse detection support.
--   2. Create `identity.refresh_tokens` scoped to `users` + `user_portal_accounts`
--      with per-device platform/device_id isolation (Web + Flutter Mobile).
--   3. Seed `staff.auth.refresh_token_hours` and `identity.auth.refresh_token_days`
--      inside `settings.entries`.
--   4. Add/update PostgreSQL triggers to immediately revoke active refresh tokens
--      when an employee or external account leaves ACTIVE status.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. STAFF REFRESH TOKENS
-- ============================================================================
CREATE TABLE IF NOT EXISTS staff.refresh_tokens (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    staff_id uuid NOT NULL,
    token_family_id uuid NOT NULL,
    token_hash character varying(128) NOT NULL,
    client_platform character varying(24) NOT NULL DEFAULT 'WEB',
    device_id character varying(128),
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    revoked_at timestamp with time zone,
    replaced_by_token_id uuid,
    revoke_reason character varying(64),
    client_ip character varying(64),
    user_agent character varying(256),
    CONSTRAINT pk_staff_refresh_tokens PRIMARY KEY (id),
    CONSTRAINT fk_staff_refresh_tokens_staff FOREIGN KEY (staff_id)
        REFERENCES staff.employees(id) ON DELETE CASCADE,
    CONSTRAINT chk_staff_refresh_tokens_token_hash_non_empty CHECK (length(btrim(token_hash)) = 64),
    CONSTRAINT chk_staff_refresh_tokens_client_platform CHECK (client_platform IN ('WEB', 'MOBILE', 'MOBILE_ANDROID', 'MOBILE_IOS')),
    CONSTRAINT chk_staff_refresh_tokens_expires_after_created CHECK (expires_at > created_at),
    CONSTRAINT chk_staff_refresh_tokens_revoked_after_created CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_refresh_tokens_hash
    ON staff.refresh_tokens (token_hash);

CREATE INDEX IF NOT EXISTS idx_staff_refresh_tokens_active_staff
    ON staff.refresh_tokens (staff_id, expires_at)
    WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_staff_refresh_tokens_family
    ON staff.refresh_tokens (token_family_id);

-- Extend employee status propagation trigger to revoke active refresh tokens on suspension/leave/termination
CREATE OR REPLACE FUNCTION staff.propagate_employee_status()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.employment_status IS DISTINCT FROM OLD.employment_status
       AND NEW.employment_status <> 'ACTIVE' THEN
        UPDATE staff.refresh_tokens
        SET revoked_at = COALESCE(revoked_at, GREATEST(clock_timestamp(), created_at)),
            revoke_reason = COALESCE(revoke_reason, 'ACTOR_SUSPENDED')
        WHERE staff_id = NEW.id
          AND revoked_at IS NULL;
    END IF;

    IF NEW.employment_status = 'TERMINATED'
       AND OLD.employment_status IS DISTINCT FROM NEW.employment_status THEN
        UPDATE staff.employee_roles
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NEW.terminated_by_staff_id,
            revoked_at = GREATEST(NOW(), assigned_at)
        WHERE staff_id = NEW.id
          AND assignment_status = 'ACTIVE';

        UPDATE staff.employee_permissions
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NEW.terminated_by_staff_id,
            revoked_at = GREATEST(NOW(), granted_at)
        WHERE staff_id = NEW.id
          AND assignment_status = 'ACTIVE';
    END IF;

    RETURN NEW;
END;
$function$;

-- ============================================================================
-- 2. IDENTITY REFRESH TOKENS
-- ============================================================================
CREATE TABLE IF NOT EXISTS identity.refresh_tokens (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    portal_account_id uuid NOT NULL,
    token_family_id uuid NOT NULL,
    token_hash character varying(128) NOT NULL,
    client_platform character varying(24) NOT NULL DEFAULT 'WEB',
    device_id character varying(128),
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    revoked_at timestamp with time zone,
    replaced_by_token_id uuid,
    revoke_reason character varying(64),
    client_ip character varying(64),
    user_agent character varying(256),
    CONSTRAINT pk_identity_refresh_tokens PRIMARY KEY (id),
    CONSTRAINT fk_identity_refresh_tokens_user FOREIGN KEY (user_id)
        REFERENCES identity.users(id) ON DELETE CASCADE,
    CONSTRAINT fk_identity_refresh_tokens_account FOREIGN KEY (portal_account_id)
        REFERENCES identity.user_portal_accounts(id) ON DELETE CASCADE,
    CONSTRAINT chk_identity_refresh_tokens_token_hash_non_empty CHECK (length(btrim(token_hash)) = 64),
    CONSTRAINT chk_identity_refresh_tokens_client_platform CHECK (client_platform IN ('WEB', 'MOBILE', 'MOBILE_ANDROID', 'MOBILE_IOS')),
    CONSTRAINT chk_identity_refresh_tokens_expires_after_created CHECK (expires_at > created_at),
    CONSTRAINT chk_identity_refresh_tokens_revoked_after_created CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_identity_refresh_tokens_hash
    ON identity.refresh_tokens (token_hash);

CREATE INDEX IF NOT EXISTS idx_identity_refresh_tokens_active_user
    ON identity.refresh_tokens (user_id, expires_at)
    WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_identity_refresh_tokens_family
    ON identity.refresh_tokens (token_family_id);

CREATE OR REPLACE FUNCTION identity.revoke_refresh_tokens_on_user_freeze()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.global_status IS DISTINCT FROM OLD.global_status
       AND NEW.global_status <> 'ACTIVE' THEN
        UPDATE identity.refresh_tokens
        SET revoked_at = COALESCE(revoked_at, GREATEST(clock_timestamp(), created_at)),
            revoke_reason = COALESCE(revoke_reason, 'ACTOR_SUSPENDED')
        WHERE user_id = NEW.id
          AND revoked_at IS NULL;
    END IF;

    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_users_revoke_refresh_tokens ON identity.users;
CREATE TRIGGER trg_users_revoke_refresh_tokens
    AFTER UPDATE OF global_status ON identity.users
    FOR EACH ROW EXECUTE FUNCTION identity.revoke_refresh_tokens_on_user_freeze();

CREATE OR REPLACE FUNCTION identity.revoke_refresh_tokens_on_account_freeze()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.account_status IS DISTINCT FROM OLD.account_status
       AND NEW.account_status <> 'ACTIVE' THEN
        UPDATE identity.refresh_tokens
        SET revoked_at = COALESCE(revoked_at, GREATEST(clock_timestamp(), created_at)),
            revoke_reason = COALESCE(revoke_reason, 'ACTOR_SUSPENDED')
        WHERE portal_account_id = NEW.id
          AND revoked_at IS NULL;
    END IF;

    RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_user_portal_accounts_revoke_refresh_tokens ON identity.user_portal_accounts;
CREATE TRIGGER trg_user_portal_accounts_revoke_refresh_tokens
    AFTER UPDATE OF account_status ON identity.user_portal_accounts
    FOR EACH ROW EXECUTE FUNCTION identity.revoke_refresh_tokens_on_account_freeze();

-- ============================================================================
-- 3. CENTRAL SETTINGS (`settings.entries`)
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
) VALUES
(
    'staff.auth.refresh_token_hours',
    'STAFF_AUTH',
    'INTEGER',
    '12',
    '12',
    1,
    720,
    'مدة صلاحية رمز تجديد جلسة الموظف',
    'Staff Refresh Token Lifetime',
    'المدة الزمنية بالساعات التي يظل خلالها رمز التجديد الصامت للموظف صالحاً قبل طلب إعادة إدخال كلمة المرور.',
    'Duration in hours a staff member refresh token remains valid for silent session renewal before requiring re-authentication.',
    'ساعة',
    'hours',
    true,
    false
),
(
    'identity.auth.refresh_token_days',
    'IDENTITY_AUTH',
    'INTEGER',
    '14',
    '14',
    1,
    90,
    'مدة صلاحية رمز تجديد جلسة المستخدم',
    'Customer Refresh Token Lifetime',
    'المدة الزمنية بالأيام التي يظل خلالها رمز التجديد الصامت للعملاء (الويب والموبايل) صالحاً قبل طلب إعادة تسجيل الدخول.',
    'Duration in days a shipper, driver, or partner refresh token remains valid across Web and Mobile before requiring re-authentication.',
    'يوم',
    'days',
    true,
    false
)
ON CONFLICT (key) DO UPDATE SET
    category = EXCLUDED.category,
    value_type = EXCLUDED.value_type,
    default_value_text = EXCLUDED.default_value_text,
    min_numeric_value = EXCLUDED.min_numeric_value,
    max_numeric_value = EXCLUDED.max_numeric_value,
    name_ar = EXCLUDED.name_ar,
    name_en = EXCLUDED.name_en,
    description_ar = EXCLUDED.description_ar,
    description_en = EXCLUDED.description_en,
    unit_ar = EXCLUDED.unit_ar,
    unit_en = EXCLUDED.unit_en,
    is_editable = EXCLUDED.is_editable,
    is_sensitive = EXCLUDED.is_sensitive;

COMMIT;
