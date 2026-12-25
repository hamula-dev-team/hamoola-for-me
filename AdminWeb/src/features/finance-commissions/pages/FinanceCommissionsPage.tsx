import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAdminSession } from '../../../shared/auth/adminSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type { ActorOperationPolicyDto } from '../../governance-policies/types/policies.types.ts';
import { commissionsApi, type CommissionAuditLogDto } from '../api/commissionsApi.ts';

type CommissionsTab = 'rates' | 'audit';
const CALC_CURRENCIES = ['YER', 'SAR', 'USD'] as const;

function formatPercent(rate: number): string {
  return `${Number((rate * 100).toFixed(2))}%`;
}

function formatMoney(amount: number, currency: string): string {
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: currency === 'YER' ? 0 : 2,
  }).format(amount);
  return `${formatted} ${currency}`;
}

function parseJsonRate(json: string | null | undefined, key: 'ownerCommissionRate' | 'providerCommissionRate'): string | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as Record<string, unknown>;
    const val = parsed[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return formatPercent(val);
    }
    return null;
  } catch {
    return null;
  }
}

/** Finance-facing Hamoola marketplace commissions monitor (read-only for FinanceAdmin, SuperAdmin edits in Market Policies). */
export function FinanceCommissionsPage() {
  const { t, i18n } = useTranslation(['policies', 'common']);
  const isArabic = i18n.language === 'ar';
  const { role } = useAdminSession();
  const isSuperAdmin = role === 'SuperAdmin';

  const [activeTab, setActiveTab] = useState<CommissionsTab>('rates');
  const [policies, setPolicies] = useState<ActorOperationPolicyDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<CommissionAuditLogDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [calcCurrency, setCalcCurrency] = useState<(typeof CALC_CURRENCIES)[number]>('YER');
  const [calcAmount, setCalcAmount] = useState('100000');
  const [calcOwnerRole, setCalcOwnerRole] = useState('CommercialShipper');
  const [calcProviderRole, setCalcProviderRole] = useState('TransportPartner');

  const refresh = async (signal?: AbortSignal) => {
    setLoading(true);
    setError(false);
    const [ratesRes, auditRes] = await Promise.allSettled([
      commissionsApi.listCommissions(signal),
      commissionsApi.listAuditLog(signal),
    ]);
    if (signal?.aborted) return;
    if (ratesRes.status === 'fulfilled') setPolicies(ratesRes.value);
    if (auditRes.status === 'fulfilled') setAuditLogs(auditRes.value);
    if (ratesRes.status === 'rejected') setError(true);
    setLoading(false);
  };

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, []);

  const calcPreview = useMemo(() => {
    const freight = Number(calcAmount);
    const valid = Number.isFinite(freight) && freight > 0 ? freight : 0;
    const ownerPol = policies.find((p) => p.actorRoleCode === calcOwnerRole);
    const provPol = policies.find((p) => p.actorRoleCode === calcProviderRole);
    const ownerRate = ownerPol?.ownerCommissionRate ?? 0;
    const provRate = provPol?.providerCommissionRate ?? 0;
    const ownerFee = Math.round(valid * ownerRate * 100) / 100;
    const provFee = Math.round(valid * provRate * 100) / 100;
    return {
      freight: valid,
      ownerRate,
      provRate,
      ownerFee,
      provFee,
      totalShipperPays: valid + ownerFee,
      netCarrierReceives: Math.max(0, valid - provFee),
      platformRevenue: ownerFee + provFee,
    };
  }, [calcAmount, calcOwnerRole, calcProviderRole, policies]);

  const ownerRoles = policies.filter((p) =>
    p.actorRoleCode === 'IndividualShipper' || p.actorRoleCode === 'CommercialShipper' || p.actorRoleCode === 'TransportPartner',
  );
  const providerRoles = policies.filter((p) =>
    p.actorRoleCode === 'TransportPartner' || p.actorRoleCode === 'IndependentDriver',
  );

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('policies:commissionsPage.title'),
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
    >
      <div className="w-full space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[24px] font-bold tracking-tight text-ink">
                {t('policies:commissionsPage.title')}
              </h1>
              <StatusBadge
                label={
                  isSuperAdmin
                    ? t('policies:commissionsPage.superAdminEditBadge')
                    : t('policies:commissionsPage.financeReadOnlyBadge')
                }
                tone={isSuperAdmin ? 'info' : 'neutral'}
                locked={!isSuperAdmin}
              />
            </div>
            <p className="text-[13.5px] text-ink-muted">
              {t('policies:commissionsPage.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-body transition hover:bg-surface-subtle"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>
            {isSuperAdmin && (
              <Link
                to="/governance/policies"
                className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent transition hover:bg-primary-hover"
              >
                <AppIcon name="edit" size="xs" />
                <span>{t('policies:commissionsPage.editInPolicies')}</span>
              </Link>
            )}
          </div>
        </header>

        {/* Distinction Banner: Marketplace Commission vs Provider Payout Fee */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-line-subtle bg-surface p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary-border bg-primary-soft text-primary-text">
              <AppIcon name="coins" size="sm" />
            </span>
            <p className="max-w-3xl text-[13px] leading-relaxed text-ink-secondary">
              {t('policies:commissionsPage.distinctionNote')}
            </p>
          </div>
          <Link
            to="/finance/providers"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[9px] border border-line bg-surface-subtle px-3 text-[12.5px] font-bold text-primary-text transition hover:border-primary/50"
          >
            <span>{t('policies:commissionsPage.openProviderFees')}</span>
          </Link>
        </div>

        {/* Tabs */}
        <div className="border-b border-line">
          <nav className="flex gap-2" aria-label={t('policies:commissionsPage.title')}>
            {(
              [
                { key: 'rates', label: t('policies:commissionsPage.tabRates'), count: policies.length },
                { key: 'audit', label: t('policies:commissionsPage.tabAudit'), count: auditLogs.length },
              ] as const
            ).map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13.5px] font-bold transition ${
                    selected
                      ? 'border-primary text-primary-text'
                      : 'border-transparent text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                      selected
                        ? 'bg-primary-soft text-primary-text'
                        : 'bg-canvas text-ink-secondary'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {activeTab === 'rates' && (
          <div className="space-y-6">
            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-44 animate-pulse rounded-[16px] border border-line-subtle bg-surface" />
                ))}
              </div>
            ) : error || policies.length === 0 ? (
              <EmptyState
                icon="coins"
                title={t('policies:empty.noBackendTitle')}
                description={t('policies:empty.noBackendDescription')}
                actionLabel={t('common:actions.refresh')}
                onAction={() => void refresh()}
              />
            ) : (
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {policies.map((pol) => (
                  <article
                    key={pol.actorRoleCode}
                    className="admin-surface-card flex flex-col justify-between gap-4 p-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-[15px] font-bold text-ink">
                        {isArabic ? pol.nameAr : pol.nameEn}
                      </h2>
                      <StatusBadge
                        label={pol.isActive ? t('policies:badges.active') : t('policies:badges.inactive')}
                        tone={pol.isActive ? 'success' : 'neutral'}
                        showDot={pol.isActive}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                        <p className="text-[11px] font-semibold text-ink-muted">
                          {t('policies:columns.ownerCommission')}
                        </p>
                        <p dir="ltr" className="mt-1 text-start font-mono text-[18px] font-extrabold text-primary-text tabular-nums">
                          {formatPercent(pol.ownerCommissionRate)}
                        </p>
                      </div>
                      <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                        <p className="text-[11px] font-semibold text-ink-muted">
                          {t('policies:columns.providerCommission')}
                        </p>
                        <p dir="ltr" className="mt-1 text-start font-mono text-[18px] font-extrabold text-ink tabular-nums">
                          {formatPercent(pol.providerCommissionRate)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      <StatusBadge
                        label={t('policies:capabilities.canTopupWallet')}
                        tone={pol.canTopupWallet ? 'success' : 'neutral'}
                      />
                      <StatusBadge
                        label={t('policies:capabilities.canWithdrawPayout')}
                        tone={pol.canWithdrawPayout ? 'success' : 'neutral'}
                      />
                    </div>
                  </article>
                ))}
              </section>
            )}

            {/* Live Commission Calculator */}
            {policies.length > 0 && (
              <section className="admin-surface-card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-bold text-ink">
                      {t('policies:commissionsPage.calculatorTitle')}
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-ink-muted">
                      {t('policies:commissionsPage.calculatorSubtitle')}
                    </p>
                  </div>
                  <div className="flex gap-1 rounded-[10px] border border-line-subtle bg-surface-subtle p-0.5">
                    {CALC_CURRENCIES.map((cur) => (
                      <button
                        key={cur}
                        type="button"
                        onClick={() => setCalcCurrency(cur)}
                        className={`cursor-pointer rounded-[8px] px-3 py-1 text-[12px] font-bold transition ${
                          calcCurrency === cur
                            ? 'bg-primary text-on-accent'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {cur}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-6">
                    <div>
                      <label htmlFor="calc-freight" className="mb-1.5 block text-[12px] font-bold text-ink-secondary">
                        {t('policies:commissionsPage.freightAmount')}
                      </label>
                      <input
                        id="calc-freight"
                        type="number"
                        min="0"
                        dir="ltr"
                        value={calcAmount}
                        onChange={(e) => setCalcAmount(e.target.value)}
                        className="admin-input h-10 font-mono font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="calc-owner" className="mb-1.5 block text-[12px] font-bold text-ink-secondary">
                        {t('policies:commissionsPage.shipperRole')}
                      </label>
                      <select
                        id="calc-owner"
                        value={calcOwnerRole}
                        onChange={(e) => setCalcOwnerRole(e.target.value)}
                        className="admin-input h-10 text-[13px] font-semibold"
                      >
                        {ownerRoles.map((r) => (
                          <option key={r.actorRoleCode} value={r.actorRoleCode}>
                            {isArabic ? r.nameAr : r.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="calc-provider" className="mb-1.5 block text-[12px] font-bold text-ink-secondary">
                        {t('policies:commissionsPage.carrierRole')}
                      </label>
                      <select
                        id="calc-provider"
                        value={calcProviderRole}
                        onChange={(e) => setCalcProviderRole(e.target.value)}
                        className="admin-input h-10 text-[13px] font-semibold"
                      >
                        {providerRoles.map((r) => (
                          <option key={r.actorRoleCode} value={r.actorRoleCode}>
                            {isArabic ? r.nameAr : r.nameEn}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-6">
                    <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                      <p className="text-[11px] font-semibold text-ink-muted">
                        {t('policies:commissionsPage.ownerFee')}
                      </p>
                      <p dir="ltr" className="mt-1 text-start font-mono text-[14px] font-extrabold text-ink tabular-nums">
                        {formatMoney(calcPreview.ownerFee, calcCurrency)}
                      </p>
                    </div>
                    <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                      <p className="text-[11px] font-semibold text-ink-muted">
                        {t('policies:commissionsPage.carrierFee')}
                      </p>
                      <p dir="ltr" className="mt-1 text-start font-mono text-[14px] font-extrabold text-ink tabular-nums">
                        {formatMoney(calcPreview.provFee, calcCurrency)}
                      </p>
                    </div>
                    <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                      <p className="text-[11px] font-semibold text-ink-muted">
                        {t('policies:commissionsPage.netCarrier')}
                      </p>
                      <p dir="ltr" className="mt-1 text-start font-mono text-[14px] font-extrabold text-success-strong tabular-nums">
                        {formatMoney(calcPreview.netCarrierReceives, calcCurrency)}
                      </p>
                    </div>
                    <div className="rounded-[12px] border border-primary-border bg-primary-soft/50 p-3">
                      <p className="text-[11px] font-semibold text-primary-text">
                        {t('policies:commissionsPage.platformRevenue')}
                      </p>
                      <p dir="ltr" className="mt-1 text-start font-mono text-[14px] font-extrabold text-primary-text tabular-nums">
                        {formatMoney(calcPreview.platformRevenue, calcCurrency)}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
            {auditLogs.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon="fileSearch"
                  title={t('policies:commissionsPage.auditEmptyTitle')}
                  description={t('policies:commissionsPage.auditEmptyDesc')}
                />
              </div>
            ) : (
              <div className="admin-table-shell max-h-[65vh]">
                <table className="admin-data-table min-w-[820px]">
                  <thead>
                    <tr>
                      <th scope="col">{t('policies:commissionsPage.auditDate')}</th>
                      <th scope="col" className="col-start">{t('policies:commissionsPage.auditSummary')}</th>
                      <th scope="col">{t('policies:commissionsPage.auditChange')}</th>
                      <th scope="col" className="col-start">{t('policies:fields.auditReason')}</th>
                      <th scope="col">{t('policies:commissionsPage.auditRole')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => {
                      const prevOwner = parseJsonRate(log.previousStateJson, 'ownerCommissionRate');
                      const nextOwner = parseJsonRate(log.newStateJson, 'ownerCommissionRate');
                      const prevProv = parseJsonRate(log.previousStateJson, 'providerCommissionRate');
                      const nextProv = parseJsonRate(log.newStateJson, 'providerCommissionRate');
                      return (
                        <tr key={log.auditId}>
                          <td dir="ltr" className="font-mono text-[12px] text-ink-muted tabular-nums">
                            {new Date(log.occurredAtUtc).toLocaleString('en-GB', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="col-start text-[13px] font-semibold text-ink">
                            {log.summary}
                          </td>
                          <td dir="ltr" className="font-mono text-[12px] tabular-nums">
                            {prevOwner && nextOwner ? `${prevOwner}→${nextOwner}` : '—'}
                            {' / '}
                            {prevProv && nextProv ? `${prevProv}→${nextProv}` : '—'}
                          </td>
                          <td className="col-start text-[12.5px] text-ink-secondary">
                            {log.reason || '—'}
                          </td>
                          <td>
                            <StatusBadge label={log.actorRole} tone="neutral" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
