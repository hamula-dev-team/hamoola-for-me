import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import type { ActorOperationPolicyDto } from '../../governance-policies/types/policies.types.ts';
import {
  commissionsApi,
  type CommissionAuditLogDto,
  type UpdateActorFinanceInput,
} from '../api/commissionsApi.ts';
import { CommissionEditModal } from '../components/CommissionEditModal.tsx';

type CommissionsTab = 'rates' | 'audit';

function formatPercent(rate: number): string {
  return `${Number((rate * 100).toFixed(2))}%`;
}

function parseJsonRate(
  json: string | null | undefined,
  key: 'ownerCommissionRate' | 'providerCommissionRate',
): string | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as Record<string, unknown>;
    const val = parsed[key];
    return typeof val === 'number' && Number.isFinite(val) ? formatPercent(val) : null;
  } catch {
    return null;
  }
}

/** Clean Finance hub owning role commissions and wallet top-up/payout permissions (zero simulator clutter). */
export function FinanceCommissionsPage() {
  const { t, i18n } = useTranslation(['policies', 'common']);
  const isArabic = i18n.language === 'ar';
  const { currentStaff } = useAdminStore();
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');

  const [activeTab, setActiveTab] = useState<CommissionsTab>('rates');
  const [policies, setPolicies] = useState<ActorOperationPolicyDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<CommissionAuditLogDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [editingPolicy, setEditingPolicy] = useState<ActorOperationPolicyDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const loadData = useCallback(async (signal?: AbortSignal) => {
    const [ratesRes, auditRes] = await Promise.allSettled([
      commissionsApi.listCommissions(signal),
      commissionsApi.listAuditLog(signal),
    ]);
    if (signal?.aborted) return;
    if (ratesRes.status === 'fulfilled') setPolicies(ratesRes.value);
    if (auditRes.status === 'fulfilled') setAuditLogs(auditRes.value);
    setLoadError(ratesRes.status === 'rejected');
    setLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.allSettled([
      commissionsApi.listCommissions(controller.signal),
      commissionsApi.listAuditLog(controller.signal),
    ]).then(([ratesRes, auditRes]) => {
      if (controller.signal.aborted) return;
      if (ratesRes.status === 'fulfilled') setPolicies(ratesRes.value);
      if (auditRes.status === 'fulfilled') setAuditLogs(auditRes.value);
      setLoadError(ratesRes.status === 'rejected');
      setLoading(false);
    });
    return () => controller.abort();
  }, []);

  const handleRefresh = () => {
    setLoading(true);
    setLoadError(false);
    void loadData();
  };

  const handleSave = async (roleCode: string, input: UpdateActorFinanceInput) => {
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await commissionsApi.updateCommission(roleCode, input);
      setEditingPolicy(null);
      pushToast(
        'success',
        t('policies:commissionsPage.updatedToast', {
          name: isArabic ? updated.nameAr : updated.nameEn,
        }),
      );
      await loadData();
    } catch (err) {
      setSaveError(
        err instanceof CatalogApiError
          ? err.message
          : t('common:errors.unknown'),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('policies:commissionsPage.title'),
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
    >
      <div className="w-full space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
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
            <p className="text-[13px] text-ink-muted">
              {t('policies:commissionsPage.shortNote')}{' '}
              <Link
                to="/finance/providers"
                className="font-bold text-primary-text hover:underline"
              >
                {t('policies:commissionsPage.openProviderFees')}
              </Link>
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-body transition hover:bg-surface-subtle"
          >
            <AppIcon name="refresh" size="xs" />
            <span>{t('common:actions.refresh')}</span>
          </button>
        </header>

        {/* Two crisp tabs */}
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

        {activeTab === 'rates' &&
          (loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-[16px] border border-line-subtle bg-surface" />
              ))}
            </div>
          ) : loadError || policies.length === 0 ? (
            <EmptyState
              icon="coins"
              title={t('policies:empty.noBackendTitle')}
              description={t('policies:empty.noBackendDescription')}
              actionLabel={t('common:actions.refresh')}
              onAction={handleRefresh}
            />
          ) : (
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {policies.map((pol) => {
                const isShipper =
                  pol.actorRoleCode === 'IndividualShipper' ||
                  pol.actorRoleCode === 'CommercialShipper';
                const isDriver = pol.actorRoleCode === 'IndependentDriver';
                const isBoth = !isShipper && !isDriver;
                const roleName = isArabic ? pol.nameAr : pol.nameEn;

                return (
                  <article
                    key={pol.actorRoleCode}
                    className="admin-surface-card flex flex-col justify-between gap-4 p-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-[15.5px] font-bold text-ink">{roleName}</h2>
                      <StatusBadge
                        label={pol.isActive ? t('policies:badges.active') : t('policies:badges.inactive')}
                        tone={pol.isActive ? 'success' : 'neutral'}
                        showDot={pol.isActive}
                      />
                    </div>

                    {/* Only logical commission field(s) for this role */}
                    {isBoth ? (
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                          <p className="text-[11px] font-semibold text-ink-muted">
                            {t('policies:columns.ownerCommission')}
                          </p>
                          <p dir="ltr" className="mt-1 text-start font-mono text-[20px] font-extrabold text-primary-text tabular-nums">
                            {formatPercent(pol.ownerCommissionRate)}
                          </p>
                        </div>
                        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                          <p className="text-[11px] font-semibold text-ink-muted">
                            {t('policies:columns.providerCommission')}
                          </p>
                          <p dir="ltr" className="mt-1 text-start font-mono text-[20px] font-extrabold text-ink tabular-nums">
                            {formatPercent(pol.providerCommissionRate)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
                        <p className="text-[11.5px] font-semibold text-ink-muted">
                          {isShipper
                            ? t('policies:commissionsPage.shipmentCommission')
                            : t('policies:columns.providerCommission')}
                        </p>
                        <p dir="ltr" className="mt-1 text-start font-mono text-[24px] font-extrabold text-primary-text tabular-nums">
                          {formatPercent(
                            isShipper ? pol.ownerCommissionRate : pol.providerCommissionRate,
                          )}
                        </p>
                      </div>
                    )}

                    {/* Wallet permissions + direct edit action */}
                    <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-3">
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge
                          label={t('policies:commissionsPage.topupShort')}
                          tone={pol.canTopupWallet ? 'success' : 'neutral'}
                        />
                        <StatusBadge
                          label={t('policies:commissionsPage.withdrawShort')}
                          tone={pol.canWithdrawPayout ? 'success' : 'neutral'}
                        />
                      </div>

                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setSaveError(null);
                            setEditingPolicy(pol);
                          }}
                          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-[9px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink transition hover:border-primary/50 hover:text-primary-text"
                        >
                          <AppIcon name="edit" size="xs" />
                          <span>{t('common:actions.edit')}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          ))}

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

      <CommissionEditModal
        policy={editingPolicy}
        saving={saving}
        serverError={saveError}
        onSubmit={(roleCode, input) => void handleSave(roleCode, input)}
        onClose={() => setEditingPolicy(null)}
      />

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
