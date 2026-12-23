-- ============================================================================
-- Hamoola Administration Auth: Staff Security Policies (`ADMIN_AUTH`)
-- Target: PostgreSQL 18 (hamoola)
-- Decisions Applied:
--   1. Dedicated `ADMIN_AUTH` settings category in `administration.system_settings`
--      isolated from external user policies (`IDENTITY_AUTH`).
--   2. Defaults: 30m JWT Access Token lifetime, 5 failed login attempts,
--      15m temporary lockout, and minimum 10-character staff passwords.
-- ============================================================================

BEGIN;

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
    'admin.auth.access_token_minutes',
    'ADMIN_AUTH',
    'INTEGER',
    '30',
    '30',
    5,
    480,
    'مدة صلاحية جلسة الموظفين (JWT)',
    'Admin Staff JWT Session Lifetime',
    'المدة الزمنية لصلاحية رمز دخول موظفي لوحة الإدارة قبل انتهاء الجلسة.',
    'Lifetime in minutes for internal admin staff JWT access tokens.',
    'دقيقة',
    'minutes',
    true,
    false,
    1
),
(
    'admin.auth.max_failed_login_attempts',
    'ADMIN_AUTH',
    'INTEGER',
    '5',
    '5',
    3,
    10,
    'الحد الأقصى لمحاولات دخول الموظفين الفاشلة',
    'Admin Max Failed Login Attempts',
    'عدد المحاولات الخاطئة المتتالية قبل قفل حساب الموظف مؤقتاً في لوحة الإدارة.',
    'Maximum consecutive failed login attempts before temporary lockout for admin staff.',
    'محاولات',
    'attempts',
    true,
    false,
    1
),
(
    'admin.auth.lockout_minutes',
    'ADMIN_AUTH',
    'INTEGER',
    '15',
    '15',
    5,
    1440,
    'مدة القفل المؤقت لحساب الموظف',
    'Admin Temporary Lockout Duration',
    'عدد الدقائق التي يُقفل فيها تسجيل دخول الموظف مؤقتاً بعد استنفاد المحاولات الخاطئة.',
    'Duration in minutes for temporary lockout after repeated failed admin logins.',
    'دقيقة',
    'minutes',
    true,
    false,
    1
),
(
    'admin.auth.password_min_length',
    'ADMIN_AUTH',
    'INTEGER',
    '10',
    '10',
    8,
    64,
    'الحد الأدنى لطول كلمة مرور الموظفين',
    'Admin Staff Minimum Password Length',
    'أقل عدد مسموح به من الأحرف لكلمات مرور موظفي لوحة الإدارة.',
    'Minimum character count required for internal admin staff passwords.',
    'أحرف',
    'characters',
    true,
    false,
    1
)
ON CONFLICT (key) DO NOTHING;

COMMIT;
