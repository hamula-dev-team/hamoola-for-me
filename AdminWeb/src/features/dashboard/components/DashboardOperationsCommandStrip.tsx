import { type ComponentProps, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAdminSession } from '../../../shared/auth/adminSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { loadsMarketplaceApi } from '../../operations-loads-marketplace/api/loadsMarketplaceApi.ts';
import type { AdminMarketplaceDashboardSummaryDto } from '../../operations-loads-marketplace/types/loadsMarketplace.types.ts';

type IconName = ComponentProps<typeof AppIcon>['name'];

interface OpsMetricItem {
  key: string;
  label: string;
  value: number;
  icon: IconName;
  chipTone: string;
  stripeClass: string;
  to: string;
  alert?: boolean;
}

/**
 * Live Marketplace, Financial Escrow & Outbox Operations strip for AdminWeb Dashboard.
 * Renders cleanly alongside Shehab's DashboardIdentityCommandHub without touching it.
 */
export function DashboardOperationsCommandStrip() {
  const { t } = useTranslation('admin');
  const { role } = useAdminSession();
  const [summary, setSummary] = useState<AdminMarketplaceDashboardSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const canViewOperations =
    role === 'SuperAdmin' || role === 'Admin' || role === 'FinanceAdmin';

  useEffect(() => {
    if (!canViewOperations) return;
    const controller = new AbortController();
    loadsMarketplaceApi
      .getDashboardSummary(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setSummary(data);
        setError(false);
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, [canViewOperations]);

  if (!canViewOperations) return null;

  const metrics: OpsMetricItem[] = summary
    ? [
        {
          key: 'published',
          label: t('dashboard.opsStrip.publishedLoads'),
          value: summary.activePublishedLoadsCount,
          icon: 'truck',
          chipTone: 'icon-chip--primary',
          stripeClass: 'card-stripe-primary',
          to: '/operations/loads-marketplace',
        },
        {
          key: 'preholds',
          label: t('dashboard.opsStrip.activePreHolds'),
          value: summary.activePreHoldCyclesCount,
          icon: 'shieldCheck',
          chipTone: 'icon-chip--success',
          stripeClass: 'card-stripe-success',
          to: '/operations/loads-marketplace',
        },
        {
          key: 'pendingBids',
          label: t('dashboard.opsStrip.pendingBids'),
          value: summary.activePendingBidsCount,
          icon: 'layers',
          chipTone: 'icon-chip--info',
          stripeClass: 'card-stripe-info',
          to: '/operations/loads-marketplace',
        },
        {
          key: 'fundedAwards',
          label: t('dashboard.opsStrip.fundedAwards'),
          value: summary.activeEscrowFundedAwardsCount,
          icon: 'wallet',
          chipTone: 'icon-chip--gold',
          stripeClass: 'card-stripe-gold',
          to: '/finance/ledger-sagas',
        },
        {
          key: 'holds',
          label: t('dashboard.opsStrip.activeHolds'),
          value: summary.activeHoldsCount,
          icon: 'lock',
          chipTone: summary.activeHoldsCount > 0 ? 'icon-chip--warning' : 'icon-chip--obsidian',
          stripeClass: summary.activeHoldsCount > 0 ? 'card-stripe-warning' : '',
          to: '/operations/loads-marketplace',
          alert: summary.activeHoldsCount > 0,
        },
        {
          key: 'reversals',
          label: t('dashboard.opsStrip.pendingReversals'),
          value: summary.pendingReversalsCount,
          icon: 'refresh',
          chipTone: summary.pendingReversalsCount > 0 ? 'icon-chip--warning' : 'icon-chip--obsidian',
          stripeClass: summary.pendingReversalsCount > 0 ? 'card-stripe-warning' : '',
          to: '/operations/loads-marketplace?tab=reversals',
          alert: summary.pendingReversalsCount > 0,
        },
        {
          key: 'disputes',
          label: t('dashboard.opsStrip.openDisputes'),
          value: summary.openDisputesCount,
          icon: 'alertTriangle',
          chipTone: summary.openDisputesCount > 0 ? 'icon-chip--danger' : 'icon-chip--obsidian',
          stripeClass: summary.openDisputesCount > 0 ? 'card-stripe-danger' : '',
          to: '/operations/loads-marketplace?tab=disputes',
          alert: summary.openDisputesCount > 0,
        },
        {
          key: 'outbox',
          label: t('dashboard.opsStrip.outboxHealth'),
          value: summary.outboxDeadLetterCount > 0 ? summary.outboxDeadLetterCount : summary.outboxPendingCount,
          icon: 'clock',
          chipTone: summary.outboxDeadLetterCount > 0 ? 'icon-chip--danger' : 'icon-chip--success',
          stripeClass: summary.outboxDeadLetterCount > 0 ? 'card-stripe-danger' : 'card-stripe-success',
          to: '/operations/loads-marketplace',
          alert: summary.outboxDeadLetterCount > 0,
        },
      ]
    : [];

  return (
    <section
      aria-label={t('dashboard.opsStrip.title')}
      className="admin-surface-card space-y-4 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="icon-chip icon-chip--primary">
            <AppIcon name="truck" size="sm" />
          </span>
          <div>
            <h2 className="text-[16px] font-bold text-ink">
              {t('dashboard.opsStrip.title')}
            </h2>
            <p className="text-[12.5px] text-ink-muted">
              {t('dashboard.opsStrip.subtitle')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/operations/loads-marketplace"
            className="btn-primary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px]"
          >
            <AppIcon name="layers" size="xs" />
            <span>{t('dashboard.opsStrip.openLoadsTower')}</span>
          </Link>
          <Link
            to="/governance/policies"
            className="btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-[12.5px]"
          >
            <span>{t('dashboard.opsStrip.openPolicies')}</span>
          </Link>
          <Link
            to="/governance/settings"
            className="btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-[12.5px]"
          >
            <span>{t('dashboard.opsStrip.openSettings')}</span>
          </Link>
          <Link
            to="/finance/security-deposits"
            className="btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-[12.5px]"
          >
            <span>{t('dashboard.opsStrip.openDeposits')}</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse rounded-[14px] border border-line-subtle bg-surface-subtle"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="status"
          className="rounded-[12px] border border-warning-border bg-notice-soft px-4 py-3 text-[13px] font-semibold text-warning-strong"
        >
          {t('dashboard.opsStrip.loadError')}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {metrics.map((item) => (
            <Link
              key={item.key}
              to={item.to}
              className={`surface-card-interactive flex items-center justify-between gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5 ${item.stripeClass}`}
            >
              <div className="min-w-0">
                <p className="truncate text-[12px] font-semibold text-ink-muted">
                  {item.label}
                </p>
                <p
                  dir="ltr"
                  className={`mt-1 text-[22px] font-extrabold tabular-nums ${
                    item.alert ? 'text-danger-strong' : 'text-ink'
                  }`}
                >
                  {item.value}
                </p>
              </div>
              <span className={`icon-chip shrink-0 ${item.chipTone}`}>
                <AppIcon name={item.icon} size="sm" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
