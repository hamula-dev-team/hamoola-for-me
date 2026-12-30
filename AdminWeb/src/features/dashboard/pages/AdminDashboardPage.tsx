import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { formatShortPersonName } from '../../../shared/utils/personName.ts';
import { DashboardIdentityCommandHub } from '../components/DashboardIdentityCommandHub.tsx';
import { DashboardOperationsCommandStrip } from '../components/DashboardOperationsCommandStrip.tsx';

export function AdminDashboardPage() {
  const { t, i18n } = useTranslation('admin');
  const { currentStaff } = useAdminStore();

  const isAr = !i18n.language.startsWith('en');
  const shortName = formatShortPersonName(
    isAr ? currentStaff.fullNameAr : currentStaff.fullNameEn,
  );

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
        <h1 className="text-[22px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
          {t('dashboard.welcomeTitle', { name: shortName })}
        </h1>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-[12px] font-semibold text-[#059669] dark:bg-emerald-500/15 dark:text-emerald-300">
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
