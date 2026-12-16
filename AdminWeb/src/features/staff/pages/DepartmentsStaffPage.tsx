import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type {
  DepartmentCode,
  EmploymentStatus,
} from '../../../shared/admin/types.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

type StatusFilter = 'ALL' | EmploymentStatus;

const STATUS_FILTER_OPTIONS: readonly StatusFilter[] = [
  'ALL',
  'ACTIVE',
  'ON_LEAVE',
  'SUSPENDED',
  'TERMINATED',
];

const STATUS_BADGE_STYLES: Record<EmploymentStatus, string> = {
  ACTIVE: 'bg-[#DCFCE7] text-[#15803D]',
  ON_LEAVE: 'bg-[#FEF3C7] text-[#92400E]',
  SUSPENDED: 'bg-[#FEE2E2] text-[#DC2626]',
  TERMINATED: 'bg-[#FEE2E2] text-[#991B1B]',
};

export function DepartmentsStaffPage() {
  const { t, i18n } = useTranslation('admin');
  const { departments, staffList } = useAdminStore();

  const isAr = !i18n.language.startsWith('en');

  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredStaff = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return staffList.filter((member) => {
      if (deptFilter !== 'ALL' && member.departmentCode !== deptFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && member.employmentStatus !== statusFilter) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return (
        member.fullNameAr.toLowerCase().includes(normalizedQuery) ||
        member.fullNameEn.toLowerCase().includes(normalizedQuery) ||
        member.employeeCode.toLowerCase().includes(normalizedQuery) ||
        member.email.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [deptFilter, searchQuery, staffList, statusFilter]);

  const hasActiveFilter =
    deptFilter !== 'ALL' || statusFilter !== 'ALL' || searchQuery.trim().length > 0;

  const resetFilters = () => {
    setDeptFilter('ALL');
    setStatusFilter('ALL');
    setSearchQuery('');
  };

  return (
    <div className="mx-auto max-w-[1120px] space-y-5">
      {/* Page Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div>
          <p className="text-[12px] font-semibold text-[#64748B]">
            {t('staff.breadcrumb')}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold leading-snug text-[#0F172A] sm:text-[26px]">
              {t('staff.title')}
            </h1>
            <span
              dir={isAr ? 'rtl' : 'ltr'}
              className="rounded-full bg-[#EEF2FF] px-3 py-1 text-[12px] font-bold tabular-nums text-[#4338CA]"
            >
              {t('staff.registeredCount', { count: staffList.length })}
            </span>
          </div>
          <p className="mt-1 text-[13.5px] text-[#64748B]">
            {t('staff.subtitle')}
          </p>
        </div>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
          >
            <AppIcon name="rotateCcw" size="sm" />
            <span>{t('staff.showAllDepartments')}</span>
          </button>
        )}
      </header>

      {/* 6 Real Approved Departments Grid (Concise Name + Tabular Count Only) */}
      <section aria-label={t('staff.allDepartments')}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => {
            const count = staffList.filter(
              (s) => s.departmentCode === dept.code,
            ).length;
            const isSelected = deptFilter === dept.code;

            return (
              <button
                key={dept.code}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  setDeptFilter((prev) => (prev === dept.code ? 'ALL' : dept.code))
                }
                className={[
                  'flex min-h-[60px] cursor-pointer items-center justify-between gap-3 rounded-[16px] border px-4 py-3.5 text-start transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]',
                  isSelected
                    ? 'border-[#4338CA] bg-[#EEF2FF]/60 text-[#4338CA]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:border-[#CBD5E1]',
                ].join(' ')}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <AppIcon name="building" size="sm" />
                  <span className="truncate text-[14.5px] font-bold">
                    {isAr ? dept.nameAr : dept.nameEn}
                  </span>
                </div>
                <span
                  dir="ltr"
                  className={[
                    'shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[12px] font-bold tabular-nums',
                    count > 0
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : 'bg-[#F1F5F9] text-[#64748B]',
                  ].join(' ')}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Search & Real Status Filter Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-3">
        <div className="relative min-w-[240px] flex-1">
          <label htmlFor="staff-directory-search" className="sr-only">
            {t('staff.searchLabel')}
          </label>
          <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-[#64748B]">
            <AppIcon name="search" size="sm" />
          </span>
          <input
            id="staff-directory-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('staff.searchPlaceholder')}
            className="admin-input min-h-[44px] ps-10 pe-3.5 text-[13.5px] font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTER_OPTIONS.map((status) => {
            const isSelected = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setStatusFilter(status)}
                className={[
                  'min-h-[44px] cursor-pointer rounded-[10px] border px-3.5 py-2 text-[12.5px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]',
                  isSelected
                    ? 'border-[#4338CA] bg-[#4338CA] text-[#FFFFFF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]',
                ].join(' ')}
              >
                {t(`staff.statuses.${status}`)}
              </button>
            );
          })}
        </div>
      </section>

      {/* Real Staff Directory List (Ultra-Clean Single-Row Cards) */}
      {filteredStaff.length > 0 ? (
        <section className="space-y-3">
          {filteredStaff.map((staff) => {
            const dept = departments.find((d) => d.code === staff.departmentCode);
            const displayName = isAr ? staff.fullNameAr : staff.fullNameEn;
            const deptName = dept ? (isAr ? dept.nameAr : dept.nameEn) : staff.departmentCode;
            const initial = displayName.trim().slice(0, 1);

            return (
              <article
                key={staff.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] px-5 py-4"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-[15px] font-bold text-[#4338CA]"
                  >
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-[15.5px] font-bold text-[#0F172A]">
                      {displayName}
                    </h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#64748B]">
                      <span>{deptName}</span>
                      <span aria-hidden="true">•</span>
                      <span dir="ltr" className="font-mono">
                        {staff.email}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    dir="ltr"
                    className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-[12px] font-bold tabular-nums text-[#0F172A]"
                  >
                    {staff.employeeCode}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-[12px] font-bold ${STATUS_BADGE_STYLES[staff.employmentStatus]}`}
                  >
                    {t(`staff.statuses.${staff.employmentStatus}`)}
                  </span>
                  {staff.isSystemProtected && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-3 py-1 text-[12px] font-bold text-[#92400E]">
                      <AppIcon name="lock" size="xs" />
                      <span>{t('staff.protectedBadge')}</span>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="rounded-[16px] border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-8 text-center">
          <AppIcon name="users" size="xl" className="mx-auto text-[#94A3B8]" />
          <p className="mt-3 text-[14.5px] font-bold text-[#0F172A]">
            {deptFilter !== 'ALL'
              ? t('staff.emptyDepartment')
              : t('staff.emptySearch')}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2 text-[13px] font-bold text-[#0F172A] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
            >
              <span>{t('staff.showAllDepartments')}</span>
            </button>
          )}
        </div>
      )}

      {/* Honest Session-Only Integration Notice */}
      <div className="flex items-start gap-2.5 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-[12.5px] text-[#64748B]">
        <AppIcon name="shield" size="sm" className="mt-0.5 shrink-0 text-[#4338CA]" />
        <p className="leading-relaxed">{t('staff.backendPendingNotice')}</p>
      </div>
    </div>
  );
}
