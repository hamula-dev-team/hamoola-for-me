-- ============================================================================
-- Hamoola Slice 2B-pre: OTP Delivery Provider Setting (DEV_PREVIEW / ANDROID_SMS_GATEWAY)
-- ============================================================================

INSERT INTO administration.system_settings (
    key, category, value_type, value_text, default_value_text,
    min_numeric_value, max_numeric_value,
    name_ar, name_en, description_ar, description_en, unit_ar, unit_en,
    is_editable, is_sensitive
) VALUES (
    'identity.otp.delivery_provider',
    'IDENTITY_OTP',
    'STRING',
    'DEV_PREVIEW',
    'DEV_PREVIEW',
    NULL, NULL,
    'مزود إرسال رموز التحقق (OTP)',
    'OTP Delivery Provider',
    'تحديد آلية إرسال رسائل OTP: وضع التجربة المحلي (DEV_PREVIEW) أو بوابة هاتف الأندرويد (ANDROID_SMS_GATEWAY).',
    'Selects OTP delivery mechanism: local preview mode (DEV_PREVIEW) or Android phone gateway (ANDROID_SMS_GATEWAY).',
    NULL, NULL,
    true, false
)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE administration.system_settings
    DROP CONSTRAINT IF EXISTS chk_system_settings_otp_delivery_provider;

ALTER TABLE administration.system_settings
    ADD CONSTRAINT chk_system_settings_otp_delivery_provider
    CHECK (
        key <> 'identity.otp.delivery_provider'
        OR value_text IN ('DEV_PREVIEW', 'ANDROID_SMS_GATEWAY')
    );
