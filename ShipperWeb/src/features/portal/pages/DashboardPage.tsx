import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useShipperSession as useShipperProfileSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';
import { shipperLoadsApi } from '../../loads/api/shipperLoadsApi.ts';
import type { ShipperDashboardSummaryDto } from '../../loads/types/loads.types.ts';
import { ShipperShellLayout } from '../components/ShipperShellLayout.tsx';

export function DashboardPage() {
  const { t, i18n } = useTranslation(['verification', 'loads', 'common']);
  const { user } = useShipperSession();
  const { actorUserId, ownerAccountId, profileType } = useShipperProfileSession();
  const [opsSummary, setOpsSummary] = useState<ShipperDashboardSummaryDto | null>(null);
  const [opsLoading, setOpsLoading] = useState(true);
  const [opsError, setOpsError] = useState(false);

  const actor = useMemo(
    () => ({ actorUserId, ownerAccountId, profileType }),
    [actorUserId, ownerAccountId, profileType],
  );

  useEffect(() => {
    const controller = new AbortController();
    shipperLoadsApi
      .getDashboardSummary(actor, controller.signal)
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

  const fullName =
    [user?.firstName, user?.secondName, user?.lastName]
      .filter(Boolean)
      .join(' ') || t('screens.DashboardScreen.defaultShipperName');

  const accountTypeLabel = user
    ? t(`screens.DashboardScreen.accountTypes.${user.accountType}`)
    : '';

  const verificationLabel = user
    ? t(
        `screens.DashboardScreen.verificationStatuses.${user.verificationStatus}`,
      )
    : '';

  const commercialStatusLabel =
    user?.company.status === 'NOT_SUBMITTED'
      ? t('screens.DashboardScreen.cards.notUpgradedYet')
      : t(`screens.ProfileDocumentsScreen.statuses.${user?.company.status}`);

  return (
    <ShipperShellLayout>
      <div className="space-y-6 text-start">
        <header className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('screens.DashboardScreen.welcomeHeading', { name: fullName })}
            </h1>
            {user?.customerCode && (
              <span
                dir="ltr"
                className="inline-flex items-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-0.5 text-[12px] font-bold text-[#0F4C81] tabular-nums dark:border-[#1E40AF] dark:bg-[#172554]/60 dark:text-[#93C5FD]"
              >
                {user.customerCode}
              </span>
            )}
          </div>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.DashboardScreen.subtitle')}
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Account Type Card */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.DashboardScreen.accountTypeLabel')}
              </span>
              <AppIcon
                name="userCircle"
                size="md"
                className="text-[#0F4C81] dark:text-[#60A5FA]"
              />
            </div>
            <p className="mt-3 text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {accountTypeLabel}
            </p>
            <Link
              to="/profile/documents"
              className="mt-4 inline-block text-[13px] font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
            >
              {t('screens.DashboardScreen.cards.goToDocuments')}
            </Link>
          </div>

          {/* Identity Status Card */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.DashboardScreen.cards.identityStatusTitle')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                {user?.verificationStatus === 'UNDER_REVIEW' && (
                  <span className="hamoola-pulse-dot h-2.5 w-2.5 rounded-full bg-[#0F4C81] dark:bg-[#60A5FA]" />
                )}
                <AppIcon
                  name={
                    user?.verificationStatus === 'VERIFIED'
                      ? 'shieldCheck'
                      : user?.verificationStatus === 'UNDER_REVIEW'
                        ? 'clock'
                        : 'shieldAlert'
                  }
                  size="md"
                  className={
                    user?.verificationStatus === 'VERIFIED'
                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                      : user?.verificationStatus === 'UNDER_REVIEW'
                        ? 'text-[#0F4C81] dark:text-[#60A5FA]'
                        : user?.verificationStatus === 'REJECTED'
                          ? 'text-[#DC2626] dark:text-[#F87171]'
                          : 'text-[#F59E0B] dark:text-[#FBBF24]'
                  }
                />
              </span>
            </div>
            <p className="mt-3 text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {verificationLabel}
            </p>
            {user?.verificationStatus === 'REJECTED' && user.rejectionReason && (
              <p className="mt-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-[12px] font-semibold text-[#DC2626] dark:border-[#EF4444]/35 dark:bg-[#7F1D1D]/30 dark:text-[#FCA5A5]">
                {user.rejectionReason}
              </p>
            )}
            <Link
              to={
                user?.verificationStatus === 'UNVERIFIED' ||
                user?.verificationStatus === 'REJECTED'
                  ? '/verify-identity'
                  : '/profile/documents'
              }
              className="mt-4 inline-block text-[13px] font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
            >
              {user?.verificationStatus === 'UNVERIFIED' ||
              user?.verificationStatus === 'REJECTED'
                ? t('screens.DashboardScreen.cards.goToVerify')
                : t('screens.DashboardScreen.cards.goToDocuments')}
            </Link>
          </div>

          {/* Commercial Shipper Upgrade Card */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {t('screens.DashboardScreen.cards.commercialStatusTitle')}
              </span>
              <AppIcon
                name="building"
                size="md"
                className="text-[#0F4C81] dark:text-[#60A5FA]"
              />
            </div>
            <p className="mt-3 text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {commercialStatusLabel}
            </p>
            {user?.verificationStatus === 'VERIFIED' &&
              user?.company.status !== 'APPROVED' && (
                <Link
                  to="/upgrade-business"
                  className="mt-4 inline-block text-[13px] font-bold text-[#0F4C81] hover:underline dark:text-[#60A5FA]"
                >
                  {t('screens.DashboardScreen.cards.goToUpgrade')}
                </Link>
              )}
          </div>
        </div>

        {/* Live Shipper Operations Command Hub */}
        <section className="shipper-surface-card space-y-5 rounded-2xl border border-line-subtle bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="icon-chip icon-chip--primary">
                <AppIcon name="packageBox" size="sm" />
              </span>
              <div>
                <h2 className="text-[17px] font-bold text-ink">
                  {t('verification:screens.DashboardScreen.cards.activeShipmentsTitle')}
                </h2>
                <p className="text-[12.5px] text-ink-muted">
                  {t('verification:screens.DashboardScreen.opsHub.subtitle')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/loads/new"
                className="shipper-btn-press inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
              >
                <AppIcon name="plus" size="xs" />
                <span>{t('verification:screens.DashboardScreen.opsHub.newSingleLoad')}</span>
              </Link>
              <Link
                to="/loads/bulk-create"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[13px] font-bold text-primary-text hover:bg-primary/15"
              >
                <AppIcon name="layers" size="xs" />
                <span>{t('verification:screens.DashboardScreen.opsHub.newBulkBatch')}</span>
              </Link>
              <Link
                to="/wallet"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:bg-surface-subtle"
              >
                <AppIcon name="wallet" size="xs" />
                <span>{t('common:nav.items.wallet')}</span>
              </Link>
            </div>
          </div>

          {opsLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-20 animate-pulse rounded-[12px] border border-line-subtle bg-surface-subtle"
                />
              ))}
            </div>
          ) : opsError ? (
            <p className="rounded-[12px] border border-warning-border bg-notice-soft px-4 py-3 text-[13px] font-semibold text-warning-strong">
              {t('verification:screens.DashboardScreen.opsHub.loadError')}
            </p>
          ) : opsSummary ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <Link
                  to="/loads/drafts"
                  className="surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5"
                >
                  <p className="text-[12px] font-semibold text-ink-muted">
                    {t('verification:screens.DashboardScreen.opsHub.drafts')}
                  </p>
                  <p dir="ltr" className="mt-1 text-[22px] font-extrabold text-ink tabular-nums">
                    {opsSummary.draftCount}
                  </p>
                </Link>
                <Link
                  to="/loads/active?status=Published"
                  className="surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 card-stripe-primary"
                >
                  <p className="text-[12px] font-semibold text-ink-muted">
                    {t('verification:screens.DashboardScreen.opsHub.published')}
                  </p>
                  <p dir="ltr" className="mt-1 text-[22px] font-extrabold text-primary-text tabular-nums">
                    {opsSummary.publishedCount}
                  </p>
                </Link>
                <Link
                  to="/loads/active?status=EscrowFunded,InTransit"
                  className="surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 card-stripe-success"
                >
                  <p className="text-[12px] font-semibold text-ink-muted">
                    {t('verification:screens.DashboardScreen.opsHub.fundedAndTransit')}
                  </p>
                  <p dir="ltr" className="mt-1 text-[22px] font-extrabold text-success-strong tabular-nums">
                    {opsSummary.escrowFundedCount + opsSummary.inTransitCount}
                  </p>
                </Link>
                <Link
                  to="/loads/drafts"
                  className="surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5"
                >
                  <p className="text-[12px] font-semibold text-ink-muted">
                    {t('verification:screens.DashboardScreen.opsHub.bulkBatches')}
                  </p>
                  <p dir="ltr" className="mt-1 text-[22px] font-extrabold text-ink tabular-nums">
                    {opsSummary.creationBatchesCount}
                  </p>
                </Link>
                <Link
                  to={
                    opsSummary.disputedCount > 0
                      ? '/loads/active?status=Disputed'
                      : '/loads/active?status=Completed'
                  }
                  className={`surface-card-interactive rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 ${
                    opsSummary.disputedCount > 0 ? 'card-stripe-danger' : ''
                  }`}
                >
                  <p className="text-[12px] font-semibold text-ink-muted">
                    {opsSummary.disputedCount > 0
                      ? t('verification:screens.DashboardScreen.opsHub.disputed')
                      : t('verification:screens.DashboardScreen.opsHub.completed')}
                  </p>
                  <p
                    dir="ltr"
                    className={`mt-1 text-[22px] font-extrabold tabular-nums ${
                      opsSummary.disputedCount > 0 ? 'text-danger-strong' : 'text-ink'
                    }`}
                  >
                    {opsSummary.disputedCount > 0 ? opsSummary.disputedCount : opsSummary.completedCount}
                  </p>
                </Link>
              </div>

              {opsSummary.recentLoads.length === 0 ? (
                <p className="text-[13.5px] text-ink-muted">
                  {t('verification:screens.DashboardScreen.cards.activeShipmentsEmpty')}
                </p>
              ) : (
                <div className="space-y-2">
                  <h3 className="text-[13.5px] font-bold text-ink">
                    {t('verification:screens.DashboardScreen.opsHub.recentLoadsTitle')}
                  </h3>
                  <div className="divide-y divide-line-subtle rounded-[12px] border border-line-subtle">
                    {opsSummary.recentLoads.map((item) => {
                      const targetUrl =
                        item.loadStatus === 'Draft'
                          ? `/loads/drafts/${encodeURIComponent(item.loadId)}`
                          : `/loads/active/${encodeURIComponent(item.loadId)}`;
                      return (
                        <Link
                          key={item.loadId}
                          to={targetUrl}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition hover:bg-surface-subtle"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span dir="ltr" className="font-mono text-[13px] font-bold text-ink tabular-nums">
                              {item.publicLoadNumber || item.loadId.slice(0, 8)}
                            </span>
                            <StatusBadge
                              label={t(`loads:table.loadStatuses.${item.loadStatus}`, {
                                defaultValue: item.loadStatus,
                              })}
                              tone={
                                item.loadStatus === 'Disputed' || item.loadStatus === 'Cancelled'
                                  ? 'danger'
                                  : item.loadStatus === 'EscrowFunded' ||
                                      item.loadStatus === 'InTransit' ||
                                      item.loadStatus === 'Completed'
                                    ? 'success'
                                    : item.loadStatus === 'Suspended'
                                      ? 'warning'
                                      : item.loadStatus === 'Published'
                                        ? 'info'
                                        : 'neutral'
                              }
                            />
                            {item.creationBatchId && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-2 py-0.5 text-[11px] font-bold text-info-strong">
                                <AppIcon name="layers" size="xs" />
                                #{item.batchSequenceNumber ?? 1}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 text-[12.5px] font-semibold text-ink-muted tabular-nums">
                            {item.estimatedTotalWeightKg ? (
                              <span dir="ltr">
                                {(item.estimatedTotalWeightKg / 1000).toFixed(1)}{' '}
                                {t('loads:table.tonUnit')}
                              </span>
                            ) : null}
                            {item.freightPriceAmount ? (
                              <span dir="ltr" className="font-bold text-primary-text">
                                {item.freightPriceAmount.toLocaleString()} {item.loadCurrency ?? ''}
                              </span>
                            ) : null}
                            <span dir="ltr" className="text-[11.5px]">
                              {new Intl.DateTimeFormat(i18n.language.startsWith('ar') ? 'ar-YE-u-nu-latn' : 'en-GB', {
                                dateStyle: 'short',
                              }).format(new Date(item.updatedAtUtc))}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </section>
      </div>
    </ShipperShellLayout>
  );
}
