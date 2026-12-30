-- Idempotent Phase 1 migration: Trusted Device Management separated from Refresh Tokens
-- Safe non-breaking rollout: keeps identity.users.primary_device_id until Backend code is updated (Phase 2).
BEGIN;

-- 1. Create identity.trusted_devices
CREATE TABLE IF NOT EXISTS identity.trusted_devices (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    device_id character varying(128) NOT NULL,
    device_name character varying(120) NOT NULL,
    device_model character varying(120),
    os_name character varying(60),
    client_platform character varying(30) NOT NULL,
    is_primary boolean NOT NULL DEFAULT false,
    trust_source character varying(32) NOT NULL,
    trust_expires_at timestamp with time zone,
    first_trusted_at timestamp with time zone NOT NULL DEFAULT now(),
    last_login_at timestamp with time zone NOT NULL DEFAULT now(),
    last_seen_ip character varying(64),
    revoked_at timestamp with time zone,
    revoke_reason character varying(64),
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now(),
    CONSTRAINT pk_identity_trusted_devices PRIMARY KEY (id),
    CONSTRAINT fk_identity_trusted_devices_user FOREIGN KEY (user_id)
        REFERENCES identity.users(id) ON DELETE CASCADE,
    CONSTRAINT chk_identity_trusted_devices_device_id_non_empty
        CHECK (length(btrim((device_id)::text)) > 0),
    CONSTRAINT chk_identity_trusted_devices_device_name_non_empty
        CHECK (length(btrim((device_name)::text)) > 0),
    CONSTRAINT chk_identity_trusted_devices_client_platform
        CHECK ((client_platform)::text = ANY (ARRAY['MOBILE_ANDROID'::text, 'MOBILE_IOS'::text, 'WEB'::text])),
    CONSTRAINT chk_identity_trusted_devices_trust_source
        CHECK ((trust_source)::text = ANY (ARRAY['INITIAL_REGISTRATION'::text, 'DEVICE_OTP'::text, 'ADMIN_RESET'::text])),
    CONSTRAINT chk_identity_trusted_devices_revoked_after_trusted
        CHECK (revoked_at IS NULL OR revoked_at >= first_trusted_at),
    CONSTRAINT chk_identity_trusted_devices_primary_no_expiry
        CHECK (NOT is_primary OR trust_expires_at IS NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_identity_trusted_devices_active_device
    ON identity.trusted_devices USING btree (user_id, device_id)
    WHERE (revoked_at IS NULL);

CREATE UNIQUE INDEX IF NOT EXISTS uq_identity_trusted_devices_single_primary
    ON identity.trusted_devices USING btree (user_id)
    WHERE (is_primary = true AND revoked_at IS NULL);

CREATE INDEX IF NOT EXISTS idx_identity_trusted_devices_user_list
    ON identity.trusted_devices USING btree (user_id, revoked_at, is_primary DESC, last_login_at DESC);

-- 2. Triggers on identity.trusted_devices
CREATE OR REPLACE FUNCTION identity.revoke_refresh_tokens_on_device_untrust() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL THEN
        UPDATE identity.refresh_tokens
        SET revoked_at = COALESCE(revoked_at, GREATEST(clock_timestamp(), created_at)),
            revoke_reason = COALESCE(revoke_reason, 'DEVICE_UNTRUSTED')
        WHERE trusted_device_id = NEW.id
          AND revoked_at IS NULL;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_trusted_devices_set_updated_at ON identity.trusted_devices;
CREATE TRIGGER trg_trusted_devices_set_updated_at
    BEFORE UPDATE ON identity.trusted_devices
    FOR EACH ROW EXECUTE FUNCTION identity.set_updated_at();

DROP TRIGGER IF EXISTS trg_trusted_devices_revoke_refresh_tokens ON identity.trusted_devices;
CREATE TRIGGER trg_trusted_devices_revoke_refresh_tokens
    AFTER UPDATE OF revoked_at ON identity.trusted_devices
    FOR EACH ROW EXECUTE FUNCTION identity.revoke_refresh_tokens_on_device_untrust();

-- 3. Extend identity.refresh_tokens
ALTER TABLE identity.refresh_tokens
    ADD COLUMN IF NOT EXISTS trusted_device_id uuid,
    ADD COLUMN IF NOT EXISTS device_name character varying(120);

ALTER TABLE identity.refresh_tokens
    ALTER COLUMN user_agent TYPE character varying(512);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_identity_refresh_tokens_trusted_device'
    ) THEN
        ALTER TABLE identity.refresh_tokens
            ADD CONSTRAINT fk_identity_refresh_tokens_trusted_device
            FOREIGN KEY (trusted_device_id)
            REFERENCES identity.trusted_devices(id)
            ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_identity_refresh_tokens_trusted_device
    ON identity.refresh_tokens USING btree (trusted_device_id, revoked_at, expires_at);

-- 4. Backfill existing primary devices from identity.users
INSERT INTO identity.trusted_devices (
    user_id,
    device_id,
    device_name,
    client_platform,
    is_primary,
    trust_source,
    trust_expires_at,
    first_trusted_at,
    last_login_at,
    last_seen_ip,
    created_at,
    updated_at
)
SELECT
    u.id,
    btrim(u.primary_device_id),
    CASE COALESCE(rt.client_platform, 'WEB')
        WHEN 'MOBILE_ANDROID' THEN 'Android Device'
        WHEN 'MOBILE_IOS' THEN 'iOS Device'
        ELSE 'Web Browser'
    END,
    CASE COALESCE(rt.client_platform, 'WEB')
        WHEN 'MOBILE_ANDROID' THEN 'MOBILE_ANDROID'
        WHEN 'MOBILE_IOS' THEN 'MOBILE_IOS'
        ELSE 'WEB'
    END,
    true,
    'INITIAL_REGISTRATION',
    NULL,
    COALESCE(rt.first_seen, u.created_at),
    COALESCE(rt.last_seen, u.last_login_at, u.created_at),
    rt.last_ip,
    u.created_at,
    now()
FROM identity.users u
LEFT JOIN LATERAL (
    SELECT
        r.client_platform,
        r.client_ip AS last_ip,
        MIN(r.created_at) OVER () AS first_seen,
        r.created_at AS last_seen
    FROM identity.refresh_tokens r
    WHERE r.user_id = u.id
      AND r.device_id = btrim(u.primary_device_id)
    ORDER BY r.created_at DESC
    LIMIT 1
) rt ON true
WHERE u.primary_device_id IS NOT NULL
  AND length(btrim(u.primary_device_id)) > 0
ON CONFLICT DO NOTHING;

-- Link existing refresh_tokens with matching active trusted_devices
UPDATE identity.refresh_tokens rt
SET trusted_device_id = td.id,
    device_name = COALESCE(rt.device_name, td.device_name)
FROM identity.trusted_devices td
WHERE td.user_id = rt.user_id
  AND td.device_id = btrim(rt.device_id)
  AND td.revoked_at IS NULL
  AND rt.device_id IS NOT NULL
  AND length(btrim(rt.device_id)) > 0
  AND rt.trusted_device_id IS NULL;

-- 5. Add IDENTITY_AUTH device trust policy settings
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
    is_sensitive,
    version,
    updated_by_staff_id,
    created_at,
    updated_at
)
VALUES
(
    'identity.auth.device_trust_enabled',
    'IDENTITY_AUTH',
    'BOOLEAN',
    'true',
    'true',
    NULL,
    NULL,
    'تفعيل اعتماد الأجهزة بالتحقق الموحّد (OTP)',
    'Enable Trusted Device Verification',
    'تفعيل أو تعطيل اشتراط رمز التحقق عند الدخول من جهاز جديد غير معتمد.',
    'Enable or disable OTP verification when signing in from a new untrusted device.',
    NULL,
    NULL,
    true,
    false,
    1,
    NULL,
    now(),
    now()
),
(
    'identity.auth.max_trusted_devices_shipper',
    'IDENTITY_AUTH',
    'INTEGER',
    '5',
    '5',
    1,
    20,
    'الحد الأقصى للأجهزة المعتمدة (الشاحن)',
    'Max Trusted Devices (Shipper)',
    'الحد الأقصى لعدد الأجهزة المعتمدة النشطة المسموح بها لحساب الشاحن.',
    'Maximum number of active trusted devices allowed per shipper account.',
    'جهاز',
    'devices',
    true,
    false,
    1,
    NULL,
    now(),
    now()
),
(
    'identity.auth.max_trusted_devices_driver',
    'IDENTITY_AUTH',
    'INTEGER',
    '3',
    '3',
    1,
    10,
    'الحد الأقصى للأجهزة المعتمدة (السائق)',
    'Max Trusted Devices (Driver)',
    'الحد الأقصى لعدد الأجهزة المعتمدة النشطة المسموح بها لحساب السائق.',
    'Maximum number of active trusted devices allowed per driver account.',
    'جهاز',
    'devices',
    true,
    false,
    1,
    NULL,
    now(),
    now()
),
(
    'identity.auth.max_trusted_devices_partner',
    'IDENTITY_AUTH',
    'INTEGER',
    '8',
    '8',
    1,
    30,
    'الحد الأقصى للأجهزة المعتمدة (شريك النقل)',
    'Max Trusted Devices (Partner)',
    'الحد الأقصى لعدد الأجهزة المعتمدة النشطة المسموح بها لحساب شريك النقل.',
    'Maximum number of active trusted devices allowed per transport partner account.',
    'جهاز',
    'devices',
    true,
    false,
    1,
    NULL,
    now(),
    now()
),
(
    'identity.auth.device_trust_ttl_days',
    'IDENTITY_AUTH',
    'INTEGER',
    '90',
    '90',
    7,
    365,
    'مدة صلاحية اعتماد الجهاز الثانوي (بالأيام)',
    'Secondary Device Trust TTL (Days)',
    'عدد الأيام التي يبقى فيها الجهاز الثانوي معتمداً قبل انتهاء صلاحية اعتماده تلقائياً.',
    'Number of days a secondary device remains trusted before trust expires automatically.',
    'يوم',
    'days',
    true,
    false,
    1,
    NULL,
    now(),
    now()
),
(
    'identity.auth.revoke_device_trust_on_password_reset',
    'IDENTITY_AUTH',
    'BOOLEAN',
    'true',
    'true',
    NULL,
    NULL,
    'إلغاء اعتماد الأجهزة الثانوية عند استعادة كلمة المرور',
    'Revoke Secondary Devices on Password Reset',
    'إلغاء اعتماد جميع الأجهزة الثانوية وإسقاط جلساتها تلقائياً عند استعادة كلمة المرور.',
    'Automatically untrust all secondary devices and revoke their sessions upon password reset.',
    NULL,
    NULL,
    true,
    false,
    1,
    NULL,
    now(),
    now()
)
ON CONFLICT (key) DO NOTHING;

COMMIT;
