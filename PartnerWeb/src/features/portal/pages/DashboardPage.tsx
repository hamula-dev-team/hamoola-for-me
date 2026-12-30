import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { fetchMyPartnerVerificationApi } from '../../../shared/api/verificationApi.ts';
import { usePartnerSession as usePartnerActorSession } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { getActivePartnerToken } from '../../../shared/session/sessionManager.ts';
import {
  getCarrierRatingsSummary,
  getCarrierReliability,
} from '../../execution/api/executionApi.ts';
import type {
  CarrierRatingsSummaryDto,
  CarrierReliabilityDto,
} from '../../execution/types/execution.types.ts';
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
  const { t, i18n } = useTranslation(['portal', 'marketplace', 'execution', 'common']);
  const { user } = usePartnerSession();
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerActorSession();
  const [opsSummary, setOpsSummary] = useState<PartnerMarketplaceDashboardSummaryDto | null>(null);
  const [reliability, setReliability] = useState<CarrierReliabilityDto | null>(null);
  const [ratingsSummary, setRatingsSummary] = useState<CarrierRatingsSummaryDto | null>(null);
  const [opsLoading, setOpsLoading] = useState(true);
  const [opsError, setOpsError] = useState(false);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);

  const actor = useMemo(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorRole, accountType, actorUserId, partnerAccountId],
  );

  useEffect(() => {
    const controller = new AbortController();
    Promise.allSettled([
      getPartnerDashboardSummary(actor, controller.signal),
      getCarrierReliability(actor.partnerAccountId, actor, controller.signal),
      getCarrierRatingsSummary(actor.partnerAccountId, actor, controller.signal),
    ]).then(([dashRes, relRes, rateRes]) => {
      if (controller.signal.aborted) return;
      if (dashRes.status === 'fulfilled') {
        setOpsSummary(dashRes.value);
        setOpsError(false);
      } else {
        setOpsError(true);
      }
      if (relRes.status === 'fulfilled') {
        setReliability(relRes.value);
      }
      if (rateRes.status === 'fulfilled') {
        setRatingsSummary(rateRes.value);
      }
      setOpsLoading(false);
    });
    return () => controller.abort();
  }, [actor]);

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
          <h1 className="text-[22px] font-extrabold text-ink">
            {t('portal:screens.DashboardScreen.title')}
          </h1>
          <p className="mt-1 text-[14px] text-ink-secondary">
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
                to="/execution"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[13px] font-bold text-primary-text hover:bg-primary/15"
              >
                <AppIcon name="truck" size="xs" />
                <span>{t('portal:screens.DashboardScreen.opsHub.activeExecution')}</span>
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
                  className="surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5"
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
                  className="surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5"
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

        {/* Carrier Operational Trust Snapshot (DEC-PROD-012) + Account Summary */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {user?.verificationStatus !== 'VERIFIED' && (
            <section className="partner-surface-card flex flex-col justify-between rounded-2xl border border-line-subtle bg-surface p-6 lg:col-span-2">
              <div>
                <h2 className="text-[16px] font-extrabold text-ink">
                  {t('portal:screens.DashboardScreen.verificationCardTitle')}
                </h2>
                <p className="mt-2 inline-block rounded-full bg-surface-subtle px-3 py-0.5 text-[12px] font-bold text-primary-text">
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
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-5 text-[13px] font-bold text-white hover:opacity-90"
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

          <section className="partner-surface-card flex flex-col justify-between space-y-4 rounded-2xl border border-line-subtle bg-surface p-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="icon-chip icon-chip--success">
                    <AppIcon name="shield-check" size="sm" />
                  </span>
                  <div>
                    <h2 className="text-[16px] font-extrabold text-ink">
                      {t('execution:trustSnapshot.title')}
                    </h2>
                    <p className="text-[12px] text-ink-muted">
                      {t('execution:trustSnapshot.subtitle')}
                    </p>
                  </div>
                </div>
                {reliability && (
                  <StatusBadge
                    tone={
                      reliability.reliabilityTier === 'HighReliability'
                        ? 'success'
                        : reliability.reliabilityTier === 'SteadyPerformance'
                          ? 'info'
                          : reliability.reliabilityTier === 'UnderMonitoring'
                            ? 'warning'
                            : 'neutral'
                    }
                    label={t(
                      `execution:trustSnapshot.tiers.${reliability.reliabilityTier ?? 'NewVerified'}`,
                      { defaultValue: reliability.reliabilityTier ?? 'NewVerified' },
                    )}
                  />
                )}
              </div>

              {reliability ? (
                reliability.isSampleSufficient ? (
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                      <p className="text-[11.5px] font-semibold text-ink-muted">
                        {t('execution:reliability.completionRate')}
                      </p>
                      <p dir="ltr" className="mt-1 text-[19px] font-extrabold tabular-nums text-success-strong">
                        {reliability.completionRatePercent ?? 0}%
                      </p>
                    </div>
                    <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                      <p className="text-[11.5px] font-semibold text-ink-muted">
                        {t('execution:reliability.cleanEpodRate')}
                      </p>
                      <p dir="ltr" className="mt-1 text-[19px] font-extrabold tabular-nums text-primary-text">
                        {reliability.cleanEpodRatePercent ?? 0}%
                      </p>
                    </div>
                    <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                      <p className="text-[11.5px] font-semibold text-ink-muted">
                        {t('execution:trustSnapshot.verifiedRating')}
                      </p>
                      <p dir="ltr" className="mt-1 text-[19px] font-extrabold tabular-nums text-warning-strong">
                        {reliability.isRatingSampleSufficient && reliability.averageRating !== null && reliability.averageRating !== undefined
                          ? `★ ${reliability.averageRating.toFixed(1)}`
                          : '—'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
                    <div className="flex items-center justify-between text-[12.5px] font-bold text-ink">
                      <span>{t('execution:trustSnapshot.unlockProgress')}</span>
                      <span dir="ltr" className="tabular-nums text-primary-text">
                        {reliability.resolvedTripsCount} / {reliability.minimumTripsRequired}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-line-subtle">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{
                          width: `${Math.min(100, Math.round((reliability.resolvedTripsCount / Math.max(1, reliability.minimumTripsRequired)) * 100))}%`,
                        }}
                      />
                    </div>
                    <p className="text-[12px] text-ink-muted">
                      {t('execution:trustSnapshot.unlockHint', {
                        min: reliability.minimumTripsRequired,
                      })}
                    </p>
                  </div>
                )
              ) : null}

              {ratingsSummary && Object.keys(ratingsSummary.tagCounts).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(ratingsSummary.tagCounts)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 4)
                    .map(([tag, count]) => (
                      <span
                        key={tag}
                        className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-[11.5px] font-bold text-ink-secondary"
                      >
                        {t(`execution:trustSnapshot.tags.${tag}`, { defaultValue: tag })}{' '}
                        <span dir="ltr" className="tabular-nums text-primary-text">({count})</span>
                      </span>
                    ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3">
              <span className="text-[12px] text-ink-muted">
                {t('execution:reliability.verifiedSeparate')}
              </span>
              <Link
                to="/execution"
                className="text-[12.5px] font-bold text-primary-text hover:underline"
              >
                {t('execution:trustSnapshot.viewTrips')}
              </Link>
            </div>
          </section>

          <section className="partner-surface-card rounded-2xl border border-line-subtle bg-surface p-6">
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
                <dd className="rounded-full bg-primary-soft px-3 py-0.5 text-[12px] font-bold text-primary-text">
                  {t(statusLabelKey(user?.verificationStatus))}
                </dd>
              </div>
            </dl>

            <div className="mt-5 border-t border-line-subtle pt-4">
              <Link
                to="/account/security"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-line bg-surface-subtle px-4 text-[13px] font-bold text-ink hover:border-primary hover:text-primary-text"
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
