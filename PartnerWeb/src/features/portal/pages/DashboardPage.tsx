import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { fetchMyPartnerVerificationApi } from '../../../shared/api/verificationApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { getActivePartnerToken } from '../../../shared/session/sessionManager.ts';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

function statusLabelKey(status: string | undefined): string {
  switch (status) {
    case 'VERIFIED':
      return 'portal:screens.PartnerShell.statusVerified';
    case 'UNDER_REVIEW':
      return 'portal:screens.PartnerShell.statusUnderReview';
    case 'REJECTED':
      return 'portal:screens.PartnerShell.statusRejected';
    default:
      return 'portal:screens.PartnerShell.statusUnverified';
  }
}

export function DashboardPage() {
  const { t, i18n } = useTranslation(['portal', 'common']);
  const { user } = usePartnerSession();
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);

  useEffect(() => {
    if (user?.verificationStatus !== 'REJECTED') {
      return;
    }
    const token = getActivePartnerToken();
    if (!token) return;
    let cancelled = false;
    void fetchMyPartnerVerificationApi(token, i18n.language).then((res) => {
      if (!cancelled && res.ok && res.data?.rejectionReason) {
        setRejectionReason(res.data.rejectionReason);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [i18n.language, user?.verificationStatus]);

  const displayedRejectionReason =
    user?.verificationStatus === 'REJECTED' ? rejectionReason : null;

  return (
    <PartnerShellLayout>
      <div className="space-y-6">
        <header>
          <h1 className="text-[22px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('portal:screens.DashboardScreen.title')}
          </h1>
          <p className="mt-1 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('portal:screens.DashboardScreen.subtitle')}
          </p>
        </header>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {user?.verificationStatus !== 'VERIFIED' && (
            <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs dark:border-[#293548] dark:bg-[#131C31]">
              <div>
                <h2 className="text-[16px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('portal:screens.DashboardScreen.verificationCardTitle')}
                </h2>
                <p className="mt-2 inline-block rounded-full bg-[#EFF6FF] px-3 py-0.5 text-[12px] font-bold text-[#0F4C81] dark:bg-[#172554] dark:text-[#38BDF8]">
                  {t(statusLabelKey(user?.verificationStatus))}
                </p>
                {displayedRejectionReason && (
                  <p className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                    {t('portal:screens.DashboardScreen.rejectionReasonPrefix', {
                      reason: displayedRejectionReason,
                    })}
                  </p>
                )}
              </div>
              <div className="mt-5">
                <Link
                  to="/verify-partner"
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-[#0F4C81] px-5 text-[13px] font-bold text-white hover:bg-[#0B3B64]"
                >
                  {user?.verificationStatus === 'REJECTED'
                    ? t('portal:screens.DashboardScreen.verificationActionResubmit')
                    : user?.verificationStatus === 'UNDER_REVIEW'
                      ? t('portal:screens.DashboardScreen.verificationActionView')
                      : t('portal:screens.DashboardScreen.verificationActionStart')}
                </Link>
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs dark:border-[#293548] dark:bg-[#131C31]">
            <h2 className="text-[16px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('portal:screens.DashboardScreen.accountSummaryTitle')}
            </h2>

            <dl className="mt-4 space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] pb-2.5 dark:border-[#293548]">
                <dt className="text-[#64748B] dark:text-[#94A3B8]">
                  {t('portal:screens.DashboardScreen.accountTypeLabel')}
                </dt>
                <dd className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('portal:screens.DashboardScreen.accountTypePartner')}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] pb-2.5 dark:border-[#293548]">
                <dt className="text-[#64748B] dark:text-[#94A3B8]">
                  {t('portal:screens.DashboardScreen.phoneLabel')}
                </dt>
                <dd dir="ltr" className="font-bold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                  {user ? `${user.countryCode} ${user.phoneNumber}` : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#64748B] dark:text-[#94A3B8]">
                  {t('portal:screens.DashboardScreen.verificationLabel')}
                </dt>
                <dd className="rounded-full bg-[#EFF6FF] px-3 py-0.5 text-[12px] font-bold text-[#0F4C81] dark:bg-[#172554] dark:text-[#38BDF8]">
                  {t(statusLabelKey(user?.verificationStatus))}
                </dd>
              </div>
            </dl>
          </section>

          <section className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs dark:border-[#293548] dark:bg-[#131C31]">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0F4C81] dark:bg-[#172554] dark:text-[#38BDF8]">
                <AppIcon name="shield-check" size="md" />
              </div>
              <h2 className="mt-4 text-[16px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('portal:screens.DashboardScreen.securityCardTitle')}
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                {t('portal:screens.DashboardScreen.securityCardBody')}
              </p>
            </div>

            <div className="mt-5">
              <Link
                to="/account/security"
                className="inline-flex h-10 items-center justify-center rounded-xl bg-[#0F4C81] px-5 text-[13px] font-bold text-white hover:bg-[#0B3B64]"
              >
                {t('portal:screens.DashboardScreen.securityCardBtn')}
              </Link>
            </div>
          </section>
        </div>
      </div>
    </PartnerShellLayout>
  );
}
