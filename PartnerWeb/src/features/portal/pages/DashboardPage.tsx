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
  const firstName =
    user?.firstName.trim() || t('portal:screens.DashboardScreen.defaultPartnerName');

  return (
    <PartnerShellLayout>
      <div className="space-y-6">
        <header className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span aria-hidden="true" className="text-[24px] leading-none">👋</span>
            <h1 className="text-[22px] font-extrabold text-ink">
              {t('portal:screens.DashboardScreen.welcomeHeading', { name: firstName })}
            </h1>
          </div>
          <p className="text-[14px] font-bold text-primary-text">
            {t('portal:screens.DashboardScreen.accountTypePartner')}
          </p>
        </header>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {user?.verificationStatus !== 'VERIFIED' && (
            <section className="flex flex-col justify-between rounded-2xl border border-line-subtle bg-surface p-6 shadow-2xs">
              <div>
                <h2 className="text-[16px] font-extrabold text-ink">
                  {t('portal:screens.DashboardScreen.verificationCardTitle')}
                </h2>
                <p className="mt-2 inline-block rounded-full border border-primary-border bg-primary-soft px-3 py-0.5 text-[12px] font-bold text-primary-text">
                  {t(statusLabelKey(user?.verificationStatus))}
                </p>
                {displayedRejectionReason && (
                  <p className="mt-2.5 rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
                    {t('portal:screens.DashboardScreen.rejectionReasonPrefix', {
                      reason: displayedRejectionReason,
                    })}
                  </p>
                )}
              </div>
              <div className="mt-5">
                <Link
                  to="/verify-partner"
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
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

          <section className="rounded-2xl border border-line-subtle bg-surface p-6 shadow-2xs">
            <h2 className="text-[16px] font-extrabold text-ink">
              {t('portal:screens.DashboardScreen.accountSummaryTitle')}
            </h2>

            <dl className="mt-4 space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-2.5">
                <dt className="text-ink-muted">
                  {t('portal:screens.DashboardScreen.accountTypeLabel')}
                </dt>
                <dd className="font-bold text-ink">
                  {t('portal:screens.DashboardScreen.accountTypePartner')}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-line-subtle pb-2.5">
                <dt className="text-ink-muted">
                  {t('portal:screens.DashboardScreen.phoneLabel')}
                </dt>
                <dd dir="ltr" className="font-bold tabular-nums text-ink">
                  {user ? `${user.countryCode} ${user.phoneNumber}` : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-muted">
                  {t('portal:screens.DashboardScreen.verificationLabel')}
                </dt>
                <dd className="rounded-full border border-primary-border bg-primary-soft px-3 py-0.5 text-[12px] font-bold text-primary-text">
                  {t(statusLabelKey(user?.verificationStatus))}
                </dd>
              </div>
            </dl>
          </section>

          <section className="flex flex-col justify-between rounded-2xl border border-line-subtle bg-surface p-6 shadow-2xs">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary-text">
                <AppIcon name="shield-check" size="md" />
              </div>
              <h2 className="mt-4 text-[16px] font-extrabold text-ink">
                {t('portal:screens.DashboardScreen.securityCardTitle')}
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                {t('portal:screens.DashboardScreen.securityCardBody')}
              </p>
            </div>

            <div className="mt-5">
              <Link
                to="/account/security"
                className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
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
