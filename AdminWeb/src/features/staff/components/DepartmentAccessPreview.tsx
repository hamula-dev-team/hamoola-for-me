import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { DepartmentCode } from '../../../shared/admin/types.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type {
  StaffDepartmentCatalogDto,
  StaffPermissionCatalogDto,
} from '../api/staffApi.ts';

interface DepartmentAccessPreviewProps {
  departmentCode: DepartmentCode;
  departments: readonly StaffDepartmentCatalogDto[];
  roleName: string;
  includedPermissions: readonly StaffPermissionCatalogDto[];
  isProtectedRole?: boolean;
  defaultExpanded?: boolean;
  singleColumn?: boolean;
  subtitleOverride?: string;
}

/**
 * Displays the automatic department role alongside an inline expandable list
 * of all permissions inherited by that role (zero raw programming codes).
 */
export function DepartmentAccessPreview({
  departmentCode,
  departments,
  roleName,
  includedPermissions,
  isProtectedRole = false,
  defaultExpanded = false,
  singleColumn = false,
  subtitleOverride,
}: DepartmentAccessPreviewProps) {
  const { t, i18n } = useTranslation('admin');
  const isAr = !i18n.language.startsWith('en');
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const departmentNameMap: Record<string, string> = {};
  for (const dept of departments) {
    departmentNameMap[dept.code] = isAr ? dept.nameAr : dept.nameEn;
  }

  return (
    <div className="rounded-[6px] border border-[#C7D2FE] bg-[#EEF2FF] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <p className="text-[13px] font-bold text-[#14213D]">
            {t('staff.createDrawer.autoRoleLabel')}
          </p>
          <p className="mt-0.5 text-[12px] text-[#475569]">
            {subtitleOverride ??
              (isProtectedRole
                ? t('staff.detail.protectedRoleHint')
                : t('staff.createDrawer.autoRoleHint'))}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#0054A6] dark:border-[#7C3AED]/30 bg-[#0054A6] dark:bg-[#4F46E5] px-4 py-1.5 text-[13px] font-bold text-[#FFFFFF]">
            <AppIcon name={isProtectedRole ? 'lock' : 'shield'} size="xs" />
            <span>{roleName || '—'}</span>
          </span>

          {includedPermissions.length > 0 && (
            <button
              type="button"
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded((prev) => !prev)}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#C7D2FE] bg-[#FFFFFF] px-3.5 py-1.5 text-[12px] font-bold text-[#4338CA] transition-colors hover:bg-[#F8FAFC]"
            >
              <span dir="ltr" className="tabular-nums">
                {includedPermissions.length}
              </span>
              <span>
                {isExpanded
                  ? t('staff.createDrawer.hideIncludedPermsBtn')
                  : t('staff.createDrawer.showIncludedPermsBtn')}
              </span>
            </button>
          )}
        </div>
      </div>

      {isExpanded && includedPermissions.length > 0 && (
        <div className="mt-3 border-t border-[#C7D2FE] pt-3">
          <p className="mb-2 text-[12px] font-bold text-[#312E81]">
            {t('staff.createDrawer.includedPermissionsTitle', {
              count: includedPermissions.length,
            })}
          </p>
          <div className={singleColumn ? 'grid grid-cols-1 gap-1.5' : 'grid grid-cols-1 gap-1.5 sm:grid-cols-2'}>
            {includedPermissions.map((perm) => {
              const isSupportingCrossDept = perm.departmentCode !== departmentCode;
              return (
                <div
                  key={perm.code}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#C7D2FE] bg-[#FFFFFF] px-3 py-2 text-[12.5px]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <AppIcon name="checkCircle" size="xs" className="shrink-0 text-[#16A34A]" />
                    <span className="font-semibold text-[#14213D]">
                      {isAr ? perm.nameAr : perm.nameEn}
                    </span>
                  </div>
                  {isSupportingCrossDept && (
                    <span className="shrink-0 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#475569]">
                      {departmentNameMap[perm.departmentCode] ?? perm.departmentCode}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
