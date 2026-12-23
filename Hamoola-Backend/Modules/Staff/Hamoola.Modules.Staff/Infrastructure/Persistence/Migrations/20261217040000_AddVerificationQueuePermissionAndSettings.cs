using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Staff.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddVerificationQueuePermissionAndSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                INSERT INTO staff.admin_permissions (
                    code, domain_code, department_code, name_ar, name_en, description_ar, description_en, is_active
                ) VALUES (
                    'verification.queue.manage',
                    'VERIFICATION',
                    'VERIFICATION',
                    'إدارة وتوزيع مهام التوثيق',
                    'Manage & Distribute Verification Queue',
                    'متابعة مراجعات الفريق النشطة وإرجاع الطلبات للقائمة أو تولي المراجعة أو إغلاق الطلبات إدارياً.',
                    'Monitor active team verification reviews, return requests to queue, take over reviews, or close requests administratively.',
                    TRUE
                )
                ON CONFLICT (code) DO UPDATE SET
                    domain_code = EXCLUDED.domain_code,
                    department_code = EXCLUDED.department_code,
                    name_ar = EXCLUDED.name_ar,
                    name_en = EXCLUDED.name_en,
                    description_ar = EXCLUDED.description_ar,
                    description_en = EXCLUDED.description_en,
                    is_active = TRUE;

                INSERT INTO staff.admin_permission_dependencies (
                    permission_code, required_permission_code, dependency_type, rationale_ar, rationale_en, is_active
                ) VALUES
                (
                    'verification.queue.manage',
                    'verification.requests.view',
                    'AUTO_IMPLIED',
                    'إدارة وتوزيع مهام التوثيق تتطلب الاطلاع على طلبات التوثيق أولاً.',
                    'Managing the verification queue requires permission to view verification requests.',
                    TRUE
                ),
                (
                    'verification.queue.manage',
                    'verification.requests.review',
                    'AUTO_IMPLIED',
                    'تولي المراجعة وتوجيه الطلبات يتطلب صلاحية مراجعة المسودات وطلب التعديل أو الرفض.',
                    'Taking over verification reviews requires permission to review drafts and request revisions or reject.',
                    TRUE
                )
                ON CONFLICT (permission_code, required_permission_code) DO UPDATE SET
                    dependency_type = EXCLUDED.dependency_type,
                    rationale_ar = EXCLUDED.rationale_ar,
                    rationale_en = EXCLUDED.rationale_en,
                    is_active = TRUE;

                INSERT INTO staff.admin_role_permissions (role_code, permission_code)
                VALUES ('SUPER_ADMIN', 'verification.queue.manage')
                ON CONFLICT (role_code, permission_code) DO NOTHING;

                INSERT INTO staff.system_settings (
                    key, category, value_type, value_text, default_value_text,
                    min_numeric_value, max_numeric_value,
                    name_ar, name_en, description_ar, description_en,
                    unit_ar, unit_en, is_editable, is_sensitive, version
                ) VALUES
                (
                    'verification.queue.review_timeout_minutes',
                    'VERIFICATION_QUEUE',
                    'INTEGER',
                    '20',
                    '20',
                    5,
                    180,
                    'مدة مراجعة الطلب الواحد',
                    'Single Request Review Timeout',
                    'المدة الزمنية المتاحة للموظف لإنهاء مراجعة الطلب قبل حفظ المسودة وإرجاع الطلب إلى القائمة المتاحة تلقائياً.',
                    'Duration in minutes an officer holds an active verification request before draft edits are saved and the request returns to the available queue.',
                    'دقيقة',
                    'minutes',
                    TRUE,
                    FALSE,
                    1
                ),
                (
                    'verification.queue.max_active_assignments_per_staff',
                    'VERIFICATION_QUEUE',
                    'INTEGER',
                    '1',
                    '1',
                    1,
                    10,
                    'الحد الأقصى للطلبات النشطة لكل موظف',
                    'Max Active Requests Per Officer',
                    'أقصى عدد من طلبات التوثيق التي يمكن للموظف مراجعتها في الوقت نفسه قبل إنهاء أو إرجاع مراجعته الحالية.',
                    'Maximum number of verification requests an officer can actively review concurrently.',
                    'طلب',
                    'requests',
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
                DELETE FROM staff.system_settings
                WHERE key IN (
                    'verification.queue.review_timeout_minutes',
                    'verification.queue.max_active_assignments_per_staff'
                );

                DELETE FROM staff.admin_role_permissions
                WHERE role_code = 'SUPER_ADMIN'
                  AND permission_code = 'verification.queue.manage';

                DELETE FROM staff.admin_permission_dependencies
                WHERE permission_code = 'verification.queue.manage';

                DELETE FROM staff.admin_permissions
                WHERE code = 'verification.queue.manage';
                """);
        }
    }
}
