-- ============================================================================
-- 11: Comprehensive Clean Schema Refactor, RBAC View/Manage Simplification,
--     and Complete Removal of Vehicles
--
-- Target Clean Schemas (8 isolated schemas, keeping `administration` empty):
--   1. identity     (renames arab_nationalities -> nationalities)
--   2. staff        (employees, employee_roles, employee_permissions, seq_employee_code)
--   3. rbac         (departments, roles, permissions, role_permissions — NO dependencies)
--   4. settings     (entries — independent from administration/staff FKs, STAFF_AUTH)
--   5. audit        (logs — generalized actor_type/actor_id, append-only)
--   6. verification (requests, id_drafts, driver_drafts, company_drafts — NO vehicle_drafts/target_vehicle_id)
--   7. documents    (attachments — separated from verification.request_documents, NO vehicle doc types)
--   8. profiles     (identities, shippers, companies, drivers, partners — DROPS profiles.vehicles)
-- ============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS rbac;
CREATE SCHEMA IF NOT EXISTS settings;
CREATE SCHEMA IF NOT EXISTS audit;
CREATE SCHEMA IF NOT EXISTS documents;

-- ============================================================================
-- 1. SCHEMA: identity (arab_nationalities -> nationalities)
-- ============================================================================
DO $do$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'identity' AND table_name = 'arab_nationalities'
    ) THEN
        ALTER TABLE identity.arab_nationalities RENAME TO nationalities;
    END IF;
END
$do$;

ALTER INDEX IF EXISTS identity.pk_arab_nationalities RENAME TO pk_nationalities;
ALTER INDEX IF EXISTS identity.idx_arab_nationalities_active_order RENAME TO idx_nationalities_active_order;
ALTER INDEX IF EXISTS identity.uq_arab_nationalities_name_ar RENAME TO uq_nationalities_name_ar;
ALTER INDEX IF EXISTS identity.uq_arab_nationalities_name_en RENAME TO uq_nationalities_name_en;

-- ============================================================================
-- 2. CLEAN DROP OF VEHICLES & OBSOLETE DEPENDENCIES BEFORE MOVES
-- ============================================================================
DROP TABLE IF EXISTS profiles.vehicles CASCADE;
DROP FUNCTION IF EXISTS profiles.validate_vehicle_profile() CASCADE;

DROP TABLE IF EXISTS verification.vehicle_drafts CASCADE;

DROP TRIGGER IF EXISTS trg_admin_staff_permissions_sync_dependencies ON staff.admin_staff_permissions;
DROP FUNCTION IF EXISTS staff.sync_admin_staff_permission_dependencies() CASCADE;
DROP FUNCTION IF EXISTS staff.validate_admin_permission_dependency() CASCADE;
DROP TABLE IF EXISTS staff.admin_permission_dependencies CASCADE;

-- Drop old staff/audit triggers cleanly so data migration runs smoothly, then recreate clean ones
DROP TRIGGER IF EXISTS trg_admin_departments_set_updated_at ON staff.admin_departments;
DROP TRIGGER IF EXISTS trg_admin_roles_protect_system ON staff.admin_roles;
DROP TRIGGER IF EXISTS trg_admin_roles_set_updated_at ON staff.admin_roles;
DROP TRIGGER IF EXISTS trg_admin_permissions_set_updated_at ON staff.admin_permissions;
DROP TRIGGER IF EXISTS trg_admin_permissions_validate ON staff.admin_permissions;
DROP TRIGGER IF EXISTS trg_admin_role_permissions_validate ON staff.admin_role_permissions;
DROP TRIGGER IF EXISTS trg_admin_staff_propagate_status ON staff.admin_staff;
DROP TRIGGER IF EXISTS trg_admin_staff_set_updated_at ON staff.admin_staff;
DROP TRIGGER IF EXISTS trg_admin_staff_validate ON staff.admin_staff;
DROP TRIGGER IF EXISTS trg_admin_staff_roles_set_updated_at ON staff.admin_staff_roles;
DROP TRIGGER IF EXISTS trg_admin_staff_roles_validate ON staff.admin_staff_roles;
DROP TRIGGER IF EXISTS trg_admin_staff_permissions_set_updated_at ON staff.admin_staff_permissions;
DROP TRIGGER IF EXISTS trg_admin_staff_permissions_validate ON staff.admin_staff_permissions;
DROP TRIGGER IF EXISTS trg_admin_audit_logs_immutable ON staff.admin_audit_logs;
DROP TRIGGER IF EXISTS trg_system_settings_set_updated_at ON staff.system_settings;

-- Drop cross-table FKs that block schema isolation or permission code replacement
ALTER TABLE staff.admin_audit_logs DROP CONSTRAINT IF EXISTS fk_aal_actor_staff;
ALTER TABLE staff.admin_audit_logs DROP CONSTRAINT IF EXISTS fk_aal_permission_used;
ALTER TABLE staff.system_settings DROP CONSTRAINT IF EXISTS fk_system_settings_updated_by_staff;

-- ============================================================================
-- 3. SCHEMAS: rbac & staff
-- ============================================================================
ALTER TABLE staff.admin_departments SET SCHEMA rbac;
ALTER TABLE rbac.admin_departments RENAME TO departments;

ALTER TABLE staff.admin_roles SET SCHEMA rbac;
ALTER TABLE rbac.admin_roles RENAME TO roles;

ALTER TABLE staff.admin_permissions SET SCHEMA rbac;
ALTER TABLE rbac.admin_permissions RENAME TO permissions;

ALTER TABLE staff.admin_role_permissions SET SCHEMA rbac;
ALTER TABLE rbac.admin_role_permissions RENAME TO role_permissions;

ALTER TABLE staff.admin_staff RENAME TO employees;
ALTER SEQUENCE IF EXISTS staff.seq_admin_staff_employee_code RENAME TO seq_employee_code;
ALTER TABLE staff.admin_staff_roles RENAME TO employee_roles;
ALTER TABLE staff.admin_staff_permissions RENAME TO employee_permissions;

-- Clean dependency columns from staff.employee_permissions
ALTER TABLE staff.employee_permissions DROP CONSTRAINT IF EXISTS fk_asp_source_permission;
ALTER TABLE staff.employee_permissions DROP CONSTRAINT IF EXISTS chk_asp_grant_source;
ALTER TABLE staff.employee_permissions DROP CONSTRAINT IF EXISTS chk_asp_source_permission_consistency;
DROP INDEX IF EXISTS staff.idx_asp_source_permission;
DROP INDEX IF EXISTS staff.uq_asp_active_grant;

DELETE FROM staff.employee_permissions
WHERE grant_source = 'DEPENDENCY'
   OR permission_code = 'verification.queue.manage';

ALTER TABLE staff.employee_permissions DROP COLUMN IF EXISTS grant_source;
ALTER TABLE staff.employee_permissions DROP COLUMN IF EXISTS source_permission_code;

ALTER TABLE staff.employee_permissions DROP CONSTRAINT IF EXISTS chk_asp_revocation_lifecycle;
ALTER TABLE staff.employee_permissions
    ADD CONSTRAINT chk_employee_permissions_revocation_lifecycle
    CHECK (
        (assignment_status = 'ACTIVE' AND revoked_by_staff_id IS NULL AND revoked_at IS NULL)
        OR (
            assignment_status = 'REVOKED'
            AND revoked_at IS NOT NULL
            AND revoked_at >= granted_at
            AND (
                revoked_by_staff_id IS NOT NULL
                OR revoke_reason LIKE 'AUTO_STAFF_STATUS:%'
                OR revoke_reason LIKE 'AUTO_DEPARTMENT_TRANSFER:%'
            )
        )
    );

CREATE UNIQUE INDEX IF NOT EXISTS uq_employee_permissions_active_grant
    ON staff.employee_permissions (staff_id, permission_code)
    WHERE assignment_status = 'ACTIVE';

-- Drop strict permission FK temporarily while migrating permission codes to view/manage
ALTER TABLE rbac.role_permissions DROP CONSTRAINT IF EXISTS fk_arp_permission;
ALTER TABLE staff.employee_permissions DROP CONSTRAINT IF EXISTS fk_asp_permission;

-- Clear old permissions first before updating check constraints
TRUNCATE TABLE rbac.role_permissions;
DELETE FROM rbac.permissions;

-- Update check constraints on rbac.permissions to allow 2-part codes (`staff.view`) & clean domains
ALTER TABLE rbac.permissions DROP CONSTRAINT IF EXISTS chk_admin_permissions_code_format;
ALTER TABLE rbac.permissions
    ADD CONSTRAINT chk_permissions_code_format
    CHECK (code::text = btrim(lower(code::text)) AND code::text ~ '^[a-z0-9_]+\.(view|manage)$');

ALTER TABLE rbac.permissions DROP CONSTRAINT IF EXISTS chk_admin_permissions_domain_code;
ALTER TABLE rbac.permissions
    ADD CONSTRAINT chk_permissions_domain_code
    CHECK (
        domain_code::text = btrim(upper(domain_code::text))
        AND domain_code::text IN ('STAFF', 'RBAC', 'SETTINGS', 'AUDIT', 'VERIFICATION', 'PROFILES', 'SHIPMENTS', 'FINANCE')
    );

-- Remap existing employee_permissions history to new clean codes
UPDATE staff.employee_permissions
SET permission_code = CASE permission_code
    WHEN 'administration.staff.view' THEN 'staff.view'
    WHEN 'administration.staff.manage' THEN 'staff.manage'
    WHEN 'administration.roles.manage' THEN 'rbac.manage'
    WHEN 'administration.settings.view' THEN 'settings.view'
    WHEN 'administration.settings.manage' THEN 'settings.manage'
    WHEN 'administration.audit_logs.view' THEN 'audit.view'
    WHEN 'verification.requests.view' THEN 'verification.view'
    WHEN 'verification.requests.review' THEN 'verification.manage'
    WHEN 'verification.shippers.approve' THEN 'verification.manage'
    WHEN 'verification.drivers.approve' THEN 'verification.manage'
    WHEN 'verification.partners.approve' THEN 'verification.manage'
    WHEN 'verification.entities.status_manage' THEN 'profiles.manage'
    ELSE permission_code
END;

-- Deduplicate any active grants after collapsing verification.* -> verification.manage
DELETE FROM staff.employee_permissions a
USING staff.employee_permissions b
WHERE a.id > b.id
  AND a.staff_id = b.staff_id
  AND a.permission_code = b.permission_code
  AND a.assignment_status = 'ACTIVE'
  AND b.assignment_status = 'ACTIVE';

-- Rebuild clean rbac.permissions catalog (11 view/manage permissions)

INSERT INTO rbac.permissions (
    code, domain_code, department_code, name_ar, name_en, description_ar, description_en, is_active
) VALUES
    ('staff.view', 'STAFF', 'EXECUTIVE',
     'عرض الموظفين', 'View Staff',
     'الاطلاع على دليل الموظفين وحالاتهم الوظيفية.',
     'View the employee directory and employment statuses.', TRUE),

    ('staff.manage', 'STAFF', 'EXECUTIVE',
     'إدارة الموظفين', 'Manage Staff',
     'إضافة الموظفين وتعديل حالاتهم الوظيفية وإعادة تعيين كلمات المرور.',
     'Create employees, update employment statuses, and reset passwords.', TRUE),

    ('rbac.view', 'RBAC', 'EXECUTIVE',
     'عرض الأقسام والأدوار', 'View Departments & Roles',
     'الاطلاع على الأقسام الإدارية والأدوار ومصفوفة الصلاحيات.',
     'View administrative departments, roles, and permission assignments.', TRUE),

    ('rbac.manage', 'RBAC', 'EXECUTIVE',
     'إدارة الأدوار والصلاحيات', 'Manage Roles & Permissions',
     'تعيين وسحب الأدوار والصلاحيات الإضافية للموظفين.',
     'Assign and revoke employee roles and additional permissions.', TRUE),

    ('settings.view', 'SETTINGS', 'EXECUTIVE',
     'عرض إعدادات النظام', 'View Settings',
     'الاطلاع على إعدادات المصادقة والرسائل وطابور المراجعة.',
     'View authentication, SMS gateway, and verification queue settings.', TRUE),

    ('settings.manage', 'SETTINGS', 'EXECUTIVE',
     'إدارة إعدادات النظام', 'Manage Settings',
     'تعديل إعدادات النظام أو استعادتها للقيم الافتراضية.',
     'Update platform settings and restore default values.', TRUE),

    ('audit.view', 'AUDIT', 'COMPLIANCE',
     'عرض سجل التدقيق', 'View Audit Logs',
     'الاطلاع على السجل العام للعمليات والاعتمادات والرفض.',
     'View the platform audit log for actions, approvals, and rejections.', TRUE),

    ('verification.view', 'VERIFICATION', 'VERIFICATION',
     'عرض طلبات التوثيق', 'View Verification Requests',
     'الاطلاع على طلبات التوثيق المتاحة والخاصة بالموظف.',
     'View available verification requests and assigned reviews.', TRUE),

    ('verification.manage', 'VERIFICATION', 'VERIFICATION',
     'مراجعة واعتماد التوثيق', 'Review & Approve Verification',
     'حجز الطلبات ومراجعتها واعتماد أو رفض حسابات الشاحنين والسائقين والشركات.',
     'Claim, review, approve, or reject shipper, driver, and partner verification requests.', TRUE),

    ('profiles.view', 'PROFILES', 'COMPLIANCE',
     'عرض الملفات المعتمدة', 'View Verified Profiles',
     'الاطلاع على ملفات الشاحنين والسائقين والشركات المعتمدة.',
     'View verified shipper, driver, and company profiles.', TRUE),

    ('profiles.manage', 'PROFILES', 'COMPLIANCE',
     'إدارة حالات الملفات المعتمدة', 'Manage Verified Profiles',
     'تعليق أو تفعيل أو إلغاء اعتماد الكيانات المعتمدة.',
     'Suspend, reactivate, or revoke verified operational profiles.', TRUE);

-- Rebuild clean rbac.role_permissions
INSERT INTO rbac.role_permissions (role_code, permission_code, granted_by_staff_id)
SELECT v.role_code, v.permission_code, NULL
FROM (
    VALUES
        -- SUPER_ADMIN (all 11 permissions + protected trigger)
        ('SUPER_ADMIN', 'staff.view'),
        ('SUPER_ADMIN', 'staff.manage'),
        ('SUPER_ADMIN', 'rbac.view'),
        ('SUPER_ADMIN', 'rbac.manage'),
        ('SUPER_ADMIN', 'settings.view'),
        ('SUPER_ADMIN', 'settings.manage'),
        ('SUPER_ADMIN', 'audit.view'),
        ('SUPER_ADMIN', 'verification.view'),
        ('SUPER_ADMIN', 'verification.manage'),
        ('SUPER_ADMIN', 'profiles.view'),
        ('SUPER_ADMIN', 'profiles.manage'),
        -- EXECUTIVE_SUPERVISOR
        ('EXECUTIVE_SUPERVISOR', 'staff.view'),
        ('EXECUTIVE_SUPERVISOR', 'rbac.view'),
        ('EXECUTIVE_SUPERVISOR', 'settings.view'),
        ('EXECUTIVE_SUPERVISOR', 'audit.view'),
        ('EXECUTIVE_SUPERVISOR', 'verification.view'),
        ('EXECUTIVE_SUPERVISOR', 'profiles.view'),
        -- VERIFICATION_OFFICER
        ('VERIFICATION_OFFICER', 'verification.view'),
        ('VERIFICATION_OFFICER', 'verification.manage'),
        -- COMPLIANCE_SUPERVISOR
        ('COMPLIANCE_SUPERVISOR', 'audit.view'),
        ('COMPLIANCE_SUPERVISOR', 'verification.view'),
        ('COMPLIANCE_SUPERVISOR', 'profiles.view'),
        ('COMPLIANCE_SUPERVISOR', 'profiles.manage'),
        -- FINANCE_AUDITOR
        ('FINANCE_AUDITOR', 'audit.view'),
        ('FINANCE_AUDITOR', 'verification.view'),
        ('FINANCE_AUDITOR', 'profiles.view'),
        -- OPERATIONS_DISPATCHER
        ('OPERATIONS_DISPATCHER', 'verification.view'),
        ('OPERATIONS_DISPATCHER', 'profiles.view'),
        -- SUPPORT_AGENT
        ('SUPPORT_AGENT', 'verification.view'),
        ('SUPPORT_AGENT', 'profiles.view')
) AS v(role_code, permission_code);

-- Re-attach FKs cleanly
ALTER TABLE rbac.role_permissions
    ADD CONSTRAINT fk_role_permissions_permission
    FOREIGN KEY (permission_code) REFERENCES rbac.permissions(code)
    ON UPDATE RESTRICT ON DELETE RESTRICT;

ALTER TABLE staff.employee_permissions
    ADD CONSTRAINT fk_employee_permissions_permission
    FOREIGN KEY (permission_code) REFERENCES rbac.permissions(code)
    ON UPDATE RESTRICT ON DELETE RESTRICT;

-- Clean up old staff functions so we replace them with clean rbac + staff functions
DROP FUNCTION IF EXISTS staff.get_staff_effective_permissions(uuid) CASCADE;
DROP FUNCTION IF EXISTS staff.staff_has_permission(uuid, character varying) CASCADE;
DROP FUNCTION IF EXISTS staff.guard_admin_audit_logs_immutable() CASCADE;
DROP FUNCTION IF EXISTS staff.propagate_admin_staff_status() CASCADE;
DROP FUNCTION IF EXISTS staff.protect_system_admin_role() CASCADE;
DROP FUNCTION IF EXISTS staff.validate_admin_permission() CASCADE;
DROP FUNCTION IF EXISTS staff.validate_admin_role_permission() CASCADE;
DROP FUNCTION IF EXISTS staff.validate_admin_staff() CASCADE;
DROP FUNCTION IF EXISTS staff.validate_admin_staff_permission() CASCADE;
DROP FUNCTION IF EXISTS staff.validate_admin_staff_role() CASCADE;

-- Clean functions in rbac schema
CREATE OR REPLACE FUNCTION rbac.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION rbac.protect_system_role()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.is_system IS TRUE THEN
            RAISE EXCEPTION 'System role (%) cannot be deleted.', OLD.code;
        END IF;
        RETURN OLD;
    END IF;

    NEW.code := btrim(upper(NEW.code));
    NEW.name_ar := btrim(NEW.name_ar);
    NEW.name_en := btrim(NEW.name_en);

    IF TG_OP = 'UPDATE' AND OLD.is_system IS TRUE THEN
        IF NEW.code IS DISTINCT FROM OLD.code
           OR NEW.is_system IS DISTINCT FROM OLD.is_system
           OR NEW.is_active IS NOT TRUE THEN
            RAISE EXCEPTION 'System role (%) cannot have its code, system flag, or active status disabled.', OLD.code;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION rbac.validate_permission()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_dept_active BOOLEAN;
BEGIN
    NEW.code := btrim(lower(NEW.code));
    NEW.department_code := btrim(upper(NEW.department_code));
    NEW.name_ar := btrim(NEW.name_ar);
    NEW.name_en := btrim(NEW.name_en);

    IF TG_OP = 'INSERT' OR NEW.department_code IS DISTINCT FROM OLD.department_code THEN
        SELECT is_active INTO v_dept_active
        FROM rbac.departments
        WHERE code = NEW.department_code;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Owning department (%) not found.', NEW.department_code;
        END IF;

        IF v_dept_active IS NOT TRUE THEN
            RAISE EXCEPTION 'Owning department (%) is inactive.', NEW.department_code;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION rbac.validate_role_permission()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_role_active BOOLEAN;
    v_perm_active BOOLEAN;
    v_actor_status VARCHAR(20);
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.role_code = 'SUPER_ADMIN'
           AND OLD.permission_code IN (
               'staff.view', 'staff.manage',
               'rbac.view', 'rbac.manage',
               'settings.view', 'settings.manage',
               'audit.view'
           ) THEN
            RAISE EXCEPTION 'Core permission (%) cannot be revoked from SUPER_ADMIN.', OLD.permission_code;
        END IF;
        RETURN OLD;
    END IF;

    NEW.role_code := btrim(upper(NEW.role_code));
    NEW.permission_code := btrim(lower(NEW.permission_code));

    SELECT is_active INTO v_role_active FROM rbac.roles WHERE code = NEW.role_code;
    IF NOT FOUND OR v_role_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Role (%) does not exist or is inactive.', NEW.role_code;
    END IF;

    SELECT is_active INTO v_perm_active FROM rbac.permissions WHERE code = NEW.permission_code;
    IF NOT FOUND OR v_perm_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Permission (%) does not exist or is inactive.', NEW.permission_code;
    END IF;

    IF NEW.granted_by_staff_id IS NOT NULL THEN
        SELECT employment_status INTO v_actor_status
        FROM staff.employees
        WHERE id = NEW.granted_by_staff_id;

        IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'Granting employee (%) must be ACTIVE.', NEW.granted_by_staff_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

-- Clean functions in staff schema
CREATE OR REPLACE FUNCTION staff.get_staff_effective_permissions(p_staff_id uuid)
RETURNS TABLE(permission_code character varying, grant_source character varying)
LANGUAGE plpgsql
STABLE
AS $function$
DECLARE
    v_status VARCHAR(20);
BEGIN
    SELECT employment_status INTO v_status
    FROM staff.employees
    WHERE id = p_staff_id;

    IF NOT FOUND OR v_status <> 'ACTIVE' THEN
        RETURN;
    END IF;

    RETURN QUERY
    WITH combined AS (
        SELECT rp.permission_code::VARCHAR(60) AS perm_code, 'ROLE'::VARCHAR(20) AS src
        FROM staff.employee_roles er
        JOIN rbac.roles r ON r.code = er.role_code
        JOIN rbac.role_permissions rp ON rp.role_code = r.code
        JOIN rbac.permissions p ON p.code = rp.permission_code
        WHERE er.staff_id = p_staff_id
          AND er.assignment_status = 'ACTIVE'
          AND r.is_active = TRUE
          AND p.is_active = TRUE

        UNION ALL

        SELECT ep.permission_code::VARCHAR(60) AS perm_code, 'DIRECT'::VARCHAR(20) AS src
        FROM staff.employee_permissions ep
        JOIN rbac.permissions p ON p.code = ep.permission_code
        WHERE ep.staff_id = p_staff_id
          AND ep.assignment_status = 'ACTIVE'
          AND p.is_active = TRUE
    )
    SELECT c.perm_code, MIN(c.src)::VARCHAR(20) AS grant_source
    FROM combined c
    GROUP BY c.perm_code
    ORDER BY c.perm_code;
END;
$function$;

CREATE OR REPLACE FUNCTION staff.staff_has_permission(p_staff_id uuid, p_permission_code character varying)
RETURNS boolean
LANGUAGE sql
STABLE
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM staff.get_staff_effective_permissions(p_staff_id) ep
        WHERE ep.permission_code = btrim(lower(p_permission_code))
    );
$function$;

CREATE OR REPLACE FUNCTION staff.is_super_admin(p_staff_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM staff.employee_roles er
        JOIN staff.employees e ON e.id = er.staff_id
        WHERE er.staff_id = p_staff_id
          AND er.role_code = 'SUPER_ADMIN'
          AND er.assignment_status = 'ACTIVE'
          AND e.employment_status = 'ACTIVE'
    );
$function$;

CREATE OR REPLACE FUNCTION staff.propagate_employee_status()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_auto_reason TEXT;
    v_dept_reason TEXT;
BEGIN
    IF NEW.employment_status = 'TERMINATED'
       AND OLD.employment_status IS DISTINCT FROM NEW.employment_status THEN
        v_auto_reason := 'AUTO_STAFF_STATUS: Employment status changed to ' || NEW.employment_status || '.';

        UPDATE staff.employee_roles
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NEW.terminated_by_staff_id,
            revoked_at = GREATEST(NOW(), assigned_at),
            revoke_reason = v_auto_reason
        WHERE staff_id = NEW.id
          AND assignment_status = 'ACTIVE';

        UPDATE staff.employee_permissions
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NEW.terminated_by_staff_id,
            revoked_at = GREATEST(NOW(), granted_at),
            revoke_reason = v_auto_reason
        WHERE staff_id = NEW.id
          AND assignment_status = 'ACTIVE';
    END IF;

    IF NEW.department_code IS DISTINCT FROM OLD.department_code
       AND NEW.employment_status IN ('ACTIVE', 'ON_LEAVE') THEN
        v_dept_reason := 'AUTO_DEPARTMENT_TRANSFER: Staff moved from ' || OLD.department_code || ' to ' || NEW.department_code || '.';

        UPDATE staff.employee_permissions ep
        SET assignment_status = 'REVOKED',
            revoked_by_staff_id = NULL,
            revoked_at = GREATEST(NOW(), ep.granted_at),
            revoke_reason = v_dept_reason
        FROM rbac.permissions p
        WHERE ep.permission_code = p.code
          AND ep.staff_id = NEW.id
          AND ep.assignment_status = 'ACTIVE'
          AND p.department_code <> NEW.department_code;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION staff.validate_employee()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_dept_active BOOLEAN;
    v_actor_status VARCHAR(20);
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.is_system_protected IS TRUE THEN
            RAISE EXCEPTION 'System-protected root employee (%) cannot be deleted.', OLD.employee_code;
        END IF;
        RETURN OLD;
    END IF;

    NEW.employee_code   := btrim(upper(NEW.employee_code));
    NEW.department_code := btrim(upper(NEW.department_code));
    NEW.email           := btrim(lower(NEW.email));
    NEW.full_name_ar    := btrim(NEW.full_name_ar);
    NEW.full_name_en    := btrim(NEW.full_name_en);
    NEW.job_title_ar    := btrim(NEW.job_title_ar);
    NEW.job_title_en    := btrim(NEW.job_title_en);

    IF TG_OP = 'INSERT' THEN
        IF NEW.is_system_protected IS TRUE
           AND COALESCE(current_setting('hamoola.allow_root_bootstrap', true), '') <> 'on' THEN
            RAISE EXCEPTION 'Creating a system-protected root employee requires bootstrap privilege.';
        END IF;

        IF NEW.created_by_staff_id IS NULL AND NEW.is_system_protected IS NOT TRUE THEN
            RAISE EXCEPTION 'created_by_staff_id is required for non-root employees.';
        END IF;

        IF NEW.created_by_staff_id IS NOT NULL THEN
            SELECT employment_status INTO v_actor_status
            FROM staff.employees
            WHERE id = NEW.created_by_staff_id;

            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                RAISE EXCEPTION 'Creator employee (%) must be ACTIVE.', NEW.created_by_staff_id;
            END IF;

            IF NOT staff.staff_has_permission(NEW.created_by_staff_id, 'staff.manage') THEN
                RAISE EXCEPTION 'Creator employee (%) lacks staff.manage permission.', NEW.created_by_staff_id;
            END IF;
        END IF;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.is_system_protected IS DISTINCT FROM OLD.is_system_protected
           AND COALESCE(current_setting('hamoola.allow_root_bootstrap', true), '') <> 'on' THEN
            RAISE EXCEPTION 'The is_system_protected flag cannot be modified.';
        END IF;

        IF OLD.is_system_protected IS TRUE AND NEW.employment_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'System-protected root employee (%) must remain ACTIVE.', OLD.employee_code;
        END IF;

        IF OLD.employment_status = 'TERMINATED' AND NEW.employment_status <> 'TERMINATED' THEN
            RAISE EXCEPTION 'Cannot reopen a TERMINATED employee record; create a new record instead.';
        END IF;

        IF NEW.employee_code IS DISTINCT FROM OLD.employee_code
           OR NEW.hired_at IS DISTINCT FROM OLD.hired_at
           OR NEW.created_by_staff_id IS DISTINCT FROM OLD.created_by_staff_id THEN
            RAISE EXCEPTION 'Immutable employee fields (employee_code, hired_at, created_by_staff_id) cannot be modified after creation.';
        END IF;

        IF NEW.password_hash IS DISTINCT FROM OLD.password_hash THEN
            IF NEW.password_updated_by_staff_id IS NULL OR NEW.password_updated_at IS NULL THEN
                RAISE EXCEPTION 'Changing an employee password requires password_updated_by_staff_id and password_updated_at.';
            END IF;

            IF NOT staff.staff_has_permission(NEW.password_updated_by_staff_id, 'staff.manage') THEN
                RAISE EXCEPTION 'Only ACTIVE staff with staff.manage can update employee passwords (actor: %).',
                    NEW.password_updated_by_staff_id;
            END IF;
        ELSE
            IF NEW.password_updated_by_staff_id IS DISTINCT FROM OLD.password_updated_by_staff_id
               OR NEW.password_updated_at IS DISTINCT FROM OLD.password_updated_at THEN
                RAISE EXCEPTION 'Password audit metadata cannot be changed without changing password_hash.';
            END IF;
        END IF;
    END IF;

    IF TG_OP = 'INSERT' OR NEW.department_code IS DISTINCT FROM OLD.department_code THEN
        SELECT is_active INTO v_dept_active FROM rbac.departments WHERE code = NEW.department_code;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Department (%) not found.', NEW.department_code;
        END IF;

        IF v_dept_active IS NOT TRUE THEN
            RAISE EXCEPTION 'Department (%) is inactive and cannot accept assignments.', NEW.department_code;
        END IF;
    END IF;

    IF NEW.employment_status = 'TERMINATED'
       AND (TG_OP = 'INSERT' OR OLD.employment_status IS DISTINCT FROM 'TERMINATED') THEN
        SELECT employment_status INTO v_actor_status
        FROM staff.employees
        WHERE id = NEW.terminated_by_staff_id;

        IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'Terminating actor employee (%) must be ACTIVE.', NEW.terminated_by_staff_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION staff.validate_employee_permission()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_staff RECORD;
    v_perm RECORD;
    v_actor_status VARCHAR(20);
BEGIN
    NEW.permission_code := btrim(lower(NEW.permission_code));

    IF TG_OP = 'UPDATE' THEN
        IF OLD.assignment_status = 'REVOKED' AND NEW.assignment_status = 'ACTIVE' THEN
            RAISE EXCEPTION 'Cannot reopen a REVOKED permission grant; create a new grant record instead.';
        END IF;

        IF NEW.staff_id IS DISTINCT FROM OLD.staff_id
           OR NEW.permission_code IS DISTINCT FROM OLD.permission_code
           OR NEW.granted_by_staff_id IS DISTINCT FROM OLD.granted_by_staff_id
           OR NEW.granted_at IS DISTINCT FROM OLD.granted_at THEN
            RAISE EXCEPTION 'Immutable employee permission grant fields cannot be modified after creation.';
        END IF;
    END IF;

    SELECT id, department_code, employment_status
    INTO v_staff
    FROM staff.employees
    WHERE id = NEW.staff_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Employee (%) not found.', NEW.staff_id;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF v_staff.employment_status IN ('SUSPENDED', 'TERMINATED') THEN
            RAISE EXCEPTION 'Cannot grant permissions to employee (%) with status (%).', NEW.staff_id, v_staff.employment_status;
        END IF;

        IF NEW.granted_by_staff_id = NEW.staff_id THEN
            RAISE EXCEPTION 'Employee (%) cannot grant permissions to themselves.', NEW.staff_id;
        END IF;

        SELECT employment_status INTO v_actor_status
        FROM staff.employees
        WHERE id = NEW.granted_by_staff_id;

        IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
            RAISE EXCEPTION 'Granting actor (%) must be an ACTIVE employee.', NEW.granted_by_staff_id;
        END IF;

        SELECT code, department_code, is_active
        INTO v_perm
        FROM rbac.permissions
        WHERE code = NEW.permission_code;

        IF NOT FOUND OR v_perm.is_active IS NOT TRUE THEN
            RAISE EXCEPTION 'Permission (%) does not exist or is inactive.', NEW.permission_code;
        END IF;

        IF v_perm.department_code <> v_staff.department_code THEN
            RAISE EXCEPTION 'Direct permission (%) belongs to department (%), which does not match employee department (%).',
                NEW.permission_code, v_perm.department_code, v_staff.department_code;
        END IF;
    END IF;

    IF NEW.assignment_status = 'REVOKED'
       AND (TG_OP = 'INSERT' OR OLD.assignment_status IS DISTINCT FROM 'REVOKED') THEN
        IF NEW.revoked_by_staff_id IS NOT NULL THEN
            SELECT employment_status INTO v_actor_status
            FROM staff.employees
            WHERE id = NEW.revoked_by_staff_id;

            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                RAISE EXCEPTION 'Revoking actor (%) must be an ACTIVE employee.', NEW.revoked_by_staff_id;
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION staff.validate_employee_role()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_role_active BOOLEAN;
    v_staff RECORD;
    v_actor_status VARCHAR(20);
    v_remaining_super_admins BIGINT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        SELECT id, is_system_protected INTO v_staff FROM staff.employees WHERE id = OLD.staff_id;
        IF FOUND AND v_staff.is_system_protected IS TRUE AND OLD.role_code = 'SUPER_ADMIN' THEN
            RAISE EXCEPTION 'Cannot delete SUPER_ADMIN role from system-protected root employee.';
        END IF;
        RETURN OLD;
    END IF;

    NEW.role_code := btrim(upper(NEW.role_code));

    SELECT id, employment_status, is_system_protected
    INTO v_staff
    FROM staff.employees
    WHERE id = NEW.staff_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Employee (%) not found.', NEW.staff_id;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.assignment_status = 'REVOKED' AND NEW.assignment_status = 'ACTIVE' THEN
            RAISE EXCEPTION 'Cannot reopen a REVOKED role assignment; create a new record instead.';
        END IF;

        IF NEW.staff_id IS DISTINCT FROM OLD.staff_id
           OR NEW.role_code IS DISTINCT FROM OLD.role_code
           OR NEW.assigned_by_staff_id IS DISTINCT FROM OLD.assigned_by_staff_id
           OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at THEN
            RAISE EXCEPTION 'Immutable employee role assignment fields cannot be modified after creation.';
        END IF;
    END IF;

    IF TG_OP = 'INSERT' THEN
        SELECT is_active INTO v_role_active FROM rbac.roles WHERE code = NEW.role_code;
        IF NOT FOUND OR v_role_active IS NOT TRUE THEN
            RAISE EXCEPTION 'Role (%) does not exist or is inactive.', NEW.role_code;
        END IF;

        IF v_staff.employment_status IN ('SUSPENDED', 'TERMINATED') THEN
            RAISE EXCEPTION 'Cannot assign roles to employee (%) with status (%).', NEW.staff_id, v_staff.employment_status;
        END IF;

        IF NEW.assigned_by_staff_id IS NULL AND v_staff.is_system_protected IS NOT TRUE THEN
            RAISE EXCEPTION 'assigned_by_staff_id is required for non-root employee role assignments.';
        END IF;

        IF NEW.assigned_by_staff_id IS NOT NULL THEN
            IF NEW.assigned_by_staff_id = NEW.staff_id THEN
                RAISE EXCEPTION 'Employee (%) cannot assign roles to themselves.', NEW.staff_id;
            END IF;

            SELECT employment_status INTO v_actor_status FROM staff.employees WHERE id = NEW.assigned_by_staff_id;
            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                RAISE EXCEPTION 'Assigning actor (%) must be an ACTIVE employee.', NEW.assigned_by_staff_id;
            END IF;
        END IF;
    END IF;

    IF NEW.assignment_status = 'REVOKED'
       AND (TG_OP = 'INSERT' OR OLD.assignment_status IS DISTINCT FROM 'REVOKED') THEN
        IF v_staff.is_system_protected IS TRUE AND NEW.role_code = 'SUPER_ADMIN' THEN
            RAISE EXCEPTION 'Cannot revoke SUPER_ADMIN role from system-protected root employee.';
        END IF;

        IF NEW.revoked_by_staff_id IS NOT NULL THEN
            SELECT employment_status INTO v_actor_status FROM staff.employees WHERE id = NEW.revoked_by_staff_id;
            IF NOT FOUND OR v_actor_status <> 'ACTIVE' THEN
                RAISE EXCEPTION 'Revoking actor (%) must be an ACTIVE employee.', NEW.revoked_by_staff_id;
            END IF;
        END IF;

        IF NEW.role_code = 'SUPER_ADMIN' THEN
            IF NEW.revoked_by_staff_id = NEW.staff_id THEN
                RAISE EXCEPTION 'Employee (%) cannot revoke SUPER_ADMIN from themselves.', NEW.staff_id;
            END IF;

            SELECT COUNT(*) INTO v_remaining_super_admins
            FROM staff.employee_roles er
            JOIN staff.employees e ON e.id = er.staff_id
            WHERE er.role_code = 'SUPER_ADMIN'
              AND er.assignment_status = 'ACTIVE'
              AND e.employment_status = 'ACTIVE'
              AND e.id <> NEW.staff_id;

            IF v_remaining_super_admins = 0 THEN
                RAISE EXCEPTION 'Cannot revoke SUPER_ADMIN from the last active Super Administrator.';
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_departments_set_updated_at BEFORE UPDATE ON rbac.departments
    FOR EACH ROW EXECUTE FUNCTION rbac.set_updated_at();

CREATE TRIGGER trg_roles_protect_system BEFORE INSERT OR DELETE OR UPDATE ON rbac.roles
    FOR EACH ROW EXECUTE FUNCTION rbac.protect_system_role();
CREATE TRIGGER trg_roles_set_updated_at BEFORE UPDATE ON rbac.roles
    FOR EACH ROW EXECUTE FUNCTION rbac.set_updated_at();

CREATE TRIGGER trg_permissions_validate BEFORE INSERT OR UPDATE ON rbac.permissions
    FOR EACH ROW EXECUTE FUNCTION rbac.validate_permission();
CREATE TRIGGER trg_permissions_set_updated_at BEFORE UPDATE ON rbac.permissions
    FOR EACH ROW EXECUTE FUNCTION rbac.set_updated_at();

CREATE TRIGGER trg_role_permissions_validate BEFORE INSERT OR DELETE ON rbac.role_permissions
    FOR EACH ROW EXECUTE FUNCTION rbac.validate_role_permission();

CREATE TRIGGER trg_employees_validate BEFORE INSERT OR DELETE OR UPDATE ON staff.employees
    FOR EACH ROW EXECUTE FUNCTION staff.validate_employee();
CREATE TRIGGER trg_employees_propagate_status AFTER UPDATE OF employment_status, department_code ON staff.employees
    FOR EACH ROW EXECUTE FUNCTION staff.propagate_employee_status();
CREATE TRIGGER trg_employees_set_updated_at BEFORE UPDATE ON staff.employees
    FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();

CREATE TRIGGER trg_employee_roles_validate BEFORE INSERT OR DELETE OR UPDATE ON staff.employee_roles
    FOR EACH ROW EXECUTE FUNCTION staff.validate_employee_role();
CREATE TRIGGER trg_employee_roles_set_updated_at BEFORE UPDATE ON staff.employee_roles
    FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();

CREATE TRIGGER trg_employee_permissions_validate BEFORE INSERT OR UPDATE ON staff.employee_permissions
    FOR EACH ROW EXECUTE FUNCTION staff.validate_employee_permission();
CREATE TRIGGER trg_employee_permissions_set_updated_at BEFORE UPDATE ON staff.employee_permissions
    FOR EACH ROW EXECUTE FUNCTION staff.set_updated_at();

-- ============================================================================
-- 4. SCHEMA: settings (staff.system_settings -> settings.entries)
-- ============================================================================
ALTER TABLE staff.system_settings SET SCHEMA settings;
ALTER TABLE settings.system_settings RENAME TO entries;

ALTER INDEX IF EXISTS settings.pk_system_settings RENAME TO pk_entries;
ALTER INDEX IF EXISTS settings.idx_system_settings_category RENAME TO idx_entries_category;
ALTER INDEX IF EXISTS settings.idx_system_settings_updated_by_staff RENAME TO idx_entries_updated_by_staff;

UPDATE settings.entries
SET category = 'STAFF_AUTH',
    key = REPLACE(key, 'admin.auth.', 'staff.auth.')
WHERE category = 'ADMIN_AUTH';

CREATE OR REPLACE FUNCTION settings.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_entries_set_updated_at BEFORE UPDATE ON settings.entries
    FOR EACH ROW EXECUTE FUNCTION settings.set_updated_at();

-- ============================================================================
-- 5. SCHEMA: audit (staff.admin_audit_logs -> audit.logs)
-- ============================================================================
ALTER TABLE staff.admin_audit_logs SET SCHEMA audit;
ALTER TABLE audit.admin_audit_logs RENAME TO logs;

ALTER INDEX IF EXISTS audit.pk_admin_audit_logs RENAME TO pk_audit_logs;
ALTER INDEX IF EXISTS audit.idx_aal_action_created RENAME TO idx_audit_logs_action_created;
ALTER INDEX IF EXISTS audit.idx_aal_target_created RENAME TO idx_audit_logs_target_created;

ALTER TABLE audit.logs RENAME COLUMN actor_staff_id TO actor_id;
ALTER TABLE audit.logs ALTER COLUMN actor_id DROP NOT NULL;
ALTER TABLE audit.logs ADD COLUMN actor_type VARCHAR(20) NOT NULL DEFAULT 'STAFF';

ALTER TABLE audit.logs
    ADD CONSTRAINT chk_audit_logs_actor_type
    CHECK (actor_type IN ('STAFF', 'USER', 'SYSTEM'));

ALTER TABLE audit.logs
    ADD CONSTRAINT chk_audit_logs_actor_consistency
    CHECK (
        (actor_type = 'SYSTEM' AND actor_id IS NULL)
        OR (actor_type IN ('STAFF', 'USER') AND actor_id IS NOT NULL)
    );

DROP INDEX IF EXISTS audit.idx_aal_actor_created;
CREATE INDEX idx_audit_logs_actor_created ON audit.logs (actor_type, actor_id, created_at DESC);

-- Clean up old administration references in historical rows before locking immutability
UPDATE audit.logs
SET target_schema = CASE
        WHEN target_schema = 'administration' AND target_table IN ('admin_staff', 'employees') THEN 'staff'
        WHEN target_schema = 'administration' AND target_table IN ('system_settings', 'entries') THEN 'settings'
        ELSE target_schema
    END,
    target_table = CASE target_table
        WHEN 'admin_staff' THEN 'employees'
        WHEN 'system_settings' THEN 'entries'
        ELSE target_table
    END,
    action_code = CASE action_code
        WHEN 'ADMIN_LOGIN_SUCCESS' THEN 'STAFF_LOGIN_SUCCESS'
        WHEN 'ADMIN_LOGIN_FAILED' THEN 'STAFF_LOGIN_FAILED'
        WHEN 'ADMIN_LOGIN_LOCKED' THEN 'STAFF_LOGIN_LOCKED'
        ELSE action_code
    END,
    permission_used = CASE permission_used
        WHEN 'administration.staff.view' THEN 'staff.view'
        WHEN 'administration.staff.manage' THEN 'staff.manage'
        WHEN 'administration.roles.manage' THEN 'rbac.manage'
        WHEN 'administration.settings.view' THEN 'settings.view'
        WHEN 'administration.settings.manage' THEN 'settings.manage'
        WHEN 'administration.audit_logs.view' THEN 'audit.view'
        WHEN 'verification.requests.view' THEN 'verification.view'
        WHEN 'verification.requests.review' THEN 'verification.manage'
        WHEN 'verification.shippers.approve' THEN 'verification.manage'
        WHEN 'verification.drivers.approve' THEN 'verification.manage'
        WHEN 'verification.partners.approve' THEN 'verification.manage'
        WHEN 'verification.queue.manage' THEN NULL
        WHEN 'verification.entities.status_manage' THEN 'profiles.manage'
        ELSE permission_used
    END;

CREATE OR REPLACE FUNCTION audit.guard_logs_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'audit.logs is append-only and cannot be updated or deleted.';
END;
$function$;

CREATE TRIGGER trg_audit_logs_immutable BEFORE UPDATE OR DELETE ON audit.logs
    FOR EACH ROW EXECUTE FUNCTION audit.guard_logs_immutable();

-- ============================================================================
-- 6 & 7. SCHEMAS: verification & documents (drop vehicles, clean request_documents -> documents.attachments)
-- ============================================================================
DROP TRIGGER IF EXISTS trg_request_documents_guard_delete ON verification.request_documents;
DROP TRIGGER IF EXISTS trg_request_documents_set_updated_at ON verification.request_documents;
DROP TRIGGER IF EXISTS trg_request_documents_validate ON verification.request_documents;

ALTER TABLE verification.request_documents SET SCHEMA documents;
ALTER TABLE documents.request_documents RENAME TO attachments;

ALTER INDEX IF EXISTS documents.pk_request_documents RENAME TO pk_attachments;
ALTER INDEX IF EXISTS documents.uq_request_documents_type_per_request RENAME TO uq_attachments_type_per_request;
ALTER INDEX IF EXISTS documents.idx_request_documents_request RENAME TO idx_attachments_request;

ALTER TABLE documents.attachments DROP CONSTRAINT IF EXISTS chk_request_documents_type_valid;
ALTER TABLE documents.attachments
    ADD CONSTRAINT chk_attachments_type_valid
    CHECK (
        document_type::text IN (
            'ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID',
            'LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE',
            'CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE'
        )
    );

ALTER TABLE verification.requests DROP CONSTRAINT IF EXISTS chk_requests_target_vehicle_type;
ALTER TABLE verification.requests DROP CONSTRAINT IF EXISTS chk_requests_type;
DROP INDEX IF EXISTS verification.uq_requests_one_per_vehicle;
ALTER TABLE verification.requests DROP COLUMN IF EXISTS target_vehicle_id;

ALTER TABLE verification.requests
    ADD CONSTRAINT chk_requests_type
    CHECK (request_type::text IN ('PERSONAL_ID', 'DRIVER', 'COMPANY'));

-- Functions for documents schema
CREATE OR REPLACE FUNCTION documents.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION documents.guard_attachment_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_status VARCHAR(20);
BEGIN
    SELECT status INTO v_status FROM verification.requests WHERE id = OLD.request_id;
    IF NOT FOUND THEN
        RETURN OLD;
    END IF;

    IF v_status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Cannot delete attachment record when parent request % is in status % (only DRAFT is mutable)',
            OLD.request_id, v_status;
    END IF;

    RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION documents.validate_attachment()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req RECORD;
    v_driver_type VARCHAR(20);
    v_company_role VARCHAR(25);
BEGIN
    NEW.document_type := upper(btrim(NEW.document_type));
    NEW.mime_type     := lower(btrim(NEW.mime_type));

    IF TG_OP = 'UPDATE' THEN
        IF NEW.request_id IS DISTINCT FROM OLD.request_id
           OR NEW.document_type IS DISTINCT FROM OLD.document_type THEN
            RAISE EXCEPTION 'request_id and document_type are immutable on documents.attachments';
        END IF;
    END IF;

    SELECT request_type, status INTO v_req
    FROM verification.requests
    WHERE id = NEW.request_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request % not found for document %', NEW.request_id, NEW.document_type;
    END IF;

    IF v_req.status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Cannot attach or update document % when request % has status % (must be DRAFT)',
            NEW.document_type, NEW.request_id, v_req.status;
    END IF;

    IF v_req.request_type = 'PERSONAL_ID' THEN
        IF NEW.document_type NOT IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID') THEN
            RAISE EXCEPTION 'Document type % is invalid for PERSONAL_ID request', NEW.document_type;
        END IF;

    ELSIF v_req.request_type = 'DRIVER' THEN
        SELECT driver_type INTO v_driver_type FROM verification.driver_drafts WHERE request_id = NEW.request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Create driver_drafts row before attaching driver documents to DRIVER request %', NEW.request_id;
        END IF;

        IF v_driver_type = 'INDEPENDENT' AND NEW.document_type NOT IN ('LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE') THEN
            RAISE EXCEPTION 'Document type % is invalid for INDEPENDENT driver request', NEW.document_type;
        ELSIF v_driver_type = 'FLEET' AND NEW.document_type NOT IN ('LICENSE_FRONT', 'LICENSE_BACK') THEN
            RAISE EXCEPTION 'Document type % is invalid for FLEET driver request', NEW.document_type;
        END IF;

    ELSIF v_req.request_type = 'COMPANY' THEN
        SELECT company_role INTO v_company_role FROM verification.company_drafts WHERE request_id = NEW.request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Create company_drafts row before attaching company documents to COMPANY request %', NEW.request_id;
        END IF;

        IF v_company_role = 'BUSINESS_SHIPPER' AND NEW.document_type NOT IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD') THEN
            RAISE EXCEPTION 'Document type % is invalid for BUSINESS_SHIPPER company request', NEW.document_type;
        ELSIF v_company_role = 'TRANSPORT_PARTNER' AND NEW.document_type NOT IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE') THEN
            RAISE EXCEPTION 'Document type % is invalid for TRANSPORT_PARTNER company request', NEW.document_type;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_attachments_guard_delete BEFORE DELETE ON documents.attachments
    FOR EACH ROW EXECUTE FUNCTION documents.guard_attachment_delete();
CREATE TRIGGER trg_attachments_set_updated_at BEFORE UPDATE ON documents.attachments
    FOR EACH ROW EXECUTE FUNCTION documents.set_updated_at();
CREATE TRIGGER trg_attachments_validate BEFORE INSERT OR UPDATE ON documents.attachments
    FOR EACH ROW EXECUTE FUNCTION documents.validate_attachment();

DROP FUNCTION IF EXISTS verification.validate_request_document() CASCADE;

-- Update verification functions cleanly
CREATE OR REPLACE FUNCTION verification.guard_requests_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    IF OLD.status <> 'DRAFT' OR OLD.attempt_number > 1 THEN
        RAISE EXCEPTION 'Cannot delete verification request % (status: %, attempt: %)',
            OLD.id, OLD.status, OLD.attempt_number;
    END IF;
    RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.validate_subtype_draft()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req RECORD;
    v_primary_role VARCHAR(20);
    v_existing_driver_type VARCHAR(20);
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.request_id IS DISTINCT FROM OLD.request_id THEN
        RAISE EXCEPTION 'Draft request_id cannot be changed';
    END IF;

    SELECT r.request_type, r.status, r.user_id, r.portal_account_id, u.primary_role
    INTO v_req
    FROM verification.requests r
    JOIN identity.users u ON u.id = r.user_id
    WHERE r.id = NEW.request_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent request % not found', NEW.request_id;
    END IF;

    IF v_req.status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Cannot insert or modify % when parent request % has status % (must call begin_request_update first)',
            TG_TABLE_NAME, NEW.request_id, v_req.status;
    END IF;

    v_primary_role := v_req.primary_role;

    IF TG_TABLE_NAME = 'id_drafts' THEN
        IF v_req.request_type <> 'PERSONAL_ID' THEN
            RAISE EXCEPTION 'id_drafts belongs strictly to request_type = PERSONAL_ID (got %)', v_req.request_type;
        END IF;

    ELSIF TG_TABLE_NAME = 'driver_drafts' THEN
        IF v_req.request_type <> 'DRIVER' OR v_primary_role <> 'DRIVER' THEN
            RAISE EXCEPTION 'driver_drafts requires DRIVER request & DRIVER role (got %, %)', v_req.request_type, v_primary_role;
        END IF;

        NEW.driver_type := upper(btrim(NEW.driver_type));
        IF NEW.license_category IS NOT NULL THEN
            NEW.license_category := upper(btrim(NEW.license_category));
        END IF;

        SELECT driver_type INTO v_existing_driver_type
        FROM profiles.drivers
        WHERE portal_account_id = v_req.portal_account_id;

        IF FOUND AND NEW.driver_type IS DISTINCT FROM v_existing_driver_type THEN
            RAISE EXCEPTION 'Cannot change verified driver_type from % to % via license update',
                v_existing_driver_type, NEW.driver_type;
        END IF;

        IF TG_OP = 'UPDATE' AND OLD.driver_type = 'INDEPENDENT' AND NEW.driver_type = 'FLEET' THEN
            DELETE FROM documents.attachments
            WHERE request_id = NEW.request_id AND document_type = 'COMMERCIAL_GUARANTEE';
        END IF;

    ELSIF TG_TABLE_NAME = 'company_drafts' THEN
        IF v_req.request_type <> 'COMPANY' THEN
            RAISE EXCEPTION 'company_drafts requires parent request_type = COMPANY (got %)', v_req.request_type;
        END IF;

        NEW.company_role := upper(btrim(NEW.company_role));
        IF NEW.company_role = 'BUSINESS_SHIPPER' AND v_primary_role <> 'SHIPPER' THEN
            RAISE EXCEPTION 'BUSINESS_SHIPPER company_draft requires primary_role = SHIPPER (got %)', v_primary_role;
        ELSIF NEW.company_role = 'TRANSPORT_PARTNER' AND v_primary_role <> 'PARTNER' THEN
            RAISE EXCEPTION 'TRANSPORT_PARTNER company_draft requires primary_role = PARTNER (got %)', v_primary_role;
        END IF;

        IF TG_OP = 'UPDATE' AND OLD.company_role = 'TRANSPORT_PARTNER' AND NEW.company_role = 'BUSINESS_SHIPPER' THEN
            DELETE FROM documents.attachments
            WHERE request_id = NEW.request_id AND document_type = 'TRANSPORT_LICENSE';
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.validate_request()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_acc RECORD;
    v_has_verified_id BOOLEAN;
    v_has_active_shipper BOOLEAN;
    v_id_rec RECORD;
    v_rec RECORD;
    v_sub_date DATE;
    v_doc_count INTEGER;
    v_has_cr_pdf BOOLEAN;
    v_has_cr_imgs BOOLEAN;
BEGIN
    NEW.request_type := upper(btrim(NEW.request_type));
    NEW.status       := upper(btrim(NEW.status));
    IF NEW.review_draft_notes IS NOT NULL THEN
        NEW.review_draft_notes := NULLIF(btrim(NEW.review_draft_notes), '');
    END IF;

    SELECT upa.user_id, upa.account_type, upa.verification_status, upa.account_status, u.primary_role
    INTO v_acc
    FROM identity.user_portal_accounts upa
    JOIN identity.users u ON u.id = upa.user_id
    WHERE upa.id = NEW.portal_account_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Portal account % not found', NEW.portal_account_id;
    END IF;

    IF v_acc.user_id <> NEW.user_id THEN
        RAISE EXCEPTION 'portal_account_id (%) does not belong to user_id (%)',
            NEW.portal_account_id, NEW.user_id;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.user_id IS DISTINCT FROM OLD.user_id
           OR NEW.portal_account_id IS DISTINCT FROM OLD.portal_account_id
           OR NEW.request_type IS DISTINCT FROM OLD.request_type THEN
            RAISE EXCEPTION 'Immutable request fields (user_id, portal_account_id, request_type) cannot change';
        END IF;

        IF OLD.status IN ('APPROVED', 'REJECTED', 'CANCELLED') AND NEW.status IS DISTINCT FROM OLD.status THEN
            IF NEW.status <> 'DRAFT' OR NEW.attempt_number <> OLD.attempt_number + 1 THEN
                RAISE EXCEPTION 'Closed request (%) can only re-open into DRAFT with attempt_number = %',
                    OLD.status, OLD.attempt_number + 1;
            END IF;
        ELSE
            IF NEW.attempt_number IS DISTINCT FROM OLD.attempt_number THEN
                RAISE EXCEPTION 'attempt_number can only increment when reopening an APPROVED/REJECTED/CANCELLED request into DRAFT';
            END IF;
        END IF;
    END IF;

    IF NEW.request_type = 'DRIVER' AND v_acc.primary_role <> 'DRIVER' THEN
        RAISE EXCEPTION 'Only DRIVER users can open DRIVER verification requests (role: %)', v_acc.primary_role;
    ELSIF NEW.request_type = 'COMPANY' AND v_acc.primary_role NOT IN ('SHIPPER', 'PARTNER') THEN
        RAISE EXCEPTION 'Only SHIPPER or PARTNER users can open COMPANY verification requests (role: %)', v_acc.primary_role;
    END IF;

    IF NEW.request_type = 'COMPANY'
       AND v_acc.primary_role = 'SHIPPER'
       AND (TG_OP = 'INSERT' OR NEW.status IN ('SUBMITTED', 'APPROVED')) THEN
        SELECT EXISTS (
            SELECT 1 FROM profiles.shippers s
            WHERE s.portal_account_id = NEW.portal_account_id
              AND s.operational_status = 'ACTIVE'
        ) INTO v_has_active_shipper;

        IF NOT v_has_active_shipper THEN
            RAISE EXCEPTION 'Business shipper upgrade/update requires an ACTIVE verified shipper profile first';
        END IF;
    END IF;

    IF NEW.status IN ('SUBMITTED', 'APPROVED') THEN
        v_sub_date := (NEW.submitted_at AT TIME ZONE 'UTC')::date;

        IF NEW.request_type = 'PERSONAL_ID' THEN
            SELECT * INTO v_id_rec FROM verification.id_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_id_rec.first_name IS NULL OR v_id_rec.second_name IS NULL
               OR v_id_rec.third_name IS NULL OR v_id_rec.last_name IS NULL
               OR v_id_rec.id_document_type IS NULL OR v_id_rec.nationality_code IS NULL
               OR v_id_rec.id_number IS NULL OR length(btrim(v_id_rec.id_number)) = 0
               OR v_id_rec.id_issuing_authority IS NULL OR length(btrim(v_id_rec.id_issuing_authority)) = 0
               OR v_id_rec.id_issue_date IS NULL OR v_id_rec.id_expiry_date IS NULL
               OR v_id_rec.place_of_birth IS NULL OR length(btrim(v_id_rec.place_of_birth)) = 0
               OR v_id_rec.date_of_birth IS NULL THEN
                RAISE EXCEPTION 'PERSONAL_ID draft data on request % is incomplete for status %', NEW.id, NEW.status;
            END IF;

            IF v_id_rec.id_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'PERSONAL_ID document is expired (%) at submission date (%)', v_id_rec.id_expiry_date, v_sub_date;
            END IF;

            IF EXISTS (
                SELECT 1 FROM profiles.identities pi
                WHERE pi.nationality_code = v_id_rec.nationality_code
                  AND pi.id_number = v_id_rec.id_number
                  AND pi.user_id <> NEW.user_id
            ) THEN
                RAISE EXCEPTION 'Identity document number (%) for nationality (%) is already verified for another user',
                    v_id_rec.id_number, v_id_rec.nationality_code;
            END IF;

            SELECT COUNT(DISTINCT document_type)
            INTO v_doc_count
            FROM documents.attachments
            WHERE request_id = NEW.id
              AND document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');

            IF v_doc_count <> 3 THEN
                RAISE EXCEPTION 'PERSONAL_ID request % requires all 3 documents (ID_FRONT, ID_BACK, SELFIE_WITH_ID); found %',
                    NEW.id, v_doc_count;
            END IF;

        ELSIF NEW.request_type = 'DRIVER' THEN
            SELECT * INTO v_rec FROM verification.driver_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_rec.driver_type IS NULL
               OR v_rec.license_number IS NULL OR length(btrim(v_rec.license_number)) = 0
               OR v_rec.license_category IS NULL
               OR v_rec.license_expiry_date IS NULL THEN
                RAISE EXCEPTION 'DRIVER draft data on request % is incomplete for status %', NEW.id, NEW.status;
            END IF;

            IF v_rec.license_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'DRIVER license is expired (%) at submission date (%)', v_rec.license_expiry_date, v_sub_date;
            END IF;

            SELECT COUNT(DISTINCT document_type)
            INTO v_doc_count
            FROM documents.attachments
            WHERE request_id = NEW.id
              AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK');

            IF v_doc_count <> 2 THEN
                RAISE EXCEPTION 'DRIVER request % requires LICENSE_FRONT and LICENSE_BACK documents', NEW.id;
            END IF;

            IF v_rec.driver_type = 'INDEPENDENT' AND NOT EXISTS (
                SELECT 1 FROM documents.attachments
                WHERE request_id = NEW.id AND document_type = 'COMMERCIAL_GUARANTEE'
            ) THEN
                RAISE EXCEPTION 'INDEPENDENT DRIVER request % requires COMMERCIAL_GUARANTEE document', NEW.id;
            END IF;

        ELSIF NEW.request_type = 'COMPANY' THEN
            SELECT * INTO v_rec FROM verification.company_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_rec.company_role IS NULL
               OR v_rec.enterprise_name IS NULL OR length(btrim(v_rec.enterprise_name)) = 0
               OR v_rec.commercial_registration_number IS NULL OR length(btrim(v_rec.commercial_registration_number)) = 0
               OR v_rec.cr_expiry_date IS NULL THEN
                RAISE EXCEPTION 'COMPANY draft data on request % is incomplete for status %', NEW.id, NEW.status;
            END IF;

            IF v_rec.cr_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'COMPANY commercial registration is expired (%) at submission date (%)', v_rec.cr_expiry_date, v_sub_date;
            END IF;

            SELECT
                EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_PDF'),
                (
                    EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_FRONT')
                    AND EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_BACK')
                )
            INTO v_has_cr_pdf, v_has_cr_imgs;

            IF NOT (v_has_cr_pdf OR v_has_cr_imgs) THEN
                RAISE EXCEPTION 'COMPANY request % requires either CR_PDF or both CR_FRONT and CR_BACK documents', NEW.id;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM documents.attachments
                WHERE request_id = NEW.id AND document_type = 'TAX_CARD'
            ) THEN
                RAISE EXCEPTION 'COMPANY request % requires TAX_CARD document', NEW.id;
            END IF;

            IF v_rec.company_role = 'TRANSPORT_PARTNER' THEN
                IF v_rec.transport_license_number IS NULL OR length(btrim(v_rec.transport_license_number)) = 0
                   OR v_rec.transport_license_expiry_date IS NULL THEN
                    RAISE EXCEPTION 'TRANSPORT_PARTNER company request % requires transport license details', NEW.id;
                END IF;
                IF v_rec.transport_license_expiry_date < v_sub_date THEN
                    RAISE EXCEPTION 'Transport license is expired (%) at submission date (%)',
                        v_rec.transport_license_expiry_date, v_sub_date;
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM documents.attachments
                    WHERE request_id = NEW.id AND document_type = 'TRANSPORT_LICENSE'
                ) THEN
                    RAISE EXCEPTION 'TRANSPORT_PARTNER company request % requires TRANSPORT_LICENSE document', NEW.id;
                END IF;
            END IF;
        END IF;
    END IF;

    IF NEW.status = 'APPROVED' AND NEW.request_type IN ('DRIVER', 'COMPANY') THEN
        SELECT EXISTS (
            SELECT 1 FROM profiles.identities pi
            WHERE pi.user_id = NEW.user_id
              AND pi.operational_status = 'ACTIVE'
        ) INTO v_has_verified_id;

        IF NOT v_has_verified_id THEN
            RAISE EXCEPTION 'Cannot approve % request % before user % has an ACTIVE verified personal identity',
                NEW.request_type, NEW.id, NEW.user_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.pick_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT false
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_active_count INTEGER;
BEGIN
    IF p_timeout_minutes IS NULL OR p_timeout_minutes < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_TIMEOUT: timeout must be >= 1 minute';
    END IF;
    IF p_max_active IS NULL OR p_max_active < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_MAX_ACTIVE: max_active must be >= 1';
    END IF;

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_FORBIDDEN: Employee % lacks verification.manage', p_staff_id;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id = p_staff_id
      AND assignment_expires_at <= v_now;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF v_req.assigned_staff_id = p_staff_id
       AND v_req.assignment_expires_at IS NOT NULL
       AND v_req.assignment_expires_at > v_now THEN
        RETURN v_req;
    END IF;

    IF v_req.assigned_staff_id IS NOT NULL
       AND v_req.assigned_staff_id <> p_staff_id
       AND v_req.assignment_expires_at > v_now THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_ALREADY_ASSIGNED: Request % is already assigned', p_request_id;
    END IF;

    IF NOT COALESCE(p_ignore_max_limit, FALSE) THEN
        SELECT COUNT(*)::int INTO v_active_count
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id = p_staff_id
          AND r.assignment_expires_at > v_now
          AND r.id <> p_request_id;

        IF v_active_count >= p_max_active THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_MAX_ACTIVE_REACHED: Staff % already holds % active requests', p_staff_id, v_active_count;
        END IF;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = p_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = v_req.assignment_version + 1
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.return_request_to_queue(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_expected_assignment_version integer DEFAULT NULL::integer,
    p_draft_data jsonb DEFAULT NULL::jsonb,
    p_notes text DEFAULT NULL::text
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_is_assignee BOOLEAN := FALSE;
    v_is_super_admin BOOLEAN := FALSE;
    v_next_draft JSONB;
    v_next_notes TEXT;
BEGIN
    IF p_draft_data IS NOT NULL AND jsonb_typeof(p_draft_data) <> 'object' THEN
        RAISE EXCEPTION 'VERIFICATION_DRAFT_INVALID_JSON: p_draft_data must be a JSON object';
    END IF;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_RETURN_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    v_is_assignee := v_req.assigned_staff_id = p_actor_staff_id
        AND v_req.assignment_expires_at IS NOT NULL
        AND v_req.assignment_expires_at > v_now;
    v_is_super_admin := staff.is_super_admin(p_actor_staff_id);

    IF NOT v_is_assignee AND NOT v_is_super_admin THEN
        RAISE EXCEPTION 'VERIFICATION_RETURN_FORBIDDEN: Staff % cannot return request %', p_actor_staff_id, p_request_id;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    IF v_is_assignee THEN
        v_next_draft := CASE
            WHEN p_draft_data IS NULL THEN v_req.review_draft_data
            WHEN p_draft_data = '{}'::jsonb THEN NULL
            ELSE p_draft_data
        END;
        v_next_notes := CASE
            WHEN p_notes IS NULL THEN v_req.review_draft_notes
            ELSE NULLIF(btrim(p_notes), '')
        END;
    ELSE
        v_next_draft := v_req.review_draft_data;
        v_next_notes := v_req.review_draft_notes;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = v_next_draft,
        review_draft_notes = v_next_notes
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.takeover_request(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT false
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_active_count INTEGER;
BEGIN
    IF p_timeout_minutes IS NULL OR p_timeout_minutes < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_TIMEOUT: timeout must be >= 1 minute';
    END IF;
    IF p_max_active IS NULL OR p_max_active < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_MAX_ACTIVE: max_active must be >= 1';
    END IF;

    IF NOT staff.is_super_admin(p_actor_staff_id) THEN
        RAISE EXCEPTION 'VERIFICATION_TAKEOVER_FORBIDDEN: Employee % lacks SUPER_ADMIN role', p_actor_staff_id;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id = p_actor_staff_id
      AND assignment_expires_at <= v_now;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_TAKEOVER_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF NOT COALESCE(p_ignore_max_limit, FALSE) THEN
        SELECT COUNT(*)::int INTO v_active_count
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id = p_actor_staff_id
          AND r.assignment_expires_at > v_now
          AND r.id <> p_request_id;

        IF v_active_count >= p_max_active THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_MAX_ACTIVE_REACHED: Staff % already holds % active requests', p_actor_staff_id, v_active_count;
        END IF;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = p_actor_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = v_req.assignment_version + 1
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.close_request(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_closure_reason text DEFAULT NULL::text,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS uuid
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc_verif_status VARCHAR(25);
    v_clean_reason TEXT := NULLIF(btrim(p_closure_reason), '');
BEGIN
    IF NOT staff.is_super_admin(p_actor_staff_id) THEN
        RAISE EXCEPTION 'VERIFICATION_CLOSE_FORBIDDEN: Employee % lacks SUPER_ADMIN role', p_actor_staff_id;
    END IF;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_CLOSE_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    UPDATE verification.requests
    SET status = 'CANCELLED',
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id;

    SELECT verification_status INTO v_acc_verif_status
    FROM identity.user_portal_accounts
    WHERE id = v_req.portal_account_id
    FOR UPDATE;

    IF v_acc_verif_status = 'UNDER_REVIEW' THEN
        IF v_req.request_type = 'DRIVER' THEN
            UPDATE identity.user_portal_accounts
            SET account_type = 'DRIVER',
                verification_status = 'UNVERIFIED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        ELSE
            UPDATE identity.user_portal_accounts
            SET verification_status = 'UNVERIFIED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        END IF;
    END IF;

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        'STAFF', p_actor_staff_id, NULL, 'VERIFICATION_CLOSED',
        'verification', 'requests', p_request_id,
        v_clean_reason,
        jsonb_build_object(
            'request_type', v_req.request_type,
            'portal_account_id', v_req.portal_account_id,
            'attempt_number', v_req.attempt_number
        )
    );

    RETURN p_request_id;
END;
$function$;

CREATE OR REPLACE FUNCTION verification.reject_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_rejection_reason text,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS uuid
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc_verif_status VARCHAR(25);
    v_clean_reason TEXT := btrim(p_rejection_reason);
    v_now TIMESTAMPTZ := NOW();
BEGIN
    IF v_clean_reason IS NULL OR length(v_clean_reason) = 0 THEN
        RAISE EXCEPTION 'Rejection reason is required and cannot be empty';
    END IF;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'Verification request % must be in SUBMITTED status to reject (current: %)',
            p_request_id, v_req.status;
    END IF;

    IF v_req.assigned_staff_id IS NOT NULL
       AND v_req.assigned_staff_id <> p_staff_id
       AND v_req.assignment_expires_at > v_now THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_CONFLICT: Verification request % is currently assigned to another officer', p_request_id;
    END IF;

    IF p_expected_assignment_version IS NOT NULL THEN
        IF v_req.assigned_staff_id IS DISTINCT FROM p_staff_id
           OR v_req.assignment_expires_at IS NULL
           OR v_req.assignment_expires_at <= v_now
           OR v_req.assignment_version <> p_expected_assignment_version THEN
            RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Verification request % assignment is no longer active or version mismatch', p_request_id;
        END IF;
    END IF;

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'Staff member % lacks verification.manage permission for % request %',
            p_staff_id, v_req.request_type, p_request_id;
    END IF;

    UPDATE verification.requests
    SET status = 'REJECTED',
        reviewed_by_staff_id = p_staff_id,
        reviewed_at = v_now,
        rejection_reason = v_clean_reason,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id;

    SELECT verification_status INTO v_acc_verif_status
    FROM identity.user_portal_accounts
    WHERE id = v_req.portal_account_id
    FOR UPDATE;

    IF v_acc_verif_status = 'UNDER_REVIEW' THEN
        IF v_req.request_type = 'DRIVER' THEN
            UPDATE identity.user_portal_accounts
            SET account_type = 'DRIVER',
                verification_status = 'REJECTED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        ELSE
            UPDATE identity.user_portal_accounts
            SET verification_status = 'REJECTED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        END IF;
    END IF;

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        'STAFF', p_staff_id, 'verification.manage', 'VERIFICATION_REJECTED',
        'verification', 'requests', p_request_id,
        v_clean_reason,
        jsonb_build_object(
            'request_type', v_req.request_type,
            'portal_account_id', v_req.portal_account_id,
            'attempt_number', v_req.attempt_number
        )
    );

    RETURN p_request_id;
END;
$function$;

-- Recreate approve_request without vehicle_id return column or VEHICLE branch
DROP FUNCTION IF EXISTS verification.approve_request(uuid, uuid, jsonb, integer) CASCADE;

CREATE OR REPLACE FUNCTION verification.approve_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_verified_data jsonb DEFAULT NULL::jsonb,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS TABLE(
    request_id uuid,
    request_type character varying,
    identity_id uuid,
    company_id uuid,
    shipper_id uuid,
    driver_id uuid,
    partner_id uuid
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc RECORD;
    v_now TIMESTAMPTZ := NOW();
    v_now_utc_date DATE := (NOW() AT TIME ZONE 'UTC')::date;
    v_verified_input JSONB;

    v_id_draft verification.id_drafts%ROWTYPE;
    v_drv_draft verification.driver_drafts%ROWTYPE;
    v_cmp_draft verification.company_drafts%ROWTYPE;

    v_key TEXT;
    v_allowed_keys TEXT[];
    v_changed_fields JSONB := '{}'::jsonb;
    v_verified_snapshot JSONB := '{}'::jsonb;

    v_id_first_name VARCHAR(50);
    v_id_second_name VARCHAR(50);
    v_id_third_name VARCHAR(50);
    v_id_last_name VARCHAR(50);
    v_id_doc_type VARCHAR(30);
    v_id_nationality CHAR(2);
    v_id_number VARCHAR(30);
    v_id_authority VARCHAR(100);
    v_id_issue_date DATE;
    v_id_expiry_date DATE;
    v_id_pob VARCHAR(100);
    v_id_dob DATE;

    v_drv_license_number VARCHAR(50);
    v_drv_license_category VARCHAR(30);
    v_drv_license_expiry DATE;

    v_cmp_name VARCHAR(200);
    v_cmp_cr_number VARCHAR(50);
    v_cmp_cr_expiry DATE;
    v_cmp_tp_license_no VARCHAR(50);
    v_cmp_tp_license_exp DATE;

    v_identity_id UUID;
    v_company_id UUID;
    v_shipper_id UUID;
    v_driver_id UUID;
    v_partner_id UUID;
    v_company_code VARCHAR(20);
    v_is_update BOOLEAN := FALSE;
BEGIN
    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'Verification request % must be in SUBMITTED status to approve (current: %)',
            p_request_id, v_req.status;
    END IF;

    IF v_req.assigned_staff_id IS NOT NULL
       AND v_req.assigned_staff_id <> p_staff_id
       AND v_req.assignment_expires_at > v_now THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_CONFLICT: Verification request % is currently assigned to another officer', p_request_id;
    END IF;

    IF p_expected_assignment_version IS NOT NULL THEN
        IF v_req.assigned_staff_id IS DISTINCT FROM p_staff_id
           OR v_req.assignment_expires_at IS NULL
           OR v_req.assignment_expires_at <= v_now
           OR v_req.assignment_version <> p_expected_assignment_version THEN
            RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Verification request % assignment is no longer active or version mismatch', p_request_id;
        END IF;
    END IF;

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'Staff member % lacks verification.manage permission for % request %',
            p_staff_id, v_req.request_type, p_request_id;
    END IF;

    v_verified_input := COALESCE(p_verified_data, v_req.review_draft_data);

    SELECT upa.*, u.primary_role, u.global_status
    INTO v_acc
    FROM identity.user_portal_accounts upa
    JOIN identity.users u ON u.id = upa.user_id
    WHERE upa.id = v_req.portal_account_id
    FOR UPDATE OF upa;

    IF v_acc.account_status <> 'ACTIVE' OR v_acc.global_status <> 'ACTIVE' THEN
        RAISE EXCEPTION 'Cannot approve request % because user/account is not ACTIVE (global: %, account: %)',
            p_request_id, v_acc.global_status, v_acc.account_status;
    END IF;

    IF v_req.request_type = 'PERSONAL_ID' THEN
        v_allowed_keys := ARRAY[
            'first_name', 'second_name', 'third_name', 'last_name',
            'id_document_type', 'nationality_code', 'id_number', 'id_issuing_authority',
            'id_issue_date', 'id_expiry_date', 'place_of_birth', 'date_of_birth'
        ];
    ELSIF v_req.request_type = 'DRIVER' THEN
        v_allowed_keys := ARRAY[
            'driver_type', 'license_number', 'license_category', 'license_expiry_date'
        ];
    ELSIF v_req.request_type = 'COMPANY' THEN
        SELECT * INTO v_cmp_draft FROM verification.company_drafts cd WHERE cd.request_id = p_request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'company_drafts row missing for COMPANY request %', p_request_id;
        END IF;

        IF v_cmp_draft.company_role = 'TRANSPORT_PARTNER' THEN
            v_allowed_keys := ARRAY[
                'company_role', 'enterprise_name', 'commercial_registration_number', 'cr_expiry_date',
                'transport_license_number', 'transport_license_expiry_date'
            ];
        ELSE
            v_allowed_keys := ARRAY[
                'company_role', 'enterprise_name', 'commercial_registration_number', 'cr_expiry_date'
            ];
        END IF;
    END IF;

    IF v_verified_input IS NOT NULL THEN
        IF jsonb_typeof(v_verified_input) <> 'object' THEN
            RAISE EXCEPTION 'p_verified_data must be a JSON object';
        END IF;

        FOR v_key IN SELECT jsonb_object_keys(v_verified_input)
        LOOP
            IF NOT (v_key = ANY(v_allowed_keys)) THEN
                RAISE EXCEPTION 'Unsupported verified field (%) for % request %',
                    v_key, v_req.request_type, p_request_id;
            END IF;

            IF jsonb_typeof(v_verified_input -> v_key) NOT IN ('string', 'number')
               OR NULLIF(btrim(v_verified_input ->> v_key), '') IS NULL THEN
                RAISE EXCEPTION 'Verified field (%) cannot be empty or non-scalar', v_key;
            END IF;
        END LOOP;
    END IF;

    UPDATE verification.requests
    SET status = 'APPROVED',
        reviewed_by_staff_id = p_staff_id,
        reviewed_at = v_now,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1,
        review_draft_data = NULL,
        review_draft_notes = NULL
    WHERE id = p_request_id;

    IF v_req.request_type = 'PERSONAL_ID' THEN
        SELECT * INTO v_id_draft FROM verification.id_drafts idr WHERE idr.request_id = p_request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'id_drafts row missing for PERSONAL_ID request %', p_request_id;
        END IF;

        v_id_first_name  := regexp_replace(btrim(CASE WHEN v_verified_input ? 'first_name'  THEN v_verified_input->>'first_name'  ELSE v_id_draft.first_name  END), '\s+', ' ', 'g');
        v_id_second_name := regexp_replace(btrim(CASE WHEN v_verified_input ? 'second_name' THEN v_verified_input->>'second_name' ELSE v_id_draft.second_name END), '\s+', ' ', 'g');
        v_id_third_name  := regexp_replace(btrim(CASE WHEN v_verified_input ? 'third_name'  THEN v_verified_input->>'third_name'  ELSE v_id_draft.third_name  END), '\s+', ' ', 'g');
        v_id_last_name   := regexp_replace(btrim(CASE WHEN v_verified_input ? 'last_name'   THEN v_verified_input->>'last_name'   ELSE v_id_draft.last_name   END), '\s+', ' ', 'g');
        v_id_doc_type    := upper(btrim(CASE WHEN v_verified_input ? 'id_document_type' THEN v_verified_input->>'id_document_type' ELSE v_id_draft.id_document_type END));
        v_id_nationality := upper(btrim(CASE WHEN v_verified_input ? 'nationality_code' THEN v_verified_input->>'nationality_code' ELSE v_id_draft.nationality_code END));
        v_id_number      := btrim(CASE WHEN v_verified_input ? 'id_number' THEN v_verified_input->>'id_number' ELSE v_id_draft.id_number END);
        v_id_authority   := regexp_replace(btrim(CASE WHEN v_verified_input ? 'id_issuing_authority' THEN v_verified_input->>'id_issuing_authority' ELSE v_id_draft.id_issuing_authority END), '\s+', ' ', 'g');
        v_id_issue_date  := CASE WHEN v_verified_input ? 'id_issue_date'  THEN (v_verified_input->>'id_issue_date')::date  ELSE v_id_draft.id_issue_date  END;
        v_id_expiry_date := CASE WHEN v_verified_input ? 'id_expiry_date' THEN (v_verified_input->>'id_expiry_date')::date ELSE v_id_draft.id_expiry_date END;
        v_id_pob         := regexp_replace(btrim(CASE WHEN v_verified_input ? 'place_of_birth' THEN v_verified_input->>'place_of_birth' ELSE v_id_draft.place_of_birth END), '\s+', ' ', 'g');
        v_id_dob         := CASE WHEN v_verified_input ? 'date_of_birth'  THEN (v_verified_input->>'date_of_birth')::date  ELSE v_id_draft.date_of_birth  END;

        IF v_id_issue_date <= v_id_dob THEN
            RAISE EXCEPTION 'Verified id_issue_date (%) must be after date_of_birth (%)', v_id_issue_date, v_id_dob;
        END IF;
        IF v_id_expiry_date <= v_id_issue_date THEN
            RAISE EXCEPTION 'Verified id_expiry_date (%) must be after id_issue_date (%)', v_id_expiry_date, v_id_issue_date;
        END IF;
        IF v_id_expiry_date < v_now_utc_date THEN
            RAISE EXCEPTION 'Verified id_expiry_date (%) is expired', v_id_expiry_date;
        END IF;

        IF btrim(v_id_draft.first_name) IS DISTINCT FROM v_id_first_name THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('first_name', jsonb_build_object('submitted', v_id_draft.first_name, 'verified', v_id_first_name));
        END IF;
        IF btrim(v_id_draft.second_name) IS DISTINCT FROM v_id_second_name THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('second_name', jsonb_build_object('submitted', v_id_draft.second_name, 'verified', v_id_second_name));
        END IF;
        IF btrim(v_id_draft.third_name) IS DISTINCT FROM v_id_third_name THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('third_name', jsonb_build_object('submitted', v_id_draft.third_name, 'verified', v_id_third_name));
        END IF;
        IF btrim(v_id_draft.last_name) IS DISTINCT FROM v_id_last_name THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('last_name', jsonb_build_object('submitted', v_id_draft.last_name, 'verified', v_id_last_name));
        END IF;
        IF upper(btrim(v_id_draft.nationality_code)) IS DISTINCT FROM v_id_nationality THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('nationality_code', jsonb_build_object('submitted', v_id_draft.nationality_code, 'verified', v_id_nationality));
        END IF;
        IF btrim(v_id_draft.id_number) IS DISTINCT FROM v_id_number THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('id_number', jsonb_build_object('submitted', v_id_draft.id_number, 'verified', v_id_number));
        END IF;
        IF btrim(v_id_draft.id_issuing_authority) IS DISTINCT FROM v_id_authority THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('id_issuing_authority', jsonb_build_object('submitted', v_id_draft.id_issuing_authority, 'verified', v_id_authority));
        END IF;
        IF v_id_draft.id_issue_date IS DISTINCT FROM v_id_issue_date THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('id_issue_date', jsonb_build_object('submitted', v_id_draft.id_issue_date, 'verified', v_id_issue_date));
        END IF;
        IF v_id_draft.id_expiry_date IS DISTINCT FROM v_id_expiry_date THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('id_expiry_date', jsonb_build_object('submitted', v_id_draft.id_expiry_date, 'verified', v_id_expiry_date));
        END IF;
        IF btrim(v_id_draft.place_of_birth) IS DISTINCT FROM v_id_pob THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('place_of_birth', jsonb_build_object('submitted', v_id_draft.place_of_birth, 'verified', v_id_pob));
        END IF;
        IF v_id_draft.date_of_birth IS DISTINCT FROM v_id_dob THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('date_of_birth', jsonb_build_object('submitted', v_id_draft.date_of_birth, 'verified', v_id_dob));
        END IF;

        v_verified_snapshot := jsonb_build_object(
            'first_name', v_id_first_name, 'second_name', v_id_second_name,
            'third_name', v_id_third_name, 'last_name', v_id_last_name,
            'id_document_type', v_id_doc_type, 'nationality_code', v_id_nationality,
            'id_number', v_id_number, 'id_issuing_authority', v_id_authority,
            'id_issue_date', v_id_issue_date, 'id_expiry_date', v_id_expiry_date,
            'place_of_birth', v_id_pob, 'date_of_birth', v_id_dob
        );

        SELECT pi.id INTO v_identity_id FROM profiles.identities pi WHERE pi.user_id = v_req.user_id;
        IF NOT FOUND THEN
            INSERT INTO profiles.identities (
                user_id, source_request_id,
                first_name, second_name, third_name, last_name,
                id_document_type, nationality_code, id_number, id_issuing_authority,
                id_issue_date, id_expiry_date, place_of_birth, date_of_birth,
                approved_by_staff_id, approved_at
            ) VALUES (
                v_req.user_id, p_request_id,
                v_id_first_name, v_id_second_name, v_id_third_name, v_id_last_name,
                v_id_doc_type, v_id_nationality, v_id_number, v_id_authority,
                v_id_issue_date, v_id_expiry_date, v_id_pob, v_id_dob,
                p_staff_id, v_now
            )
            RETURNING id INTO v_identity_id;
        ELSE
            v_is_update := TRUE;
            UPDATE profiles.identities
            SET first_name = v_id_first_name, second_name = v_id_second_name,
                third_name = v_id_third_name, last_name = v_id_last_name,
                id_document_type = v_id_doc_type, nationality_code = v_id_nationality,
                id_number = v_id_number, id_issuing_authority = v_id_authority,
                id_issue_date = v_id_issue_date, id_expiry_date = v_id_expiry_date,
                place_of_birth = v_id_pob, date_of_birth = v_id_dob,
                operational_status = 'ACTIVE', status_reason = NULL,
                approved_by_staff_id = p_staff_id, approved_at = v_now
            WHERE id = v_identity_id;
        END IF;

        IF v_acc.primary_role = 'SHIPPER' THEN
            SELECT s.id INTO v_shipper_id FROM profiles.shippers s WHERE s.portal_account_id = v_req.portal_account_id;
            IF NOT FOUND THEN
                UPDATE identity.user_portal_accounts
                SET account_type = 'SHIPPER_INDIVIDUAL',
                    verification_status = 'VERIFIED',
                    verified_at = COALESCE(verified_at, v_now)
                WHERE id = v_req.portal_account_id;

                INSERT INTO profiles.shippers (
                    portal_account_id, shipper_type, personal_identity_id, commercial_entity_id,
                    source_request_id, approved_by_staff_id, approved_at
                ) VALUES (
                    v_req.portal_account_id, 'INDIVIDUAL', v_identity_id, NULL,
                    p_request_id, p_staff_id, v_now
                )
                RETURNING id INTO v_shipper_id;
            END IF;
        END IF;

    ELSIF v_req.request_type = 'DRIVER' THEN
        SELECT pi.id INTO v_identity_id FROM profiles.identities pi WHERE pi.user_id = v_req.user_id;
        SELECT * INTO v_drv_draft FROM verification.driver_drafts dd WHERE dd.request_id = p_request_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'driver_drafts row missing for DRIVER request %', p_request_id;
        END IF;

        IF v_verified_input ? 'driver_type'
           AND upper(btrim(v_verified_input->>'driver_type')) <> v_drv_draft.driver_type THEN
            RAISE EXCEPTION 'driver_type cannot be altered during approval (expected %, got %)',
                v_drv_draft.driver_type, upper(btrim(v_verified_input->>'driver_type'));
        END IF;

        v_drv_license_number   := btrim(CASE WHEN v_verified_input ? 'license_number' THEN v_verified_input->>'license_number' ELSE v_drv_draft.license_number END);
        v_drv_license_category := upper(btrim(CASE WHEN v_verified_input ? 'license_category' THEN v_verified_input->>'license_category' ELSE v_drv_draft.license_category END));
        v_drv_license_expiry   := CASE WHEN v_verified_input ? 'license_expiry_date' THEN (v_verified_input->>'license_expiry_date')::date ELSE v_drv_draft.license_expiry_date END;

        IF v_drv_license_expiry < v_now_utc_date THEN
            RAISE EXCEPTION 'Verified license_expiry_date (%) is expired', v_drv_license_expiry;
        END IF;

        IF btrim(v_drv_draft.license_number) IS DISTINCT FROM v_drv_license_number THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('license_number', jsonb_build_object('submitted', v_drv_draft.license_number, 'verified', v_drv_license_number));
        END IF;
        IF upper(btrim(v_drv_draft.license_category)) IS DISTINCT FROM v_drv_license_category THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('license_category', jsonb_build_object('submitted', v_drv_draft.license_category, 'verified', v_drv_license_category));
        END IF;
        IF v_drv_draft.license_expiry_date IS DISTINCT FROM v_drv_license_expiry THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('license_expiry_date', jsonb_build_object('submitted', v_drv_draft.license_expiry_date, 'verified', v_drv_license_expiry));
        END IF;

        v_verified_snapshot := jsonb_build_object(
            'driver_type', v_drv_draft.driver_type,
            'license_number', v_drv_license_number,
            'license_category', v_drv_license_category,
            'license_expiry_date', v_drv_license_expiry
        );

        UPDATE identity.user_portal_accounts
        SET account_type = CASE v_drv_draft.driver_type
                WHEN 'INDEPENDENT' THEN 'DRIVER_INDEPENDENT'
                ELSE 'DRIVER_FLEET'
            END,
            verification_status = 'VERIFIED',
            verified_at = COALESCE(verified_at, v_now)
        WHERE id = v_req.portal_account_id;

        SELECT d.id INTO v_driver_id FROM profiles.drivers d WHERE d.portal_account_id = v_req.portal_account_id;
        IF NOT FOUND THEN
            INSERT INTO profiles.drivers (
                portal_account_id, personal_identity_id, source_request_id,
                driver_type, license_number, license_category, license_expiry_date,
                approved_by_staff_id, approved_at
            ) VALUES (
                v_req.portal_account_id, v_identity_id, p_request_id,
                v_drv_draft.driver_type, v_drv_license_number, v_drv_license_category, v_drv_license_expiry,
                p_staff_id, v_now
            )
            RETURNING id INTO v_driver_id;
        ELSE
            v_is_update := TRUE;
            UPDATE profiles.drivers
            SET license_number = v_drv_license_number,
                license_category = v_drv_license_category,
                license_expiry_date = v_drv_license_expiry,
                operational_status = 'ACTIVE',
                status_reason = NULL,
                approved_by_staff_id = p_staff_id,
                approved_at = v_now
            WHERE id = v_driver_id;
        END IF;

    ELSIF v_req.request_type = 'COMPANY' THEN
        SELECT pi.id INTO v_identity_id FROM profiles.identities pi WHERE pi.user_id = v_req.user_id;

        IF v_verified_input ? 'company_role'
           AND upper(btrim(v_verified_input->>'company_role')) <> v_cmp_draft.company_role THEN
            RAISE EXCEPTION 'company_role cannot be altered during approval (expected %, got %)',
                v_cmp_draft.company_role, upper(btrim(v_verified_input->>'company_role'));
        END IF;

        v_cmp_name      := regexp_replace(btrim(CASE WHEN v_verified_input ? 'enterprise_name' THEN v_verified_input->>'enterprise_name' ELSE v_cmp_draft.enterprise_name END), '\s+', ' ', 'g');
        v_cmp_cr_number := btrim(CASE WHEN v_verified_input ? 'commercial_registration_number' THEN v_verified_input->>'commercial_registration_number' ELSE v_cmp_draft.commercial_registration_number END);
        v_cmp_cr_expiry := CASE WHEN v_verified_input ? 'cr_expiry_date' THEN (v_verified_input->>'cr_expiry_date')::date ELSE v_cmp_draft.cr_expiry_date END;

        IF v_cmp_cr_expiry < v_now_utc_date THEN
            RAISE EXCEPTION 'Verified cr_expiry_date (%) is expired', v_cmp_cr_expiry;
        END IF;

        IF btrim(v_cmp_draft.enterprise_name) IS DISTINCT FROM v_cmp_name THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('enterprise_name', jsonb_build_object('submitted', v_cmp_draft.enterprise_name, 'verified', v_cmp_name));
        END IF;
        IF btrim(v_cmp_draft.commercial_registration_number) IS DISTINCT FROM v_cmp_cr_number THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('commercial_registration_number', jsonb_build_object('submitted', v_cmp_draft.commercial_registration_number, 'verified', v_cmp_cr_number));
        END IF;
        IF v_cmp_draft.cr_expiry_date IS DISTINCT FROM v_cmp_cr_expiry THEN
            v_changed_fields := v_changed_fields || jsonb_build_object('cr_expiry_date', jsonb_build_object('submitted', v_cmp_draft.cr_expiry_date, 'verified', v_cmp_cr_expiry));
        END IF;

        SELECT c.id INTO v_company_id FROM profiles.companies c WHERE c.source_request_id = p_request_id;
        IF NOT FOUND THEN
            INSERT INTO profiles.companies (
                personal_identity_id, source_request_id,
                enterprise_name, commercial_registration_number, cr_expiry_date,
                approved_by_staff_id, approved_at
            ) VALUES (
                v_identity_id, p_request_id,
                v_cmp_name, v_cmp_cr_number, v_cmp_cr_expiry,
                p_staff_id, v_now
            )
            RETURNING id INTO v_company_id;
        ELSE
            v_is_update := TRUE;
            UPDATE profiles.companies
            SET enterprise_name = v_cmp_name,
                commercial_registration_number = v_cmp_cr_number,
                cr_expiry_date = v_cmp_cr_expiry,
                operational_status = 'ACTIVE',
                status_reason = NULL,
                approved_by_staff_id = p_staff_id,
                approved_at = v_now
            WHERE id = v_company_id;
        END IF;

        IF v_cmp_draft.company_role = 'BUSINESS_SHIPPER' THEN
            v_verified_snapshot := jsonb_build_object(
                'company_role', v_cmp_draft.company_role,
                'enterprise_name', v_cmp_name,
                'commercial_registration_number', v_cmp_cr_number,
                'cr_expiry_date', v_cmp_cr_expiry
            );

            UPDATE identity.user_portal_accounts
            SET account_type = 'SHIPPER_BUSINESS',
                verification_status = 'VERIFIED',
                verified_at = COALESCE(verified_at, v_now)
            WHERE id = v_req.portal_account_id;

            UPDATE profiles.shippers
            SET shipper_type = 'BUSINESS',
                commercial_entity_id = v_company_id,
                source_request_id = p_request_id,
                operational_status = 'ACTIVE',
                status_reason = NULL,
                approved_by_staff_id = p_staff_id,
                approved_at = v_now
            WHERE portal_account_id = v_req.portal_account_id
            RETURNING id INTO v_shipper_id;

        ELSIF v_cmp_draft.company_role = 'TRANSPORT_PARTNER' THEN
            v_cmp_tp_license_no  := btrim(CASE WHEN v_verified_input ? 'transport_license_number' THEN v_verified_input->>'transport_license_number' ELSE v_cmp_draft.transport_license_number END);
            v_cmp_tp_license_exp := CASE WHEN v_verified_input ? 'transport_license_expiry_date' THEN (v_verified_input->>'transport_license_expiry_date')::date ELSE v_cmp_draft.transport_license_expiry_date END;

            IF v_cmp_tp_license_exp < v_now_utc_date THEN
                RAISE EXCEPTION 'Verified transport_license_expiry_date (%) is expired', v_cmp_tp_license_exp;
            END IF;

            IF btrim(v_cmp_draft.transport_license_number) IS DISTINCT FROM v_cmp_tp_license_no THEN
                v_changed_fields := v_changed_fields || jsonb_build_object('transport_license_number', jsonb_build_object('submitted', v_cmp_draft.transport_license_number, 'verified', v_cmp_tp_license_no));
            END IF;
            IF v_cmp_draft.transport_license_expiry_date IS DISTINCT FROM v_cmp_tp_license_exp THEN
                v_changed_fields := v_changed_fields || jsonb_build_object('transport_license_expiry_date', jsonb_build_object('submitted', v_cmp_draft.transport_license_expiry_date, 'verified', v_cmp_tp_license_exp));
            END IF;

            v_verified_snapshot := jsonb_build_object(
                'company_role', v_cmp_draft.company_role,
                'enterprise_name', v_cmp_name,
                'commercial_registration_number', v_cmp_cr_number,
                'cr_expiry_date', v_cmp_cr_expiry,
                'transport_license_number', v_cmp_tp_license_no,
                'transport_license_expiry_date', v_cmp_tp_license_exp
            );

            UPDATE identity.user_portal_accounts
            SET account_type = 'TRANSPORT_PARTNER',
                verification_status = 'VERIFIED',
                verified_at = COALESCE(verified_at, v_now)
            WHERE id = v_req.portal_account_id;

            SELECT p.id, p.company_code INTO v_partner_id, v_company_code
            FROM profiles.partners p WHERE p.portal_account_id = v_req.portal_account_id;

            IF NOT FOUND THEN
                v_company_code := verification.generate_partner_company_code();
                INSERT INTO profiles.partners (
                    portal_account_id, commercial_entity_id, source_request_id,
                    company_code, transport_license_number, transport_license_expiry_date,
                    approved_by_staff_id, approved_at
                ) VALUES (
                    v_req.portal_account_id, v_company_id, p_request_id,
                    v_company_code, v_cmp_tp_license_no, v_cmp_tp_license_exp,
                    p_staff_id, v_now
                )
                RETURNING id INTO v_partner_id;
            ELSE
                UPDATE profiles.partners
                SET transport_license_number = v_cmp_tp_license_no,
                    transport_license_expiry_date = v_cmp_tp_license_exp,
                    operational_status = 'ACTIVE',
                    status_reason = NULL,
                    approved_by_staff_id = p_staff_id,
                    approved_at = v_now
                WHERE id = v_partner_id;
            END IF;
        END IF;
    END IF;

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        metadata
    ) VALUES (
        'STAFF', p_staff_id, 'verification.manage', 'VERIFICATION_APPROVED',
        'verification', 'requests', p_request_id,
        jsonb_strip_nulls(jsonb_build_object(
            'request_type', v_req.request_type,
            'revision_number', v_req.attempt_number,
            'is_post_approval_update', v_is_update,
            'portal_account_id', v_req.portal_account_id,
            'identity_id', v_identity_id,
            'company_id', v_company_id,
            'shipper_id', v_shipper_id,
            'driver_id', v_driver_id,
            'partner_id', v_partner_id,
            'company_code', v_company_code,
            'has_officer_edits', (v_changed_fields <> '{}'::jsonb),
            'officer_changed_fields', CASE WHEN v_changed_fields <> '{}'::jsonb THEN v_changed_fields ELSE NULL END,
            'verified_snapshot', v_verified_snapshot
        ))
    );

    RETURN QUERY SELECT
        p_request_id,
        v_req.request_type,
        v_identity_id,
        v_company_id,
        v_shipper_id,
        v_driver_id,
        v_partner_id;
END;
$function$;

COMMIT;
