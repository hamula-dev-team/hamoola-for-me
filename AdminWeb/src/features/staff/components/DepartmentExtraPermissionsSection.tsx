import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { PermissionCode } from '../../../shared/admin/types.ts';
import type { DepartmentAccessSummary } from '../domain/staffAccess.ts';

interface DepartmentExtraPermissionsSectionProps {
  summary: DepartmentAccessSummary;
  directPermissionCodes: readonly PermissionCode[];
  permissionNameMap: Readonly<Record<string, string>>;
  onTogglePermission: (code: PermissionCode) => void;
  disabled?: boolean;
  columnsClassName?: string;
}

/**
 * Renders department-scoped direct permissions with GitHub/Clerk-style clarity:
 * permissions already inherited via the department's automatic role are marked
 * locked/included, while only remaining ungranted department permissions stay toggleable.
 */
export function DepartmentExtraPermissionsSection({
  summary,
  directPermissionCodes,
  permissionNameMap,
  onTogglePermission,
  disabled = false,
  columnsClassName = 'grid-cols-1',
}: DepartmentExtraPermissionsSectionProps) {
  const { t, i18n } = useTranslation('admin');
  const isAr = !i18n.language.startsWith('en');

  const includedDeptItems = summary.departmentPermissions.filter((i) => i.includedInRole);
  const toggleableDeptItems = summary.departmentPermissions.filter((i) => !i.includedInRole);
  const directActiveCount = directPermissionCodes.filter(
    (code) => !summary.includedCodeSet.has(code),
  ).length;

  return (
    <div className="rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13.5px] font-bold text-[#0F172A]">
            {t('staff.createDrawer.directPermissionsLabel')}
          </p>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            {t('staff.createDrawer.directPermissionsHint')}
          </p>
        </div>

        <span className="rounded-full bg-[#F1F5F9] px-3 py-1 text-[11.5px] font-bold text-[#334155]">
          <span dir="ltr" className="tabular-nums">
            {summary.totalEffectiveCount}
          </span>{' '}
          {t('staff.createDrawer.effectiveTotalUnit')}
        </span>
      </div>

      {summary.departmentPermissions.length > 0 ? (
        <div className="mt-3 space-y-3">
          {toggleableDeptItems.length > 0 ? (
            <div className={`grid gap-2 ${columnsClassName}`}>
              {toggleableDeptItems.map(({ permission }) => {
                const checked = directPermissionCodes.includes(permission.code);
                return (
                  <label
                    key={permission.code}
                    className={[
                      'flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] border px-3.5 py-2 transition-colors',
                      checked
                        ? 'border-[#4338CA] bg-[#EEF2FF]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC]',
                      disabled ? 'cursor-not-allowed opacity-60' : '',
                    ].join(' ')}
                  >
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={checked}
                      onChange={() => onTogglePermission(permission.code)}
                      className="h-4 w-4 rounded border-[#CBD5E1] accent-[#4338CA] disabled:cursor-not-allowed"
                    />
                    <span className="text-[13px] font-semibold text-[#0F172A]">
                      {isAr ? permission.nameAr : permission.nameEn}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-[12.5px] font-bold text-[#15803D]">
              <AppIcon name="checkCircle" size="sm" className="shrink-0" />
              <span>{t('staff.createDrawer.allDeptPermsAlreadyIncluded')}</span>
            </div>
          )}

          {includedDeptItems.length > 0 && (
            <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <p className="mb-2 text-[11.5px] font-bold text-[#64748B]">
                {t('staff.createDrawer.alreadyIncludedDeptLabel')}
              </p>
              <div className={`grid gap-1.5 ${columnsClassName}`}>
                {includedDeptItems.map(({ permission }) => (
                  <div
                    key={permission.code}
                    className="flex min-h-[38px] items-center justify-between gap-2 rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <AppIcon name="checkCircle" size="xs" className="shrink-0 text-[#16A34A]" />
                      <span className="truncate text-[12.5px] font-semibold text-[#0F172A]">
                        {isAr ? permission.nameAr : permission.nameEn}
                      </span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#475569]">
                      <AppIcon name="lock" size="xs" />
                      <span>{t('staff.createDrawer.includedBadge')}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-2.5 text-[12.5px] text-[#64748B]">
          {t('staff.createDrawer.noDirectPermissionsForDept')}
        </p>
      )}

      {summary.autoImpliedExtras.length > 0 && (
        <div className="mt-3 rounded-[10px] border border-[#C7D2FE] bg-[#EEF2FF] px-3.5 py-2.5">
          <p className="text-[12px] font-bold text-[#312E81]">
            {t('staff.createDrawer.autoImpliedNote')}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {summary.autoImpliedExtras.map((dep) => (
              <span
                key={`${dep.permissionCode}->${dep.requiredPermissionCode}`}
                className="rounded-full border border-[#C7D2FE] bg-[#FFFFFF] px-3 py-0.5 text-[12px] font-bold text-[#4338CA]"
              >
                {permissionNameMap[dep.requiredPermissionCode] ?? dep.requiredPermissionCode}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Pre-Submit Effective Access Breakdown Strip */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#E2E8F0] pt-2.5 text-[12px] font-semibold text-[#64748B]">
        <span>
          {t('staff.createDrawer.summaryRoleCount')}:{' '}
          <strong dir="ltr" className="tabular-nums text-[#0F172A]">
            {summary.includedPermissions.length}
          </strong>
        </span>
        <span>
          {t('staff.createDrawer.summaryExtraCount')}:{' '}
          <strong dir="ltr" className="tabular-nums text-[#4338CA]">
            {directActiveCount}
          </strong>
        </span>
        <span>
          {t('staff.createDrawer.summaryAutoCount')}:{' '}
          <strong dir="ltr" className="tabular-nums text-[#0F172A]">
            {summary.autoImpliedExtras.length}
          </strong>
        </span>
      </div>
    </div>
  );
}
