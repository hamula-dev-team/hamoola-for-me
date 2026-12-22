using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Staff.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddIdentityPermissionsAndMaxSessionsSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE rbac.permissions DROP CONSTRAINT IF EXISTS chk_permissions_domain_code;
                ALTER TABLE rbac.permissions
                    ADD CONSTRAINT chk_permissions_domain_code
                    CHECK (domain_code = btrim(upper(domain_code)) AND domain_code = ANY (ARRAY['STAFF'::text, 'RBAC'::text, 'SETTINGS'::text, 'AUDIT'::text, 'IDENTITY'::text, 'VERIFICATION'::text, 'PROFILES'::text, 'SHIPMENTS'::text, 'FINANCE'::text]));

                ALTER TABLE rbac.permissions DROP CONSTRAINT IF EXISTS chk_permissions_code_format;
                ALTER TABLE rbac.permissions
                    ADD CONSTRAINT chk_permissions_code_format
                    CHECK (code = btrim(lower(code)) AND code ~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$');

                INSERT INTO rbac.permissions (
                    code, domain_code, department_code, name_ar, name_en, description_ar, description_en, is_active
                ) VALUES
                ('identity.users.view', 'IDENTITY', 'CUSTOMER_SUPPORT', 'عرض حسابات الهوية', 'View Identity Users', 'الاطلاع على دليل حسابات الهوية وملف المستخدم وموافقات الشروط.', 'View identity users directory, user profile, and terms acceptances.', TRUE),
                ('identity.otp.support', 'IDENTITY', 'CUSTOMER_SUPPORT', 'دعم وتشخيص رموز التحقق', 'Support & Diagnose OTP', 'عرض تشخيص رموز التحقق دون كشف الرمز السري وفك حد الإرسال الساعي.', 'Inspect OTP diagnostics without secrets and reset hourly rate limit.', TRUE),
                ('identity.sessions.manage', 'IDENTITY', 'CUSTOMER_SUPPORT', 'إدارة جلسات المستخدمين', 'Manage User Sessions', 'عرض الجلسات النشطة وإنهاء جلسة محددة أو جميع جلسات المستخدم.', 'View active sessions and revoke a specific or all user sessions.', TRUE),
                ('identity.users.lock', 'IDENTITY', 'COMPLIANCE', 'قفل وفك قفل حسابات الهوية', 'Lock & Unlock Identity Users', 'تطبيق القفل الأمني المؤقت أو فك القفل أو تصفير قفل المحاولات الفوري.', 'Apply temporary security lock, unlock, or reset failed login lockout.', TRUE),
                ('identity.users.ban', 'IDENTITY', 'COMPLIANCE', 'حظر حسابات الهوية نهائياً', 'Ban Identity Users', 'حظر حساب المستخدم نهائياً على مستوى المنصة (وفك الحظر محصور بالمدير الأعلى).', 'Permanently ban identity user across platform (unban restricted to SuperAdmin).', TRUE),
                ('identity.accounts.suspend', 'IDENTITY', 'COMPLIANCE', 'تعليق دخول بوابات المستخدم', 'Suspend Portal Access', 'تعليق ورفع تعليق دخول حساب المستخدم في بوابة معاملاتية محددة.', 'Suspend and unsuspend user access for a specific transactional portal.', TRUE),
                ('identity.accounts.revoke', 'IDENTITY', 'COMPLIANCE', 'سحب صلاحية بوابة المستخدم', 'Revoke Portal Access', 'سحب صلاحية بوابة المستخدم نهائياً (والاستعادة محصورة بالمدير الأعلى).', 'Revoke user portal access (restore restricted to SuperAdmin).', TRUE),
                ('identity.deletion.manage', 'IDENTITY', 'EXECUTIVE', 'إدارة طلبات حذف الحسابات', 'Manage Account Deletion Requests', 'مراجعة طلبات حذف الحسابات واعتماد الحذف النهائي أو رفض الطلب.', 'Review account deletion requests and approve permanent deletion or reject.', TRUE),
                ('identity.terms.manage', 'IDENTITY', 'EXECUTIVE', 'إدارة الشروط والأحكام', 'Manage Terms & Conditions', 'إصدار وتفعيل نسخ الشروط والأحكام الجديدة لكل دور.', 'Publish and activate new terms and conditions versions per role.', TRUE),
                ('identity.portals.manage', 'IDENTITY', 'EXECUTIVE', 'إدارة البوابات المعاملاتية', 'Manage Transactional Portals', 'تفعيل وتعطيل البوابات المعاملاتية على مستوى المنصة.', 'Enable and disable transactional portals across the platform.', TRUE),
                ('identity.catalogs.manage', 'IDENTITY', 'EXECUTIVE', 'إدارة كتالوج الجنسيات العربية', 'Manage Supported Nationalities', 'إضافة وتعديل وتفعيل وتعطيل الجنسيات العربية المدعومة.', 'Create, update, enable, and disable supported Arab nationalities.', TRUE),
                ('identity.users.change_phone', 'IDENTITY', 'EXECUTIVE', 'تعديل رقم هاتف المستخدم', 'Change User Phone Number', 'تحديث رقم هاتف المستخدم من الدعم الفني مع إبطال الجلسات.', 'Update user phone number via support and revoke active sessions.', TRUE)
                ON CONFLICT (code) DO UPDATE SET
                    domain_code = EXCLUDED.domain_code,
                    department_code = EXCLUDED.department_code,
                    name_ar = EXCLUDED.name_ar,
                    name_en = EXCLUDED.name_en,
                    description_ar = EXCLUDED.description_ar,
                    description_en = EXCLUDED.description_en,
                    is_active = TRUE;

                INSERT INTO settings.entries (
                    key, category, value_type, value_text, default_value_text,
                    min_numeric_value, max_numeric_value,
                    name_ar, name_en, description_ar, description_en,
                    unit_ar, unit_en, is_editable, is_sensitive, version
                ) VALUES
                (
                    'identity.auth.max_active_sessions_shipper',
                    'IDENTITY_AUTH',
                    'INTEGER',
                    '3',
                    '3',
                    1,
                    20,
                    'الحد الأقصى للجلسات النشطة (الشاحن)',
                    'Max Active Sessions (Shipper)',
                    'الحد الأقصى لعدد الجلسات النشطة المتزامنة لحساب الشاحن قبل إنهاء أقدم جلسة.',
                    'Maximum concurrent active sessions allowed for a shipper account before revoking oldest.',
                    'جلسة',
                    'sessions',
                    TRUE,
                    FALSE,
                    1
                ),
                (
                    'identity.auth.max_active_sessions_driver',
                    'IDENTITY_AUTH',
                    'INTEGER',
                    '2',
                    '2',
                    1,
                    10,
                    'الحد الأقصى للجلسات النشطة (السائق)',
                    'Max Active Sessions (Driver)',
                    'الحد الأقصى لعدد الجلسات النشطة المتزامنة لحساب السائق قبل إنهاء أقدم جلسة.',
                    'Maximum concurrent active sessions allowed for a driver account before revoking oldest.',
                    'جلسة',
                    'sessions',
                    TRUE,
                    FALSE,
                    1
                ),
                (
                    'identity.auth.max_active_sessions_partner',
                    'IDENTITY_AUTH',
                    'INTEGER',
                    '5',
                    '5',
                    1,
                    25,
                    'الحد الأقصى للجلسات النشطة (شريك النقل)',
                    'Max Active Sessions (Partner)',
                    'الحد الأقصى لعدد الجلسات النشطة المتزامنة لحساب شريك النقل قبل إنهاء أقدم جلسة.',
                    'Maximum concurrent active sessions allowed for a transport partner account before revoking oldest.',
                    'جلسة',
                    'sessions',
                    TRUE,
                    FALSE,
                    1
                )
                ON CONFLICT (key) DO NOTHING;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DELETE FROM settings.entries
                WHERE key IN (
                    'identity.auth.max_active_sessions_shipper',
                    'identity.auth.max_active_sessions_driver',
                    'identity.auth.max_active_sessions_partner'
                );

                DELETE FROM rbac.role_permissions
                WHERE permission_code LIKE 'identity.%';

                DELETE FROM rbac.permissions
                WHERE code LIKE 'identity.%';

                ALTER TABLE rbac.permissions DROP CONSTRAINT IF EXISTS chk_permissions_code_format;
                ALTER TABLE rbac.permissions
                    ADD CONSTRAINT chk_permissions_code_format
                    CHECK (code = btrim(lower(code)) AND code ~ '^[a-z0-9_]+\.(view|manage)$');

                ALTER TABLE rbac.permissions DROP CONSTRAINT IF EXISTS chk_permissions_domain_code;
                ALTER TABLE rbac.permissions
                    ADD CONSTRAINT chk_permissions_domain_code
                    CHECK (domain_code = btrim(upper(domain_code)) AND domain_code = ANY (ARRAY['STAFF'::text, 'RBAC'::text, 'SETTINGS'::text, 'AUDIT'::text, 'VERIFICATION'::text, 'PROFILES'::text, 'SHIPMENTS'::text, 'FINANCE'::text]));
                """);
        }
    }
}
