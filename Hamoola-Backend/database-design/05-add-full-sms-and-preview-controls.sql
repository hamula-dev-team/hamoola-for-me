-- ============================================================================
-- Hamoola Slice 2B-ext: Full Dynamic Control for OTP Preview, SMS Gateway & Templates
-- Target: PostgreSQL 18 (hamoola)
-- ============================================================================

INSERT INTO administration.system_settings (
    key, category, value_type, value_text, default_value_text,
    min_numeric_value, max_numeric_value,
    name_ar, name_en, description_ar, description_en, unit_ar, unit_en,
    is_editable, is_sensitive
) VALUES
(
    'identity.otp.dev_preview_enabled',
    'IDENTITY_OTP',
    'BOOLEAN',
    'true',
    'true',
    NULL, NULL,
    'إظهار رمز التحقق التجريبي في بيئة التطوير',
    'Expose OTP Preview Code in Development',
    'يسمح بإرجاع الرمز في استجابة API أثناء التطوير المحلي فقط (محظور تلقائياً في بيئة الإنتاج).',
    'Allows returning devPreviewCode in non-production environments (always blocked in Production).',
    NULL, NULL,
    true, false
),
(
    'identity.otp.sms_brand_ar',
    'IDENTITY_OTP',
    'STRING',
    'حمولة',
    'حمولة',
    NULL, NULL,
    'اسم المنصة في الرسالة العربية',
    'Arabic SMS Brand Title',
    'العنوان أو اسم المنصة الذي يُعوض مكان {brand} في قالب الرسالة النصية العربية.',
    'Brand title substituted for {brand} inside Arabic OTP SMS messages.',
    NULL, NULL,
    true, false
),
(
    'identity.otp.sms_brand_en',
    'IDENTITY_OTP',
    'STRING',
    'Hamoola',
    'Hamoola',
    NULL, NULL,
    'اسم المنصة في الرسالة الإنجليزية',
    'English SMS Brand Title',
    'العنوان أو اسم المنصة الذي يُعوض مكان {brand} في قالب الرسالة النصية الإنجليزية.',
    'Brand title substituted for {brand} inside English OTP SMS messages.',
    NULL, NULL,
    true, false
),
(
    'identity.otp.sms_template_ar',
    'IDENTITY_OTP',
    'STRING',
    'رمز التحقق في {brand}: {code} صالح لـ {minutes} دقائق',
    'رمز التحقق في {brand}: {code} صالح لـ {minutes} دقائق',
    NULL, NULL,
    'قالب رسالة التحقق النصية (عربي)',
    'Arabic OTP SMS Template',
    'نص رسالة SMS بالعربية. المتغيرات المدعومة: {brand}, {code}, {minutes}, {seconds} ويجب أن يحتوي على {code}.',
    'Arabic SMS body template supporting {brand}, {code}, {minutes}, {seconds}; must contain {code}.',
    NULL, NULL,
    true, false
),
(
    'identity.otp.sms_template_en',
    'IDENTITY_OTP',
    'STRING',
    '{brand} verification code: {code} (valid {minutes}m)',
    '{brand} verification code: {code} (valid {minutes}m)',
    NULL, NULL,
    'قالب رسالة التحقق النصية (إنجليزي)',
    'English OTP SMS Template',
    'نص رسالة SMS بالإنجليزية. المتغيرات المدعومة: {brand}, {code}, {minutes}, {seconds} ويجب أن يحتوي على {code}.',
    'English SMS body template supporting {brand}, {code}, {minutes}, {seconds}; must contain {code}.',
    NULL, NULL,
    true, false
),
(
    'identity.sms_gateway.base_url',
    'SMS_GATEWAY',
    'STRING',
    'http://192.168.8.2:8080',
    'http://192.168.8.2:8080',
    NULL, NULL,
    'عنوان خادم بوابة SMS على الأندرويد',
    'Android SMS Gateway Base URL',
    'العنوان المحلي أو الرابط الكامل (URL) لتطبيق SMS Gateway for Android مثل http://192.168.8.2:8080.',
    'Base HTTP(S) URL of the SMS Gateway for Android server (e.g., http://192.168.8.2:8080).',
    NULL, NULL,
    true, false
),
(
    'identity.sms_gateway.timeout_seconds',
    'SMS_GATEWAY',
    'INTEGER',
    '10',
    '10',
    2, 60,
    'مهلة انتظار بوابة الرسائل',
    'SMS Gateway Request Timeout',
    'الحد الأقصى بالثواني لانتظار استجابة هاتف الأندرويد عند إرسال رسالة SMS.',
    'Maximum HTTP wait timeout in seconds when dispatching SMS via the Android gateway.',
    'ثانية', 'seconds',
    true, false
)
ON CONFLICT (key) DO NOTHING;

-- Switch active OTP delivery provider to ANDROID_SMS_GATEWAY as approved
UPDATE administration.system_settings
SET value_text = 'ANDROID_SMS_GATEWAY',
    version = version + 1
WHERE key = 'identity.otp.delivery_provider'
  AND value_text <> 'ANDROID_SMS_GATEWAY';

ALTER TABLE administration.system_settings
    DROP CONSTRAINT IF EXISTS chk_system_settings_boolean_values,
    DROP CONSTRAINT IF EXISTS chk_system_settings_sms_template_has_code,
    DROP CONSTRAINT IF EXISTS chk_system_settings_sms_gateway_url;

ALTER TABLE administration.system_settings
    ADD CONSTRAINT chk_system_settings_boolean_values
        CHECK (value_type <> 'BOOLEAN' OR (value_text IN ('true', 'false') AND default_value_text IN ('true', 'false'))),
    ADD CONSTRAINT chk_system_settings_sms_template_has_code
        CHECK (key NOT IN ('identity.otp.sms_template_ar', 'identity.otp.sms_template_en') OR position('{code}' in value_text) > 0),
    ADD CONSTRAINT chk_system_settings_sms_gateway_url
        CHECK (key <> 'identity.sms_gateway.base_url' OR value_text ~* '^https?://[^\s/$.?#].[^\s]*$');
