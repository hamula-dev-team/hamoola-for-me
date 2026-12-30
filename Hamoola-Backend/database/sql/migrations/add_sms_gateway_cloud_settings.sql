-- Idempotent migration: Add Cloud/Local Android SMS Gateway credentials and device_id settings to settings.entries
-- Safe to re-run multiple times. Passwords are left empty by default and must be configured via Admin UI (encrypted at rest).

ALTER TABLE settings.entries DROP CONSTRAINT IF EXISTS chk_system_settings_value_non_empty;
ALTER TABLE settings.entries ADD CONSTRAINT chk_system_settings_value_non_empty
    CHECK (
        is_sensitive = true
        OR key IN ('identity.sms_gateway.username', 'identity.sms_gateway.device_id')
        OR (length(btrim(value_text)) > 0 AND length(btrim(default_value_text)) > 0)
    );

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
    'identity.sms_gateway.username',
    'SMS_GATEWAY',
    'STRING',
    '',
    '',
    NULL,
    NULL,
    'اسم مستخدم بوابة الرسائل',
    'SMS Gateway Username',
    'اسم المستخدم للمصادقة الأساسية (Basic Auth) مع خادم بوابة الرسائل السحابي أو المحلي.',
    'Username for Basic authentication with the Cloud or local Android SMS Gateway server.',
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
    'identity.sms_gateway.password',
    'SMS_GATEWAY',
    'STRING',
    '',
    '',
    NULL,
    NULL,
    'كلمة مرور بوابة الرسائل',
    'SMS Gateway Password',
    'كلمة المرور المشفرة للمصادقة مع خادم بوابة الرسائل السحابي أو المحلي.',
    'Encrypted password for authenticating with the Cloud or local Android SMS Gateway server.',
    NULL,
    NULL,
    true,
    true,
    1,
    NULL,
    now(),
    now()
),
(
    'identity.sms_gateway.device_id',
    'SMS_GATEWAY',
    'STRING',
    '',
    '',
    NULL,
    NULL,
    'معرف الجهاز في بوابة الرسائل',
    'SMS Gateway Device ID',
    'معرف جهاز الأندرويد الاختياري لتوجيه الرسائل عبر بوابة sms-gate.app السحابية.',
    'Optional Android device ID used when routing messages through the Cloud sms-gate.app gateway.',
    NULL,
    NULL,
    true,
    false,
    1,
    NULL,
    now(),
    now()
)
ON CONFLICT (key) DO UPDATE SET
    category = EXCLUDED.category,
    value_type = EXCLUDED.value_type,
    name_ar = EXCLUDED.name_ar,
    name_en = EXCLUDED.name_en,
    description_ar = EXCLUDED.description_ar,
    description_en = EXCLUDED.description_en,
    is_editable = EXCLUDED.is_editable,
    is_sensitive = EXCLUDED.is_sensitive,
    updated_at = now();
