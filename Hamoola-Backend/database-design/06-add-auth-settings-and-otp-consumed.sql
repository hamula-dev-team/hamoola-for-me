-- ============================================================================
-- Hamoola Identity Slice 3: Auth Policies (`IDENTITY_AUTH`) + OTP Consumed Guard
-- Target: PostgreSQL 18 (hamoola)
-- Decisions Applied:
--   1. Add `consumed_at timestamptz NULL` on `identity.otp_verifications` +
--      CHECK constraint `chk_otp_consumed_after_verified` to guarantee each
--      setupToken can only be consumed once in `POST /set-password`.
--   2. Seed 4 dynamic `IDENTITY_AUTH` settings in `administration.system_settings`
--      so JWT Access Token lifetime, login lockout thresholds, and minimum
--      password length are configurable without code changes.
-- ============================================================================

BEGIN;

ALTER TABLE identity.otp_verifications
    ADD COLUMN IF NOT EXISTS consumed_at timestamp with time zone NULL;

ALTER TABLE identity.otp_verifications
    DROP CONSTRAINT IF EXISTS chk_otp_consumed_after_verified;

ALTER TABLE identity.otp_verifications
    ADD CONSTRAINT chk_otp_consumed_after_verified
    CHECK (consumed_at IS NULL OR (verified_at IS NOT NULL AND consumed_at >= verified_at));

INSERT INTO administration.system_settings (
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
    version
) VALUES
(
    'identity.auth.access_token_minutes',
    'IDENTITY_AUTH',
    'INTEGER',
    '60',
    '60',
    1,
    1440,
    'مدة صلاحية رمز الدخول (JWT)',
    'JWT Access Token Lifetime',
    'المدة الزمنية التي يظل خلالها رمز الدخول (Access Token) صالحاً قبل انتهائه.',
    'Lifetime in minutes for issued JWT access tokens before expiration.',
    'دقيقة',
    'minutes',
    true,
    false,
    1
),
(
    'identity.auth.max_failed_login_attempts',
    'IDENTITY_AUTH',
    'INTEGER',
    '5',
    '5',
    1,
    20,
    'الحد الأقصى لمحاولات الدخول الفاشلة',
    'Max Failed Login Attempts',
    'عدد محاولات كلمة المرور الخاطئة المتتالية قبل قفل الحساب مؤقتاً.',
    'Maximum consecutive failed password login attempts before temporary lockout.',
    'محاولات',
    'attempts',
    true,
    false,
    1
),
(
    'identity.auth.lockout_minutes',
    'IDENTITY_AUTH',
    'INTEGER',
    '15',
    '15',
    1,
    1440,
    'مدة القفل المؤقت بعد المحاولات الخاطئة',
    'Temporary Login Lockout Duration',
    'عدد الدقائق التي يُقفل فيها تسجيل الدخول مؤقتاً عند تجاوز حد المحاولات الفاشلة.',
    'Duration in minutes for temporary account lockout after exceeding failed login attempts.',
    'دقيقة',
    'minutes',
    true,
    false,
    1
),
(
    'identity.auth.password_min_length',
    'IDENTITY_AUTH',
    'INTEGER',
    '8',
    '8',
    6,
    64,
    'الحد الأدنى لطول كلمة المرور',
    'Minimum Password Length',
    'أقل عدد مسموح به من الأحرف عند تعيين كلمة مرور الحساب.',
    'Minimum number of characters required when setting an account password.',
    'أحرف',
    'characters',
    true,
    false,
    1
)
ON CONFLICT (key) DO NOTHING;

COMMIT;
