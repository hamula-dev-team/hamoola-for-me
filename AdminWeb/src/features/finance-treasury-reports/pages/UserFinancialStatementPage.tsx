import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { UserStatementBuilderView } from '../components/UserStatementBuilderView.tsx';

const CURRENCIES = ['YER', 'SAR', 'USD'] as const;

/** Standalone route for direct per-user or per-sub-account PDF statements (/finance/reports/user-statement/:ownerAccountId). */
export function UserFinancialStatementPage() {
  const { ownerAccountId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['treasuryReports', 'common']);
  const isArabic = i18n.language === 'ar';

  const initialCurrency = searchParams.get('currency');
  const [currencyCode, setCurrencyCode] = useState<(typeof CURRENCIES)[number]>(
    initialCurrency === 'SAR' || initialCurrency === 'USD' ? initialCurrency : 'YER',
  );
  const initialAccountId = searchParams.get('accountId') ?? '';

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } = useToastNotifications();

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('treasuryReports:pageTitle'),
        isArabic ? 'كشف حساب مستخدم' : 'User Statement',
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-bold text-ink-body hover:bg-surface-subtle"
            >
              <AppIcon name="chevronRight" size="xs" flipInRtl />
              <span>{isArabic ? 'رجوع' : 'Back'}</span>
            </button>
            <h1 className="text-[20px] font-bold text-ink">
              {isArabic ? 'كشف الحساب المالي' : 'Financial Account Statement'}
            </h1>
          </div>

          <div className="inline-flex rounded-[11px] border border-line-subtle bg-surface p-1">
            {CURRENCIES.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setCurrencyCode(code)}
                className={`cursor-pointer rounded-[8px] px-3 py-1 font-mono text-[12.5px] font-bold transition ${
                  currencyCode === code ? 'bg-primary text-on-accent' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <UserStatementBuilderView
          currencyCode={currencyCode}
          decimalsMap={{ YER: 0, SAR: 2, USD: 2 }}
          initialOwnerAccountId={ownerAccountId}
          initialSubAccountId={initialAccountId}
          onNotify={(tone, msg) => pushToast(tone, msg)}
        />
      </div>

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </AdminShell>
  );
}
