import type { EmploymentStatus, PermissionCode } from '../../../shared/admin/types.ts';
import type { AdminApiResult } from '../../../shared/api/httpClient.ts';
import type {
  StaffPermissionCatalogDto,
  StaffPermissionDependencyDto,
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
