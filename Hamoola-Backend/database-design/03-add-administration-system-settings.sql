-- ============================================================================
-- Hamoola Slice 2A: Administration System Settings + OTP Policy Seed
-- Target: PostgreSQL 18 (hamoola)
-- Decisions Applied:
--   1. Dedicated `administration.system_settings` table for dynamic, auditable
--      non-secret operational policies controlled via AdminWeb.
--   2. Reuses `administration.set_updated_at()` mechanical trigger only; all
--      business validation, permission checks, cache invalidation, and audit
--      logging run in C# (`Hamoola.Modules.Administration`).
--   3. Seeds permissions `administration.settings.view` & `administration.settings.manage`,
--      links `AUTO_IMPLIED` dependency, grants to `SUPER_ADMIN`, and seeds 6
--      `IDENTITY_OTP` settings protecting Android SMS Gateway SIM limits.
-- ============================================================================

CREATE TABLE IF NOT EXISTS administration.system_settings (
    key                 character varying(100) NOT NULL,
    category            character varying(40)  NOT NULL,
    value_type          character varying(20)  NOT NULL,
    value_text          text                   NOT NULL,
    default_value_text  text                   NOT NULL,
    min_numeric_value   numeric(18, 4)         NULL,
    max_numeric_value   numeric(18, 4)         NULL,
    name_ar             character varying(120) NOT NULL,
    name_en             character varying(120) NOT NULL,
    description_ar      text                   NULL,
    description_en      text                   NULL,
    unit_ar             character varying(30)  NULL,
    unit_en             character varying(30)  NULL,
    is_editable         boolean                NOT NULL DEFAULT true,
    is_sensitive        boolean                NOT NULL DEFAULT false,
    version             integer                NOT NULL DEFAULT 1,
    updated_by_staff_id uuid                   NULL,
    created_at          timestamp with time zone NOT NULL DEFAULT now(),
    updated_at          timestamp with time zone NOT NULL DEFAULT now(),

    CONSTRAINT pk_system_settings PRIMARY KEY (key),
    CONSTRAINT fk_system_settings_updated_by_staff
        FOREIGN KEY (updated_by_staff_id)
        REFERENCES administration.admin_staff (id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_system_settings_key_format
        CHECK (key = btrim(lower(key)) AND key ~ '^[a-z0-9_]+\.[a-z0-9_]+\.[a-z0-9_]+$'),
    CONSTRAINT chk_system_settings_category_format
        CHECK (category = btrim(upper(category)) AND category ~ '^[A-Z0-9_]{2,40}$'),
    CONSTRAINT chk_system_settings_value_type
        CHECK (value_type IN ('INTEGER', 'DECIMAL', 'BOOLEAN', 'STRING')),
    CONSTRAINT chk_system_settings_value_non_empty
        CHECK (length(btrim(value_text)) > 0 AND length(btrim(default_value_text)) > 0),
    CONSTRAINT chk_system_settings_names_non_empty
        CHECK (length(btrim(name_ar)) > 0 AND length(btrim(name_en)) > 0),
    CONSTRAINT chk_system_settings_bounds_valid
        CHECK (min_numeric_value IS NULL OR max_numeric_value IS NULL OR max_numeric_value >= min_numeric_value),
    CONSTRAINT chk_system_settings_integer_bounds
        CHECK (
            value_type <> 'INTEGER'
            OR (
                value_text ~ '^-?[0-9]+$'
                AND default_value_text ~ '^-?[0-9]+$'
                AND (min_numeric_value IS NULL OR value_text::numeric >= min_numeric_value)
                AND (max_numeric_value IS NULL OR value_text::numeric <= max_numeric_value)
                AND (min_numeric_value IS NULL OR default_value_text::numeric >= min_numeric_value)
                AND (max_numeric_value IS NULL OR default_value_text::numeric <= max_numeric_value)
            )
        ),
    CONSTRAINT chk_system_settings_version_positive
        CHECK (version >= 1),
    CONSTRAINT chk_system_settings_updated_after_created
        CHECK (updated_at >= created_at)
);

CREATE INDEX IF NOT EXISTS idx_system_settings_category
    ON administration.system_settings (category, key);

CREATE INDEX IF NOT EXISTS idx_system_settings_updated_by_staff
    ON administration.system_settings (updated_by_staff_id)
    WHERE updated_by_staff_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_system_settings_set_updated_at ON administration.system_settings;
CREATE TRIGGER trg_system_settings_set_updated_at
    BEFORE UPDATE ON administration.system_settings
    FOR EACH ROW EXECUTE FUNCTION administration.set_updated_at();

-- Permissions for viewing and managing system settings (EXECUTIVE / SUPER_ADMIN)
INSERT INTO administration.admin_permissions (
    code, domain_code, department_code, name_ar, name_en, description_ar, description_en, is_active
) VALUES
(
    'administration.settings.view',
    'ADMINISTRATION',
    'EXECUTIVE',
    'عرض إعدادات النظام',
    'View System Settings',
    'الاطلاع على إعدادات السياسات التشغيلية للمنصة مثل معايير رموز التحقق.',
    'View operational platform policy settings such as OTP parameters.',
    true
),
(
    'administration.settings.manage',
    'ADMINISTRATION',
    'EXECUTIVE',
    'تعديل إعدادات النظام',
    'Manage System Settings',
    'تعديل قيم إعدادات النظام غير السرية واستعادتها للقيم الافتراضية.',
    'Update non-sensitive system configuration values and restore defaults.',
    true
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO administration.admin_permission_dependencies (
    permission_code, required_permission_code, dependency_type, rationale_ar, rationale_en, is_active
) VALUES (
    'administration.settings.manage',
    'administration.settings.view',
    'AUTO_IMPLIED',
    'تعديل إعدادات النظام يستلزم القدرة على عرض الإعدادات الحالية أولاً.',
    'Managing system settings requires viewing current settings first.',
    true
)
ON CONFLICT (permission_code, required_permission_code) DO NOTHING;

INSERT INTO administration.admin_role_permissions (role_code, permission_code, granted_by_staff_id)
VALUES
    ('SUPER_ADMIN', 'administration.settings.view', NULL),
    ('SUPER_ADMIN', 'administration.settings.manage', NULL)
ON CONFLICT (role_code, permission_code) DO NOTHING;

-- Seed the 6 approved IDENTITY_OTP policy settings
INSERT INTO administration.system_settings (
    key, category, value_type, value_text, default_value_text,
    min_numeric_value, max_numeric_value,
    name_ar, name_en, description_ar, description_en, unit_ar, unit_en,
    is_editable, is_sensitive
) VALUES
(
    'identity.otp.code_length',
    'IDENTITY_OTP',
    'INTEGER',
    '6',
    '6',
    4, 8,
    'طول رمز التحقق (OTP)',
    'OTP Code Length',
    'عدد الأرقام المولّدة في رمز التحقق المرسل عبر رسالة SMS.',
    'Number of digits generated for SMS verification codes.',
    'أرقام', 'digits',
    true, false
),
(
    'identity.otp.expiry_seconds',
    'IDENTITY_OTP',
    'INTEGER',
    '300',
    '300',
    60, 1800,
    'مدة صلاحية رمز التحقق',
    'OTP Expiry Duration',
    'المدة الزمنية التي يبقى فيها رمز التحقق صالحاً قبل انتهائه بالثواني.',
    'Duration in seconds before an OTP code expires.',
    'ثانية', 'seconds',
    true, false
),
(
    'identity.otp.max_attempts',
    'IDENTITY_OTP',
    'INTEGER',
    '5',
    '5',
    3, 10,
    'الحد الأقصى لمحاولات إدخال الرمز',
    'OTP Max Verification Attempts',
    'أقصى عدد من المحاولات الخاطئة المسموحة لرمز التحقق الواحد قبل إغلاقه.',
    'Maximum failed attempts allowed per OTP challenge before locking it.',
    'محاولات', 'attempts',
    true, false
),
(
    'identity.otp.resend_cooldown_seconds',
    'IDENTITY_OTP',
    'INTEGER',
    '60',
    '60',
    30, 300,
    'مهلة الانتظار لإعادة إرسال الرمز',
    'OTP Resend Cooldown',
    'الفاصل الزمني الأدنى بالثواني بين طلبَي إرسال رمز لنفس الرقم لحماية شريحة الإرسال.',
    'Minimum interval in seconds between OTP send requests for the same phone number.',
    'ثانية', 'seconds',
    true, false
),
(
    'identity.otp.max_requests_per_hour',
    'IDENTITY_OTP',
    'INTEGER',
    '5',
    '5',
    2, 20,
    'الحد الأقصى لرسائل التحقق في الساعة',
    'Max OTP Requests Per Hour',
    'أقصى عدد من رسائل OTP المسموح بإرسالها لنفس الرقم خلال ساعة واحدة لحماية شريحة الأندرويد.',
    'Maximum OTP SMS requests permitted per phone number per hour to protect the SIM gateway.',
    'رسائل/ساعة', 'requests/hour',
    true, false
),
(
    'identity.otp.setup_token_minutes',
    'IDENTITY_OTP',
    'INTEGER',
    '15',
    '15',
    5, 60,
    'مدة صلاحية توكن إكمال كلمة المرور',
    'Password Setup Token Lifetime',
    'المدة بالدقائق التي يظل فيها التوكن المؤقت بعد تأكيد OTP صالحاً لتعيين كلمة المرور.',
    'Lifetime in minutes for the temporary post-OTP token used to set or reset a password.',
    'دقيقة', 'minutes',
    true, false
)
ON CONFLICT (key) DO NOTHING;
