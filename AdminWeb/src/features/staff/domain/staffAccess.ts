import type { DepartmentCode, EmploymentStatus, PermissionCode } from '../../../shared/admin/types.ts';
import type { AdminApiResult } from '../../../shared/api/httpClient.ts';
import type {
  StaffDepartmentCatalogDto,
  StaffPermissionCatalogDto,
  StaffPermissionDependencyDto,
  StaffRoleCatalogDto,
} from '../api/staffApi.ts';

export function buildPermissionNameMap(
  permissions: readonly StaffPermissionCatalogDto[],
  isAr: boolean,
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const perm of permissions) {
    map[perm.code] = isAr ? perm.nameAr : perm.nameEn;
  }
  return map;
}

export const STAFF_STATUS_BADGE_STYLES: Record<EmploymentStatus, string> = {
  ACTIVE: 'bg-[#DCFCE7] text-[#15803D]',
  ON_LEAVE: 'bg-[#FEF3C7] text-[#92400E]',
  SUSPENDED: 'bg-[#FEE2E2] text-[#DC2626]',
  TERMINATED: 'bg-[#FEE2E2] text-[#991B1B]',
};

/**
 * Computes transitive AUTO_IMPLIED dependency permissions derived from
 * currently selected direct permissions, excluding codes already selected directly.
 */
export function resolveAutoImpliedPermissions(
  directPermissionCodes: readonly PermissionCode[],
  dependencies: readonly StaffPermissionDependencyDto[],
): StaffPermissionDependencyDto[] {
  const directSet = new Set<PermissionCode>(directPermissionCodes);
  const visited = new Set<PermissionCode>(directPermissionCodes);
  const implied: StaffPermissionDependencyDto[] = [];
  const queue: PermissionCode[] = [...directPermissionCodes];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const dep of dependencies) {
      if (dep.dependencyType !== 'AUTO_IMPLIED' || dep.permissionCode !== current) {
        continue;
      }
      if (!visited.has(dep.requiredPermissionCode)) {
        visited.add(dep.requiredPermissionCode);
        queue.push(dep.requiredPermissionCode);
        if (!directSet.has(dep.requiredPermissionCode)) {
          implied.push(dep);
        }
      }
    }
  }

  return implied;
}

export interface DepartmentPermissionStatusItem {
  permission: StaffPermissionCatalogDto;
  includedInRole: boolean;
}

export interface DepartmentAccessSummary {
  automaticRole: StaffRoleCatalogDto | null;
  includedPermissions: StaffPermissionCatalogDto[];
  includedCodeSet: Set<PermissionCode>;
  departmentPermissions: DepartmentPermissionStatusItem[];
  availableExtraPermissions: StaffPermissionCatalogDto[];
  autoImpliedExtras: StaffPermissionDependencyDto[];
  totalEffectiveCount: number;
}

/**
 * Resolves exact permissions inherited from a department's automatic role
 * (or protected override roles) and separates them cleanly from optional
 * department-scoped direct grants and transitive AUTO_IMPLIED extras.
 */
export function summarizeDepartmentRoleAccess(input: {
  departmentCode: DepartmentCode;
  departments: readonly StaffDepartmentCatalogDto[];
  roles: readonly StaffRoleCatalogDto[];
  permissions: readonly StaffPermissionCatalogDto[];
  dependencies: readonly StaffPermissionDependencyDto[];
  directPermissionCodes: readonly PermissionCode[];
  overrideRoleCodes?: readonly string[];
}): DepartmentAccessSummary {
  const dept = input.departments.find((d) => d.code === input.departmentCode) ?? null;
  const targetRoleCodes =
    input.overrideRoleCodes && input.overrideRoleCodes.length > 0
      ? input.overrideRoleCodes
      : dept?.defaultRoleCode
        ? [dept.defaultRoleCode]
        : [];

  const activeMatchingRoles = targetRoleCodes
    .map((code) => input.roles.find((r) => r.code === code && r.isActive))
    .filter((r): r is StaffRoleCatalogDto => Boolean(r));

  const automaticRole = activeMatchingRoles[0] ?? null;

  const includedCodeSet = new Set<PermissionCode>();
  for (const role of activeMatchingRoles) {
    for (const permCode of role.permissionCodes) {
      includedCodeSet.add(permCode);
    }
  }

  for (const dep of resolveAutoImpliedPermissions(
    Array.from(includedCodeSet),
    input.dependencies,
  )) {
    includedCodeSet.add(dep.requiredPermissionCode);
  }

  const activePermissions = input.permissions.filter((p) => p.isActive);
  const includedPermissions = activePermissions
    .filter((p) => includedCodeSet.has(p.code))
    .sort((a, b) => {
      const aSame = a.departmentCode === input.departmentCode ? 0 : 1;
      const bSame = b.departmentCode === input.departmentCode ? 0 : 1;
      return aSame - bSame;
    });

  const departmentPermissions = activePermissions
    .filter((p) => p.departmentCode === input.departmentCode)
    .map((permission) => ({
      permission,
      includedInRole: includedCodeSet.has(permission.code),
    }));

  const availableExtraPermissions = departmentPermissions
    .filter((item) => !item.includedInRole)
    .map((item) => item.permission);

  const autoImpliedExtras = resolveAutoImpliedPermissions(
    input.directPermissionCodes,
    input.dependencies,
  ).filter((dep) => !includedCodeSet.has(dep.requiredPermissionCode));

  const effectiveSet = new Set<PermissionCode>(includedCodeSet);
  for (const code of input.directPermissionCodes) {
    effectiveSet.add(code);
  }
  for (const dep of autoImpliedExtras) {
    effectiveSet.add(dep.requiredPermissionCode);
  }

  return {
    automaticRole,
    includedPermissions,
    includedCodeSet,
    departmentPermissions,
    availableExtraPermissions,
    autoImpliedExtras,
    totalEffectiveCount: effectiveSet.size,
  };
}

export function resolveApiErrorMessage<T>(
  res: AdminApiResult<T>,
  translate: (key: string) => string,
): string {
  if (res.message && res.message.trim().length > 0) {
    return res.message;
  }
  if (res.fallbackKey) {
    return translate(res.fallbackKey);
  }
  return translate('common:errors.unknown');
}

export function formatAdminTimestamp(isoValue: string | null, language: string): string | null {
  if (!isoValue) {
    return null;
  }
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) {
    return isoValue;
  }
  const locale = language.toLowerCase().startsWith('ar') ? 'ar-YE-u-nu-latn' : 'en-GB';
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
