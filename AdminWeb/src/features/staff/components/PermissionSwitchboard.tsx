import { useTranslation } from 'react-i18next';
import type { DepartmentCode, PermissionCode } from '../../../shared/admin/types.ts';
import type { StaffPermissionCatalogDto } from '../api/staffApi.ts';

interface PermissionSwitchboardProps {
  permissions: readonly StaffPermissionCatalogDto[];
  roleIncludedCodes?: ReadonlySet<PermissionCode>;
  directAllowCodes?: readonly PermissionCode[];
  deniedCodes?: readonly PermissionCode[];
  selectedCodes?: readonly PermissionCode[];
  superAdminLockedCodes?: readonly PermissionCode[];
  targetDepartmentCode?: DepartmentCode;
  viewerIsSuperAdmin?: boolean;
  viewerPermissions?: readonly PermissionCode[];
  mode: 'employee' | 'department';
  disabled?: boolean;
  protectedCoreLocked?: boolean;
  protectedLockedCodes?: readonly PermissionCode[];
  onToggle: (code: PermissionCode) => void;
  columnsClassName?: string;
}

const CORE_GOVERNANCE_PERMS = new Set<PermissionCode>([
  'staff.view',
  'staff.manage',
  'rbac.view',
  'rbac.manage',
  'settings.view',
  'settings.manage',
  'audit.view',
]);

const GROUP_ORDER = [
  'identity',
  'verification',
  'profiles',
  'staff',
  'rbac',
  'settings',
  'audit',
  'other',
] as const;

type GroupKey = (typeof GROUP_ORDER)[number];

function resolveGroupKey(code: string): GroupKey {
  const prefix = code.split('.')[0]?.trim().toLowerCase();
  if (
    prefix === 'identity' ||
    prefix === 'verification' ||
    prefix === 'profiles' ||
    prefix === 'staff' ||
    prefix === 'rbac' ||
    prefix === 'settings' ||
    prefix === 'audit'
  ) {
    return prefix;
  }
  return 'other';
}

function getPermissionActionOrder(code: string): number {
  if (code.endsWith('.view')) return 0;
  if (code.endsWith('.manage')) return 1;
  return 2;
}

/**
 * Domain-grouped switchboard with strict EXECUTIVE isolation and department scoping:
 * - EXECUTIVE permissions never appear for non-EXECUTIVE departments/staff.
 * - Non-SUPER_ADMIN actors (ADMIN) see ONLY permissions belonging to targetDepartmentCode
 *   and cannot toggle any permission granted or denied by SUPER_ADMIN.
 */
export function PermissionSwitchboard({
  permissions,
  roleIncludedCodes,
  directAllowCodes = [],
  deniedCodes = [],
  selectedCodes = [],
  superAdminLockedCodes = [],
  targetDepartmentCode,
  viewerIsSuperAdmin = true,
  viewerPermissions,
  mode,
  disabled = false,
  protectedCoreLocked = false,
  protectedLockedCodes = [],
  onToggle,
  columnsClassName = 'grid-cols-1 sm:grid-cols-2',
}: PermissionSwitchboardProps) {
  const { t, i18n } = useTranslation('admin');
  const isAr = !i18n.language.startsWith('en');

  const activePermissions = permissions.filter((p) => {
    if (!p.isActive) return false;
    if (targetDepartmentCode) {
      if (targetDepartmentCode === 'EXECUTIVE') {
        if (p.departmentCode !== 'EXECUTIVE') return false;
        if (!protectedCoreLocked && (p.code === 'rbac.view' || p.code === 'rbac.manage')) {
          return false;
        }
      } else if (p.departmentCode === 'EXECUTIVE') {
        return false;
      }
    }
    if (!viewerIsSuperAdmin && targetDepartmentCode && p.departmentCode !== targetDepartmentCode) {
      return false;
    }
    return true;
  });

  const allowSet = new Set(directAllowCodes);
  const denySet = new Set(deniedCodes);
  const selectedSet = new Set(selectedCodes);
  const superAdminLockedSet = new Set(superAdminLockedCodes);
  const explicitLockedSet = new Set(protectedLockedCodes);
  const viewerPermSet = viewerPermissions ? new Set(viewerPermissions) : null;

  const grouped = new Map<GroupKey, StaffPermissionCatalogDto[]>();
  for (const perm of activePermissions) {
    const gKey = resolveGroupKey(perm.code);
    const list = grouped.get(gKey) ?? [];
    list.push(perm);
    grouped.set(gKey, list);
  }

  const orderedSections = GROUP_ORDER.filter((k) => grouped.has(k)).map((k) => ({
    key: k,
    items: [...(grouped.get(k) ?? [])].sort(
      (a, b) =>
        getPermissionActionOrder(a.code) - getPermissionActionOrder(b.code) ||
        a.code.localeCompare(b.code),
    ),
  }));

  const hasVisibleSuperAdminLocks =
    !viewerIsSuperAdmin &&
    activePermissions.some((p) => superAdminLockedSet.has(p.code));

  return (
    <div className="space-y-3">
      {hasVisibleSuperAdminLocks && (
        <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
          {t('staff.switchboard.superAdminLockHint')}
        </p>
      )}

      {orderedSections.map((section) => {
        const enabledInSection = section.items.filter((perm) => {
          if (mode === 'department') return selectedSet.has(perm.code);
          const fromRole = roleIncludedCodes?.has(perm.code) ?? false;
          return (fromRole && !denySet.has(perm.code)) || allowSet.has(perm.code);
        }).length;

        return (
        <div
          key={section.key}
          className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 dark:border-[#334155] dark:bg-[#0F172A]">
            <span className="text-[12.5px] font-bold text-[#334155] dark:text-[#CBD5E1]">
              {t(`staff.switchboard.groups.${section.key}`)}
            </span>
            <span
              dir="ltr"
              className="rounded-full bg-[#EAEEF4] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
            >
              {enabledInSection} / {section.items.length}
            </span>
          </div>

          <div className={`grid divide-y divide-[#E2E8F0] dark:divide-[#334155] ${columnsClassName}`}>
            {section.items.map((perm) => {
              const isLockedCore =
                (protectedCoreLocked && CORE_GOVERNANCE_PERMS.has(perm.code)) ||
                explicitLockedSet.has(perm.code);
              const isLockedBySuperAdmin =
                mode === 'employee' &&
                !viewerIsSuperAdmin &&
                superAdminLockedSet.has(perm.code);
              const isUnheldByViewer =
                mode === 'employee' &&
                !viewerIsSuperAdmin &&
                viewerPermSet !== null &&
                !viewerPermSet.has(perm.code);

              let isChecked = false;
              let badgeLabel: string | null = null;
              let badgeClass = 'bg-[#F1F5F9] text-[#475569] dark:bg-[#334155] dark:text-[#CBD5E1]';

              if (mode === 'department') {
                isChecked = selectedSet.has(perm.code);
              } else {
                const fromRole = roleIncludedCodes?.has(perm.code) ?? false;
                const isDenied = denySet.has(perm.code);
                const isExtra = allowSet.has(perm.code);

                isChecked = (fromRole && !isDenied) || isExtra;

                if (isLockedBySuperAdmin) {
                  badgeLabel = t('staff.switchboard.lockedBySuperAdminTag');
                  badgeClass = isDenied
                    ? 'bg-[#FEE2E2] text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300'
                    : 'bg-[#FEF3C7] text-[#92400E] dark:bg-amber-500/15 dark:text-amber-300';
                } else if (isUnheldByViewer) {
                  badgeLabel = t('staff.switchboard.unheldByActorTag');
                  badgeClass = 'bg-[#E2E8F0] text-[#475569] dark:bg-[#334155] dark:text-[#94A3B8]';
                } else if (isDenied && fromRole) {
                  badgeLabel = t('staff.switchboard.revokedTag');
                  badgeClass = 'bg-[#FEE2E2] text-[#DC2626] dark:bg-rose-500/15 dark:text-rose-300';
                } else if (isExtra && !fromRole) {
                  badgeLabel = t('staff.switchboard.addedTag');
                  badgeClass = 'bg-[#EEF2FF] text-[#4338CA] dark:bg-indigo-500/15 dark:text-indigo-300';
                } else if (fromRole && isChecked) {
                  badgeLabel = t('staff.switchboard.fromDeptTag');
                  badgeClass = 'bg-[#F1F5F9] text-[#475569] dark:bg-[#334155] dark:text-[#CBD5E1]';
                }
              }

              const isControlDisabled =
                disabled || isLockedCore || isLockedBySuperAdmin || isUnheldByViewer;

              return (
                <div
                  key={perm.code}
                  className={[
                    'flex min-h-[44px] items-center justify-between gap-3 px-3.5 py-2 transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#0F172A]/40 sm:border-e sm:border-[#E2E8F0] dark:sm:border-[#334155]',
                    isChecked
                      ? 'bg-[#F0FDFA]/50 dark:bg-[#14B8A6]/5'
                      : '',
                    isControlDisabled ? 'opacity-65' : '',
                  ].join(' ')}
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                      {isAr ? perm.nameAr : perm.nameEn}
                    </span>
                    {badgeLabel && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${badgeClass}`}
                      >
                        {badgeLabel}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isChecked}
                    aria-label={isAr ? perm.nameAr : perm.nameEn}
                    disabled={isControlDisabled}
                    onClick={() => onToggle(perm.code)}
                    className={[
                      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0054A6] disabled:cursor-not-allowed',
                      isChecked ? 'bg-[#14B8A6]' : 'bg-[#CBD5E1] dark:bg-[#475569]',
                    ].join(' ')}
                  >
                    <span
                      aria-hidden="true"
                      className={[
                        'pointer-events-none inline-block h-5 w-5 rounded-full bg-[#FFFFFF] transition-transform duration-150',
                        isChecked
                          ? isAr
                            ? '-translate-x-5'
                            : 'translate-x-5'
                          : 'translate-x-0',
                      ].join(' ')}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
        );
      })}
    </div>
  );
}
