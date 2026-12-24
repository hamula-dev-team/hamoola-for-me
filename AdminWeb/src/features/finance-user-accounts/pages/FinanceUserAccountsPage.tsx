import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import {
  SearchableSelect,
  type SearchableSelectItem,
} from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { adminUserAccountsApi } from '../api/userAccountsApi.ts';
import type {
  AdminUserFinancialAccountDto,
  UserFinancialProfileSummaryDto,
} from '../types/userAccounts.types.ts';
import { extractNameInitials, formatOwnerRoleLabel } from '../utils/formatOwnerRole.ts';

function readinessTone(status: string): StatusBadgeTone {
  switch (status) {
    case 'VerifiedReady':
      return 'success';
    case 'PendingOnly':
      return 'warning';
    case 'AllDisabledOrRejected':
      return 'danger';
    default:
      return 'neutral';
  }
}

function railColor(prof: UserFinancialProfileSummaryDto): string {
  if (prof.hasDuplicateAlert || prof.hasNameMismatchAlert) return 'bg-danger';
  switch (prof.readinessStatus) {
    case 'VerifiedReady':
      return 'bg-success';
    case 'PendingOnly':
      return 'bg-warning';
    case 'AllDisabledOrRejected':
      return 'bg-danger';
    default:
      return 'bg-ink-faint';
  }
}

function miniStatusTone(status: string): StatusBadgeTone {
  switch (status) {
    case 'Verified':
      return 'success';
    case 'PendingVerification':
      return 'warning';
    case 'Rejected':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function FinanceUserAccountsPage() {
  const { t, i18n } = useTranslation(['userAccounts', 'common']);
  const isArabic = i18n.language !== 'en';

  const [accounts, setAccounts] = useState<AdminUserFinancialAccountDto[]>([]);
  const [profiles, setProfiles] = useState<UserFinancialProfileSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [readinessFilter, setReadinessFilter] = useState('ALL');
  const [providerFilter, setProviderFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const abortRef = useRef<AbortController | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const loadAll = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const [accList, profList] = await Promise.all([
        adminUserAccountsApi.list(undefined, controller.signal),
        adminUserAccountsApi.listProfiles(undefined, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setAccounts(accList);
      setProfiles(profList);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      pushToast(
        'error',
        err instanceof CatalogApiError ? err.message : t('userAccounts:errors.loadFailed'),
      );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [pushToast, t]);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    void (async () => {
      try {
        const [accList, profList] = await Promise.all([
          adminUserAccountsApi.list(undefined, controller.signal),
          adminUserAccountsApi.listProfiles(undefined, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setAccounts(accList);
        setProfiles(profList);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        pushToast(
          'error',
          err instanceof CatalogApiError ? err.message : t('userAccounts:errors.loadFailed'),
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [pushToast, t]);

  const stats = useMemo(
    () => ({
      totalUsers: profiles.length,
      pendingAccounts: accounts.filter((a) => a.verificationStatus === 'PendingVerification').length,
      verifiedReady: profiles.filter((p) => p.readinessStatus === 'VerifiedReady').length,
      riskAlerts: profiles.filter((p) => p.hasDuplicateAlert || p.hasNameMismatchAlert).length,
    }),
    [accounts, profiles],
  );

  // Rich icon dropdown items for provider filtering (DESIGN_GUIDELINES.md §10)
  const providerItems = useMemo<SearchableSelectItem[]>(() => {
    const unique = new Map<string, AdminUserFinancialAccountDto>();
    for (const a of accounts) {
      if (!unique.has(a.providerCode)) unique.set(a.providerCode, a);
    }
    const items: SearchableSelectItem[] = [
      { value: 'ALL', label: t('userAccounts:filters.allProviders') },
    ];
    for (const acc of unique.values()) {
      const label = isArabic ? acc.providerNameAr : acc.providerNameEn;
      items.push({
        value: acc.providerCode,
        label,
        keywords: `${acc.providerCode} ${acc.providerNameAr} ${acc.providerNameEn}`,
        leading: (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-line bg-logo-plate p-0.5">
            <PaymentBrandIcon
              providerCode={acc.providerCode}
              logoUrl={acc.providerLogoUrl}
              alt={label}
              size={18}
              fallback={<AppIcon name="wallet" size="xs" />}
            />
          </span>
        ),
      });
    }
    return items;
  }, [accounts, isArabic, t]);

  const accountsByOwner = useMemo(() => {
    const map = new Map<string, AdminUserFinancialAccountDto[]>();
    for (const a of accounts) {
      const list = map.get(a.ownerAccountId) ?? [];
      list.push(a);
      map.set(a.ownerAccountId, list);
    }
    return map;
  }, [accounts]);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profiles.filter((p) => {
      if (readinessFilter !== 'ALL' && p.readinessStatus !== readinessFilter) return false;
      const owned = accountsByOwner.get(p.ownerAccountId) ?? [];
      if (providerFilter !== 'ALL' && !owned.some((a) => a.providerCode === providerFilter)) {
        return false;
      }
      if (!q) return true;
      const roleText = formatOwnerRoleLabel(p.ownerRoleLabel, t).toLowerCase();
      return (
        p.ownerDisplayName.toLowerCase().includes(q) ||
        roleText.includes(q) ||
        owned.some(
          (a) =>
            (a.accountAliasName ?? '').toLowerCase().includes(q) ||
            a.accountHolderName.toLowerCase().includes(q) ||
            a.accountNumberOrIdentifier.toLowerCase().includes(q) ||
            a.providerNameAr.toLowerCase().includes(q) ||
            a.providerNameEn.toLowerCase().includes(q),
        )
      );
    });
  }, [accountsByOwner, profiles, providerFilter, readinessFilter, searchQuery, t]);

  return (
    <AdminShell
      breadcrumb={[t('common:nav.groups.finance'), t('userAccounts:title')]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
    >
      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('userAccounts:actions.cancel')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />

      <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-extrabold text-ink">{t('userAccounts:title')}</h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">{t('userAccounts:subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary shadow-2xs transition hover:border-primary/40 hover:text-ink"
          >
            <AppIcon name="refresh" size="xs" />
            <span>{t('userAccounts:actions.refresh')}</span>
          </button>
        </header>

        {/* 4 Interactive KPIs */}
        <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <KpiCard
            label={t('userAccounts:stats.totalUsers')}
            value={stats.totalUsers}
            icon="users"
            tone="default"
            loading={loading}
            active={readinessFilter === 'ALL'}
            onClick={() => setReadinessFilter('ALL')}
          />
          <KpiCard
            label={t('userAccounts:stats.pending')}
            value={stats.pendingAccounts}
            icon="clock"
            tone="indigo"
            loading={loading}
            active={readinessFilter === 'PendingOnly'}
            onClick={() =>
              setReadinessFilter((prev) => (prev === 'PendingOnly' ? 'ALL' : 'PendingOnly'))
            }
          />
          <KpiCard
            label={t('userAccounts:stats.verifiedReady')}
            value={stats.verifiedReady}
            icon="shieldCheck"
            tone="emerald"
            loading={loading}
            active={readinessFilter === 'VerifiedReady'}
            onClick={() =>
              setReadinessFilter((prev) => (prev === 'VerifiedReady' ? 'ALL' : 'VerifiedReady'))
            }
          />
          <KpiCard
            label={t('userAccounts:stats.riskAlerts')}
            value={stats.riskAlerts}
            icon="shieldWarning"
            tone={stats.riskAlerts > 0 ? 'amber' : 'default'}
            loading={loading}
          />
        </section>

        {/* Crisp Elevated Single-Border Filter Bar */}
        <section className="admin-surface-card flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center">
          <div className="relative min-w-[240px] flex-1">
            <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-ink-muted">
              <AppIcon name="search" size="xs" />
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('userAccounts:filters.searchPlaceholder')}
              className="admin-input h-10 w-full ps-10 pe-3 text-[13px]"
            />
          </div>

          <div className="w-full lg:w-64">
            <SearchableSelect
              value={providerFilter}
              onValueChange={setProviderFilter}
              items={providerItems}
              aria-label={t('userAccounts:filters.allProviders')}
              className="admin-input h-10 px-3 text-[12.5px] font-semibold"
            />
          </div>

          <div className="w-full lg:w-48">
            <SearchableSelect
              value={readinessFilter}
              onValueChange={setReadinessFilter}
              aria-label={t('userAccounts:filters.allStatuses')}
              className="admin-input h-10 px-3 text-[12.5px] font-semibold"
            >
              <option value="ALL">{t('userAccounts:filters.allStatuses')}</option>
              <option value="VerifiedReady">{t('userAccounts:readiness.VerifiedReady')}</option>
              <option value="PendingOnly">{t('userAccounts:readiness.PendingOnly')}</option>
              <option value="AllDisabledOrRejected">
                {t('userAccounts:readiness.AllDisabledOrRejected')}
              </option>
            </SearchableSelect>
          </div>

          {/* View Mode Toggle: Cards | Table */}
          <div
            role="group"
            aria-label={t('userAccounts:viewMode.label')}
            className="inline-flex shrink-0 items-center rounded-[10px] border border-line bg-surface-subtle p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`cursor-pointer rounded-[7px] px-3 py-1.5 text-[12px] font-bold transition ${
                viewMode === 'cards'
                  ? 'bg-primary text-on-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t('userAccounts:viewMode.cards')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`cursor-pointer rounded-[7px] px-3 py-1.5 text-[12px] font-bold transition ${
                viewMode === 'table'
                  ? 'bg-primary text-on-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t('userAccounts:viewMode.table')}
            </button>
          </div>
        </section>

        {/* Loading / Empty / Cards / Table */}
        {loading ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-[16px] border border-line bg-surface"
              />
            ))}
          </div>
        ) : filteredProfiles.length === 0 ? (
          <div className="admin-surface-card p-10">
            <EmptyState
              icon="wallet"
              title={t('userAccounts:empty.title')}
              description={t('userAccounts:empty.desc')}
            />
          </div>
        ) : viewMode === 'cards' ? (
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {filteredProfiles.map((prof) => {
              const owned = accountsByOwner.get(prof.ownerAccountId) ?? [];
              const roleLabel = formatOwnerRoleLabel(prof.ownerRoleLabel, t);
              const visibleAccounts = owned.slice(0, 3);
              const extraCount = owned.length - visibleAccounts.length;

              return (
                <article
                  key={prof.ownerAccountId}
                  className="admin-surface-card admin-surface-card-interactive flex h-full flex-col overflow-hidden"
                >
                  <div className={`h-1.5 w-full ${railColor(prof)}`} aria-hidden="true" />

                  <div className="flex flex-1 flex-col gap-4 p-5">
                    {/* User Identity Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-primary-border bg-primary-soft text-[15px] font-extrabold text-primary-text">
                          {extractNameInitials(prof.ownerDisplayName)}
                        </span>
                        <div className="min-w-0">
                          <h2 className="truncate text-[16px] font-extrabold text-ink">
                            {prof.ownerDisplayName}
                          </h2>
                          <p className="mt-0.5 text-[12.5px] font-semibold text-ink-muted">
                            {roleLabel}
                          </p>
                        </div>
                      </div>

                      <StatusBadge
                        label={t(`userAccounts:readiness.${prof.readinessStatus}`)}
                        tone={readinessTone(prof.readinessStatus)}
                      />
                    </div>

                    {/* Linked Account Names List (Icons + Full Readable Names) */}
                    <div className="space-y-2 rounded-[14px] border border-line-subtle bg-surface-subtle p-3">
                      {visibleAccounts.map((acc) => {
                        const provName = isArabic ? acc.providerNameAr : acc.providerNameEn;
                        const accTitle = acc.accountAliasName?.trim() || provName;
                        return (
                          <div
                            key={acc.userFinancialAccountId}
                            className="flex items-center justify-between gap-2.5 rounded-[10px] border border-line-subtle bg-surface px-3 py-2"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[9px] border border-line bg-logo-plate p-1">
                                <PaymentBrandIcon
                                  providerCode={acc.providerCode}
                                  logoUrl={acc.providerLogoUrl}
                                  alt={provName}
                                  size={22}
                                  fallback={<AppIcon name="wallet" size="xs" />}
                                />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-bold text-ink">{accTitle}</p>
                                <p className="truncate text-[11.5px] text-ink-muted">{provName}</p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <span
                                dir="ltr"
                                className="rounded bg-primary-soft px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-primary-text"
                              >
                                {acc.currencyCode}
                              </span>
                              <StatusBadge
                                label={t(`userAccounts:statuses.${acc.verificationStatus}`)}
                                tone={miniStatusTone(acc.verificationStatus)}
                              />
                            </div>
                          </div>
                        );
                      })}
                      {extraCount > 0 && (
                        <p className="px-1 pt-0.5 text-[12px] font-bold text-primary-text tabular-nums">
                          {t('userAccounts:labels.moreAccounts', { count: extraCount })}
                        </p>
                      )}
                    </div>

                    {/* Footer Counters & Dedicated Page Link */}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[12.5px] font-bold text-ink-secondary tabular-nums">
                          {t('userAccounts:labels.accountCount', { count: prof.totalActiveAccounts })}
                        </span>
                        {prof.pendingCount > 0 && (
                          <StatusBadge
                            label={`${prof.pendingCount} ${t('userAccounts:statuses.PendingVerification')}`}
                            tone="warning"
                          />
                        )}
                        {prof.hasDuplicateAlert && (
                          <StatusBadge label={t('userAccounts:badges.duplicateAlert')} tone="danger" />
                        )}
                      </div>

                      <Link
                        to={`/finance/user-accounts/${prof.ownerAccountId}`}
                        className="admin-btn-press inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
                      >
                        <span>
                          {prof.pendingCount > 0
                            ? t('userAccounts:actions.reviewProfile')
                            : t('userAccounts:actions.openProfile')}
                        </span>
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          /* Clean Full-Width Table View */
          <section className="admin-surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-start">
                <thead>
                  <tr className="border-b border-line bg-surface-subtle text-[12px] font-bold text-ink-secondary">
                    <th className="px-4 py-3.5 text-start">{t('userAccounts:table.user')}</th>
                    <th className="px-4 py-3.5 text-start">{t('userAccounts:table.accounts')}</th>
                    <th className="px-4 py-3.5 text-start">{t('userAccounts:table.readiness')}</th>
                    <th className="px-4 py-3.5 text-end">{t('userAccounts:table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {filteredProfiles.map((prof) => {
                    const owned = accountsByOwner.get(prof.ownerAccountId) ?? [];
                    return (
                      <tr key={prof.ownerAccountId} className="transition-colors hover:bg-surface-subtle/60">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary-border bg-primary-soft text-[12.5px] font-extrabold text-primary-text">
                              {extractNameInitials(prof.ownerDisplayName)}
                            </span>
                            <div>
                              <p className="text-[13.5px] font-bold text-ink">{prof.ownerDisplayName}</p>
                              <p className="text-[12px] text-ink-muted">
                                {formatOwnerRoleLabel(prof.ownerRoleLabel, t)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            {owned.slice(0, 3).map((acc) => {
                              const provName = isArabic ? acc.providerNameAr : acc.providerNameEn;
                              return (
                                <span
                                  key={acc.userFinancialAccountId}
                                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface-subtle px-2 py-1 text-[11.5px] font-semibold text-ink-secondary"
                                >
                                  <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-[5px] border border-line bg-logo-plate p-0.5">
                                    <PaymentBrandIcon
                                      providerCode={acc.providerCode}
                                      logoUrl={acc.providerLogoUrl}
                                      alt={provName}
                                      size={14}
                                      fallback={<AppIcon name="wallet" size="xs" />}
                                    />
                                  </span>
                                  <span>{acc.accountAliasName?.trim() || provName}</span>
                                </span>
                              );
                            })}
                            {owned.length > 3 && (
                              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-text tabular-nums">
                                +{owned.length - 3}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge
                            label={t(`userAccounts:readiness.${prof.readinessStatus}`)}
                            tone={readinessTone(prof.readinessStatus)}
                          />
                        </td>
                        <td className="px-4 py-3.5 text-end">
                          <Link
                            to={`/finance/user-accounts/${prof.ownerAccountId}`}
                            className="admin-btn-press inline-flex h-9 items-center rounded-[9px] bg-primary px-4 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                          >
                            {t('userAccounts:actions.openProfile')}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </AdminShell>
  );
}
