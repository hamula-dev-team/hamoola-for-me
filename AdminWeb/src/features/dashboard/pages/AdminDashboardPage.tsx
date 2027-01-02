import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { DashboardIdentityCommandHub } from '../components/DashboardIdentityCommandHub.tsx';
import { DashboardOperationsCommandStrip } from '../components/DashboardOperationsCommandStrip.tsx';

export function AdminDashboardPage() {
  const { t, i18n } = useTranslation('admin');
  const { currentStaff } = useAdminStore();

  const isAr = !i18n.language.startsWith('en');
  const firstName = (isAr ? currentStaff.fullNameAr : currentStaff.fullNameEn)
    .trim()
    .split(/\s+/)[0] || t('dashboard.defaultStaffName');

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span aria-hidden="true" className="text-[24px] leading-none">👋</span>
            <h1 className="text-[22px] font-bold text-ink">
              {t('dashboard.welcomeTitle', { name: firstName })}
            </h1>
          </div>
          <p className="text-[14px] font-bold text-primary-text">
            {t('dashboard.accountName')}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-[12px] font-semibold text-success-strong">
          <span className="h-2 w-2 rounded-full bg-[#10B981]" />
          <span dir="ltr" className="tabular-nums">
            {currentStaff.employeeCode}
          </span>
        </span>
      </header>

      <DashboardIdentityCommandHub />

      <DashboardOperationsCommandStrip />
    </div>
  );
}
