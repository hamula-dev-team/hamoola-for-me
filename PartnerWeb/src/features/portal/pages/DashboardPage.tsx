import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { usePartnerSession as usePartnerActorSession } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { getPartnerDashboardSummary } from '../../marketplace/api/marketplaceApi.ts';
import type { PartnerMarketplaceDashboardSummaryDto } from '../../marketplace/types/marketplace.types.ts';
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
  const { t, i18n } = useTranslation(['portal', 'marketplace', 'common']);
  const { user } = usePartnerSession();
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerActorSession();
  const [opsSummary, setOpsSummary] = useState<PartnerMarketplaceDashboardSummaryDto | null>(null);
  const [opsLoading, setOpsLoading] = useState(true);
  const [opsError, setOpsError] = useState(false);

  const actor = useMemo(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorRole, accountType, actorUserId, partnerAccountId],
  );

  useEffect(() => {
    const controller = new AbortController();
    getPartnerDashboardSummary(actor, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setOpsSummary(res);
        setOpsError(false);
        setOpsLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setOpsError(true);
        setOpsLoading(false);
      });
    return () => controller.abort();
  }, [actor]);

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

        {/* Live Partner Marketplace & Bids Command Hub */}
        <section className="partner-surface-card space-y-5 rounded-2xl border border-line-subtle bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="icon-chip icon-chip--primary">
                <AppIcon name="truck" size="sm" />
              </span>
              <div>
                <h2 className="text-[17px] font-extrabold text-ink">
                  {t('portal:screens.DashboardScreen.opsHub.title')}
                </h2>
                <p className="text-[12.5px] text-ink-muted">
                  {t('portal:screens.DashboardScreen.opsHub.subtitle')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/marketplace/loads"
                className="partner-btn-press inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
              >
                <AppIcon name="search" size="xs" />
                <span>{t('portal:screens.DashboardScreen.opsHub.browseMarket')}</span>
              </Link>
              <Link
                to="/marketplace/my-bids"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[13px] font-bold text-primary-text hover:bg-primary/15"
              >
                <span>{t('portal:screens.DashboardScreen.opsHub.myBids')}</span>
              </Link>
              <Link
                to="/wallet"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:bg-surface-subtle"
              >
                <span>{t('portal:screens.DashboardScreen.opsHub.walletAndDeposit')}</span>
              </Link>
            </div>
          </div>

          {opsLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-20 animate-pulse rounded-[12px] border border-line-subtle bg-surface-subtle"
                />
              ))}
            </div>
          ) : opsError ? (
            <p className="rounded-[12px] border border-warning-border bg-notice-soft px-4 py-3 text-[13px] font-semibold text-warning-strong">
              {t('portal:screens.DashboardScreen.opsHub.loadError')}
            </p>
          ) : opsSummary ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Link
                  to="/marketplace/loads"
                  className="surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 card-stripe-primary"
                >
                  <p className="text-[12px] font-semibold text-ink-muted">
                    {t('portal:screens.DashboardScreen.opsHub.availableLoads')}
                  </p>
                  <p dir="ltr" className="mt-1 text-[22px] font-extrabold text-primary-text tabular-nums">
                    {opsSummary.availableMarketplaceLoadsCount}
                  </p>
                </Link>
                <Link
                  to="/marketplace/loads?pricingMode=FixedPriceInstantBook"
                  className="surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 card-stripe-success"
                >
                  <p className="text-[12px] font-semibold text-ink-muted">
                    {t('portal:screens.DashboardScreen.opsHub.instantBookLoads')}
                  </p>
                  <p dir="ltr" className="mt-1 text-[22px] font-extrabold text-success-strong tabular-nums">
                    {opsSummary.instantBookAvailableCount}
                  </p>
                </Link>
                <Link
                  to="/marketplace/my-bids"
                  className="surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5"
                >
                  <p className="text-[12px] font-semibold text-ink-muted">
                    {t('portal:screens.DashboardScreen.opsHub.pendingBids')}
                  </p>
                  <p dir="ltr" className="mt-1 text-[22px] font-extrabold text-ink tabular-nums">
                    {opsSummary.myPendingBidsCount}
                  </p>
                </Link>
                <Link
                  to="/marketplace/my-bids?tab=awards"
                  className="surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5"
                >
                  <p className="text-[12px] font-semibold text-ink-muted">
                    {opsSummary.myOpenDisputesCount > 0
                      ? t('portal:screens.DashboardScreen.opsHub.openDisputes')
                      : t('portal:screens.DashboardScreen.opsHub.activeAwards')}
                  </p>
                  <p
                    dir="ltr"
                    className={`mt-1 text-[22px] font-extrabold tabular-nums ${
                      opsSummary.myOpenDisputesCount > 0 ? 'text-danger-strong' : 'text-ink'
                    }`}
                  >
                    {opsSummary.myOpenDisputesCount > 0
                      ? opsSummary.myOpenDisputesCount
                      : opsSummary.myAcceptedAwardsCount}
                  </p>
                </Link>
              </div>

              {opsSummary.recentBids.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-[13.5px] font-bold text-ink">
                    {t('portal:screens.DashboardScreen.opsHub.recentBidsTitle')}
                  </h3>
                  <div className="divide-y divide-line-subtle rounded-[12px] border border-line-subtle">
                    {opsSummary.recentBids.map((bid) => (
                      <Link
                        key={bid.bidId}
                        to={
                          bid.bidStatus === 'Accepted'
                            ? '/marketplace/my-bids?tab=awards'
                            : `/marketplace/loads/${encodeURIComponent(bid.publishingCycleId)}`
                        }
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:bg-surface-subtle"
                      >
                        <div className="flex items-center gap-2">
                          <span dir="ltr" className="font-mono text-[13px] font-bold text-ink tabular-nums">
                            {bid.publicLoadNumber || bid.publishingCycleId.slice(0, 8)}
                          </span>
                          <StatusBadge
                            label={t(`marketplace:myBids.statuses.${bid.bidStatus}`, {
                              defaultValue: bid.bidStatus,
                            })}
                            tone={
                              bid.bidStatus === 'Accepted'
                                ? 'success'
                                : bid.bidStatus === 'Pending'
                                  ? 'info'
                                  : 'neutral'
                            }
                          />
                        </div>
                        <div className="flex items-center gap-3 text-[12.5px] font-semibold tabular-nums">
                          <span dir="ltr" className="font-bold text-primary-text">
                            {bid.offeredAmount.toLocaleString()} {bid.loadCurrency}
                          </span>
                          <span dir="ltr" className="text-[11.5px] text-ink-muted">
                            {new Intl.DateTimeFormat(i18n.language.startsWith('ar') ? 'ar-YE-u-nu-latn' : 'en-GB', {
                              dateStyle: 'short',
                            }).format(new Date(bid.updatedAtUtc))}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </section>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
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
