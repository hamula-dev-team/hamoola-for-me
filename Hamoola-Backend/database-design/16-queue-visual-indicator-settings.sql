-- ============================================================================
-- 16: Verification Queue Visual Status Indicators & Configurable Colors
--
-- Goals:
--   1. Seed 7 dynamic admin-controlled settings under `VERIFICATION_QUEUE` in
--      `settings.entries` to toggle & customize queue visual highlights/pulses:
--      - `verification.queue.indicators_enabled` (BOOLEAN, default true)
--      - `verification.queue.available_enabled`  (BOOLEAN, default true)
--      - `verification.queue.available_color`    (STRING, default #10B981)
--      - `verification.queue.in_review_enabled`  (BOOLEAN, default true)
--      - `verification.queue.in_review_color`    (STRING, default #F59E0B)
--      - `verification.queue.rejected_enabled`   (BOOLEAN, default true)
--      - `verification.queue.rejected_color`     (STRING, default #EF4444)
--   2. Enforce valid #RRGGBB hex color constraint at PostgreSQL level.
-- ============================================================================

BEGIN;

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
    'verification.queue.indicators_enabled',
    'VERIFICATION_QUEUE',
    'BOOLEAN',
    'true',
    'true',
    NULL,
    NULL,
    'تفعيل التمييز اللوني ووميض حالات الطابور',
    'Enable Queue Status Colors & Pulse',
    'تشغيل أو إيقاف التمييز اللوني ووميض المؤشرات على تبويبات طابور التوثيق والقائمة الجانبية بالكامل.',
    'Master switch to enable or disable status highlight colors and pulsing indicators across the verification queue and navigation sidebar.',
    NULL,
    NULL,
    true,
    false
),
(
    'verification.queue.available_enabled',
    'VERIFICATION_QUEUE',
    'BOOLEAN',
    'true',
    'true',
    NULL,
    NULL,
    'تفعيل تمييز الطلبات المتاحة',
    'Enable Available Queue Highlight',
    'إظهار اللون والوميض المخصص لتبويب ومؤشرات الطلبات المتاحة عند توفر طلبات بانتظار المراجعة.',
    'Show configured highlight color and pulsing indicator when unassigned requests are available.',
    NULL,
    NULL,
    true,
    false
),
(
    'verification.queue.available_color',
    'VERIFICATION_QUEUE',
    'STRING',
    '#10B981',
    '#10B981',
    NULL,
    NULL,
    'لون تمييز الطلبات المتاحة',
    'Available Requests Color',
    'اللون المعتمد لتمييز وميض «الطلبات المتاحة للمراجعة» (الافتراضي: الأخضر #10B981).',
    'Hex color used to highlight Available Verification Requests (default Emerald #10B981).',
    NULL,
    NULL,
    true,
    false
),
(
    'verification.queue.in_review_enabled',
    'VERIFICATION_QUEUE',
    'BOOLEAN',
    'true',
    'true',
    NULL,
    NULL,
    'تفعيل تمييز قيد الفحص لدى الموظفين',
    'Enable In-Review Team Highlight',
    'إظهار اللون والوميض المخصص لحالة «قيد الفحص لدى الموظفين» ومؤشر المراجعة النشطة.',
    'Show configured highlight color and pulsing indicator for active in-review assignments.',
    NULL,
    NULL,
    true,
    false
),
(
    'verification.queue.in_review_color',
    'VERIFICATION_QUEUE',
    'STRING',
    '#F59E0B',
    '#F59E0B',
    NULL,
    NULL,
    'لون تمييز قيد الفحص لدى الموظفين',
    'In-Review Team Color',
    'اللون المعتمد لتمييز حالة «قيد الفحص لدى الموظفين» (الافتراضي: الأصفر #F59E0B).',
    'Hex color used to highlight In-Review Team assignments (default Yellow/Amber #F59E0B).',
    NULL,
    NULL,
    true,
    false
),
(
    'verification.queue.rejected_enabled',
    'VERIFICATION_QUEUE',
    'BOOLEAN',
    'true',
    'true',
    NULL,
    NULL,
    'تفعيل تمييز الطلبات المرفوضة',
    'Enable Rejected Queue Highlight',
    'إظهار اللون المخصص لتمييز تبويب وشارات «الطلبات المرفوضة» عند وجود طلبات مرفوضة.',
    'Show configured highlight color on the Rejected Requests tab and badges when rejected requests exist.',
    NULL,
    NULL,
    true,
    false
),
(
    'verification.queue.rejected_color',
    'VERIFICATION_QUEUE',
    'STRING',
    '#EF4444',
    '#EF4444',
    NULL,
    NULL,
    'لون تمييز الطلبات المرفوضة',
    'Rejected Requests Color',
    'اللون المعتمد لتمييز حالة «المرفوضة» (الافتراضي: الأحمر #EF4444).',
    'Hex color used to highlight Rejected Verification Requests (default Red #EF4444).',
    NULL,
    NULL,
    true,
    false
)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE settings.entries
    DROP CONSTRAINT IF EXISTS chk_system_settings_queue_hex_color;

ALTER TABLE settings.entries
    ADD CONSTRAINT chk_system_settings_queue_hex_color
    CHECK (
        key NOT IN (
            'verification.queue.available_color',
            'verification.queue.in_review_color',
            'verification.queue.rejected_color'
        )
        OR (
            value_text ~ '^#[0-9A-Fa-f]{6}$'
            AND default_value_text ~ '^#[0-9A-Fa-f]{6}$'
        )
    );

COMMIT;
