import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPermissionNameMap,
  formatAdminTimestamp,
  resolveApiErrorMessage,
  resolveAutoImpliedPermissions,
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
    roleCodes: [] as string[],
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
      ...base,
      fullNameAr: 'سالم باوزير',
      fullNameEn: 'Salem Bawazir',
      jobTitleAr: 'مسؤول توثيق',
      jobTitleEn: 'Verification Officer',
      email: 'salem@hamoola.com',
      departmentCode: 'VERIFICATION',
      initialPassword: 'StrongPass#2026',
      roleCodes: [],
    })?.field,
    'roleCodes',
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
      roleCodes: ['OPERATIONS_DISPATCHER'],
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
      roleCodes: ['OPERATIONS_DISPATCHER'],
      auditReason: 'تعيين مسؤول تدقيق جديد',
    }),
    null,
  );
});

test('validateUpdateAccess, ChangeStatus, ResetPassword, Unlock enforce business guardrails', () => {
  assert.equal(
    validateUpdateAccessSequential({
      departmentCode: 'COMPLIANCE',
      roleCodes: [],
      auditReason: 'valid reason',
    })?.field,
    'roleCodes',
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
