import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPermissionNameMap,
  formatAdminTimestamp,
  resolveApiErrorMessage,
  resolveAutoImpliedPermissions,
  summarizeDepartmentRoleAccess,
} from '../src/features/staff/domain/staffAccess.ts';
import {
  validateChangeStatusSequential,
  validateCreateStaffSequential,
  validateResetPasswordSequential,
  validateUnlockStaffSequential,
  validateUpdateAccessSequential,
} from '../src/features/staff/schemas/staffValidation.ts';

test('validateCreateStaffSequential enforces strict reading-order single-error checks', () => {
  const base = {
    fullNameAr: '',
    fullNameEn: '',
    jobTitleAr: '',
    jobTitleEn: '',
    email: '',
    departmentCode: '',
    initialPassword: '',
    auditReason: '',
  };

  assert.equal(validateCreateStaffSequential(base)?.field, 'fullNameAr');

  assert.equal(
    validateCreateStaffSequential({ ...base, fullNameAr: 'سالم باوزير' })?.field,
    'fullNameEn',
  );

  assert.equal(
    validateCreateStaffSequential({
      ...base,
      fullNameAr: 'سالم باوزير',
      fullNameEn: 'Salem Bawazir',
    })?.field,
    'jobTitleAr',
  );

  assert.equal(
    validateCreateStaffSequential({
      ...base,
      fullNameAr: 'سالم باوزير',
      fullNameEn: 'Salem Bawazir',
      jobTitleAr: 'مسؤول توثيق',
    })?.field,
    'jobTitleEn',
  );

  assert.equal(
    validateCreateStaffSequential({
      ...base,
      fullNameAr: 'سالم باوزير',
      fullNameEn: 'Salem Bawazir',
      jobTitleAr: 'مسؤول توثيق',
      jobTitleEn: 'Verification Officer',
      email: 'not-valid',
    })?.messageKey,
    'admin:staff.validation.emailInvalid',
  );

  assert.equal(
    validateCreateStaffSequential({
      ...base,
      fullNameAr: 'سالم باوزير',
      fullNameEn: 'Salem Bawazir',
      jobTitleAr: 'مسؤول توثيق',
      jobTitleEn: 'Verification Officer',
      email: 'salem@hamoola.com',
      departmentCode: 'VERIFICATION',
      initialPassword: 'short',
    })?.field,
    'initialPassword',
  );

  assert.equal(
    validateCreateStaffSequential({
      fullNameAr: 'سالم باوزير',
      fullNameEn: 'Salem Bawazir',
      jobTitleAr: 'مسؤول توثيق',
      jobTitleEn: 'Verification Officer',
      email: 'salem@hamoola.com',
      departmentCode: 'VERIFICATION',
      initialPassword: 'StrongPass#2026',
      auditReason: 'ab',
    })?.field,
    'auditReason',
  );

  assert.equal(
    validateCreateStaffSequential({
      fullNameAr: 'سالم باوزير',
      fullNameEn: 'Salem Bawazir',
      jobTitleAr: 'مسؤول توثيق',
      jobTitleEn: 'Verification Officer',
      email: 'salem@hamoola.com',
      departmentCode: 'VERIFICATION',
      initialPassword: 'StrongPass#2026',
      auditReason: 'تعيين مسؤول تدقيق جديد',
    }),
    null,
  );
});

test('validateUpdateAccess, ChangeStatus, ResetPassword, Unlock enforce business guardrails', () => {
  assert.equal(
    validateUpdateAccessSequential({
      departmentCode: '',
      auditReason: 'valid reason',
    })?.field,
    'departmentCode',
  );

  assert.equal(
    validateUpdateAccessSequential({
      departmentCode: 'COMPLIANCE',
      auditReason: 'ab',
    })?.field,
    'auditReason',
  );

  // SUSPENDED & TERMINATED require statusReason; ACTIVE & ON_LEAVE do not
  assert.equal(
    validateChangeStatusSequential({
      targetStatus: 'SUSPENDED',
      statusReason: '   ',
      auditReason: 'audit ok',
    })?.field,
    'statusReason',
  );

  assert.equal(
    validateChangeStatusSequential({
      targetStatus: 'ACTIVE',
      statusReason: '',
      auditReason: 'إعادة تفعيل الموظف',
    }),
    null,
  );

  assert.equal(
    validateResetPasswordSequential({
      newPassword: 'StrongPass#2026',
      confirmPassword: 'Different#2026',
      auditReason: 'reset password',
    })?.field,
    'confirmPassword',
  );

  assert.equal(
    validateUnlockStaffSequential({ auditReason: 'no' })?.field,
    'auditReason',
  );
});

test('resolveAutoImpliedPermissions resolves transitive chains without duplicating direct grants', () => {
  const deps = [
    {
      permissionCode: 'verification.entities.status_manage',
      requiredPermissionCode: 'verification.requests.view',
      dependencyType: 'AUTO_IMPLIED',
      rationaleAr: null,
      rationaleEn: null,
    },
    {
      permissionCode: 'verification.entities.status_manage',
      requiredPermissionCode: 'fleet.assignments.view',
      dependencyType: 'AUTO_IMPLIED',
      rationaleAr: null,
      rationaleEn: null,
    },
    {
      permissionCode: 'fleet.assignments.view',
      requiredPermissionCode: 'fleet.affiliations.view',
      dependencyType: 'AUTO_IMPLIED',
      rationaleAr: null,
      rationaleEn: null,
    },
  ];

  const resolved = resolveAutoImpliedPermissions(
    ['verification.entities.status_manage', 'fleet.assignments.view'],
    deps,
  );

  const resolvedCodes = resolved.map((d) => d.requiredPermissionCode);
  assert.deepEqual(resolvedCodes, ['verification.requests.view', 'fleet.affiliations.view']);
});

test('resolveApiErrorMessage prefers backend localized message before HTTP fallback', () => {
  const translate = (k: string) => `translated:${k}`;
  assert.equal(
    resolveApiErrorMessage(
      { ok: false, status: 409, message: 'تعارض تزامن', fallbackKey: 'common:errors.http.conflict' },
      translate,
    ),
    'تعارض تزامن',
  );
  assert.equal(
    resolveApiErrorMessage(
      { ok: false, status: 409, fallbackKey: 'common:errors.http.conflict' },
      translate,
    ),
    'translated:common:errors.http.conflict',
  );
  assert.ok(formatAdminTimestamp('2026-12-16T03:00:00Z', 'ar'));

  const nameMap = buildPermissionNameMap(
    [
      {
        code: 'verification.requests.view',
        departmentCode: 'VERIFICATION',
        nameAr: 'عرض طلبات التوثيق',
        nameEn: 'View verification requests',
        descriptionAr: null,
        descriptionEn: null,
        isActive: true,
      },
    ],
    true,
  );
  assert.equal(nameMap['verification.requests.view'], 'عرض طلبات التوثيق');
});

test('summarizeDepartmentRoleAccess separates inherited role grants from extra department permissions', () => {
  const departments = [
    {
      code: 'EXECUTIVE' as const,
      nameAr: 'الإدارة العليا',
      nameEn: 'Executive',
      descriptionAr: null,
      descriptionEn: null,
      isActive: true,
      defaultRoleCode: 'EXECUTIVE_SUPERVISOR',
      defaultRoleNameAr: 'مشرف الإدارة العليا',
      defaultRoleNameEn: 'Executive Supervisor',
      staffCount: 1,
      activeStaffCount: 1,
    },
    {
      code: 'VERIFICATION' as const,
      nameAr: 'التوثيق',
      nameEn: 'Verification',
      descriptionAr: null,
      descriptionEn: null,
      isActive: true,
      defaultRoleCode: 'VERIFICATION_OFFICER',
      defaultRoleNameAr: 'مسؤول التدقيق',
      defaultRoleNameEn: 'Verification Officer',
      staffCount: 0,
      activeStaffCount: 0,
    },
  ];

  const roles = [
    {
      code: 'EXECUTIVE_SUPERVISOR',
      nameAr: 'مشرف الإدارة العليا',
      nameEn: 'Executive Supervisor',
      descriptionAr: null,
      descriptionEn: null,
      isSystem: true,
      isActive: true,
      permissionCodes: ['administration.staff.view', 'administration.settings.view'],
    },
    {
      code: 'VERIFICATION_OFFICER',
      nameAr: 'مسؤول التدقيق',
      nameEn: 'Verification Officer',
      descriptionAr: null,
      descriptionEn: null,
      isSystem: true,
      isActive: true,
      permissionCodes: ['verification.requests.view', 'verification.drivers.approve'],
    },
  ];

  const permissions = [
    {
      code: 'administration.staff.view' as const,
      departmentCode: 'EXECUTIVE' as const,
      nameAr: 'عرض الموظفين',
      nameEn: 'View Staff',
      descriptionAr: null,
      descriptionEn: null,
      isActive: true,
    },
    {
      code: 'administration.staff.manage' as const,
      departmentCode: 'EXECUTIVE' as const,
      nameAr: 'إدارة الموظفين',
      nameEn: 'Manage Staff',
      descriptionAr: null,
      descriptionEn: null,
      isActive: true,
    },
    {
      code: 'administration.settings.view' as const,
      departmentCode: 'EXECUTIVE' as const,
      nameAr: 'عرض الإعدادات',
      nameEn: 'View Settings',
      descriptionAr: null,
      descriptionEn: null,
      isActive: true,
    },
    {
      code: 'administration.settings.manage' as const,
      departmentCode: 'EXECUTIVE' as const,
      nameAr: 'تعديل الإعدادات',
      nameEn: 'Manage Settings',
      descriptionAr: null,
      descriptionEn: null,
      isActive: true,
    },
    {
      code: 'verification.requests.view' as const,
      departmentCode: 'VERIFICATION' as const,
      nameAr: 'عرض طلبات التوثيق',
      nameEn: 'View Verification',
      descriptionAr: null,
      descriptionEn: null,
      isActive: true,
    },
    {
      code: 'verification.drivers.approve' as const,
      departmentCode: 'VERIFICATION' as const,
      nameAr: 'اعتماد السائقين',
      nameEn: 'Approve Drivers',
      descriptionAr: null,
      descriptionEn: null,
      isActive: true,
    },
  ];

  const execSummary = summarizeDepartmentRoleAccess({
    departmentCode: 'EXECUTIVE',
    departments,
    roles,
    permissions,
    dependencies: [],
    directPermissionCodes: ['administration.staff.manage'],
  });

  assert.equal(execSummary.includedPermissions.length, 2);
  assert.deepEqual(
    execSummary.availableExtraPermissions.map((p) => p.code),
    ['administration.staff.manage', 'administration.settings.manage'],
  );
  assert.equal(execSummary.totalEffectiveCount, 3);

  const verifSummary = summarizeDepartmentRoleAccess({
    departmentCode: 'VERIFICATION',
    departments,
    roles,
    permissions,
    dependencies: [],
    directPermissionCodes: [],
  });

  assert.equal(verifSummary.availableExtraPermissions.length, 0);
  assert.equal(verifSummary.includedPermissions.length, 2);
  assert.equal(verifSummary.totalEffectiveCount, 2);
});
