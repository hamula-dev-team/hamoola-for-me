import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { AccountProofReviewModal } from '../components/AccountProofReviewModal.tsx';
import { UserFinancialProfileModal } from '../components/UserFinancialProfileModal.tsx';
import type {
  AdminUserFinancialAccountDto,
  UserFinancialProfileSummaryDto,
  VerifyAccountChecklistPayload,
} from '../types/userAccounts.types.ts';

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

export function FinanceUserAccountsPage() {
  const { t, i18n } = useTranslation(['userAccounts', 'common']);
  const isArabic = i18n.language !== 'en';

  const [accounts, setAccounts] = useState<AdminUserFinancialAccountDto[]>([]);
  const [profiles, setProfiles] = useState<UserFinancialProfileSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [readinessFilter, setReadinessFilter] = useState('ALL');
  const [providerFilter, setProviderFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [openProfileId, setOpenProfileId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<AdminUserFinancialAccountDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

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
    const map = new Map<string, AdminUserFinancialAccountDto>();
    for (const a of accounts) {
      if (!map.has(a.providerCode)) map.set(a.providerCode, a);
    }
    const items: SearchableSelectItem[] = [
      { value: 'ALL', label: t('userAccounts:filters.allProviders') },
    ];
    for (const acc of map.values()) {
      const label = isArabic ? acc.providerNameAr : acc.providerNameEn;
      items.push({
        value: acc.providerCode,
        label,
        keywords: `${acc.providerCode} ${acc.providerNameAr} ${acc.providerNameEn}`,
        leading: (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-line-subtle bg-logo-plate p-0.5">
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
      const existing = map.get(a.ownerAccountId) ?? [];
      existing.push(a);
      map.set(a.ownerAccountId, existing);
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
      return (
        p.ownerDisplayName.toLowerCase().includes(q) ||
        (p.ownerRoleLabel ?? '').toLowerCase().includes(q) ||
        owned.some(
          (a) =>
            a.accountHolderName.toLowerCase().includes(q) ||
            a.accountNumberOrIdentifier.toLowerCase().includes(q) ||
            a.providerNameAr.toLowerCase().includes(q) ||
            a.providerNameEn.toLowerCase().includes(q),
        )
      );
    });
  }, [accountsByOwner, profiles, providerFilter, readinessFilter, searchQuery]);

  const runAction = async (
    action: () => Promise<AdminUserFinancialAccountDto>,
    successMsg: string,
  ) => {
    setBusy(true);
    setModalError(null);
    try {
      await action();
      pushToast('success', successMsg);
      setReviewTarget(null);
      await loadAll();
    } catch (err) {
      setModalError(
        err instanceof CatalogApiError ? err.message : t('userAccounts:errors.actionFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  const openProfile = openProfileId
    ? profiles.find((p) => p.ownerAccountId === openProfileId) ?? null
    : null;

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
            <h1 className="text-[22px] font-bold text-ink">{t('userAccounts:title')}</h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">{t('userAccounts:subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-secondary hover:bg-surface-subtle"
          >
            <AppIcon name="refresh" size="xs" />
            <span>{t('userAccounts:actions.refresh')}</span>
          </button>
        </header>

        {/* 4 Interactive KPIs */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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

        {/* Filter Bar with Rich Icon Provider Dropdown */}
        <section className="flex flex-col gap-3 rounded-[16px] border border-line-subtle bg-surface p-3.5 lg:flex-row lg:items-center">
          <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-[10px] border border-line bg-surface-subtle px-3 py-2">
            <AppIcon name="search" size="xs" className="text-ink-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('userAccounts:filters.searchPlaceholder')}
              className="w-full bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none"
            />
          </div>

          <div className="w-full lg:w-64">
            <SearchableSelect
              value={providerFilter}
              onValueChange={setProviderFilter}
              items={providerItems}
              aria-label={t('userAccounts:filters.allProviders')}
              className="h-10 rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] font-semibold text-ink"
            />
          </div>

          <div className="w-full lg:w-52">
            <SearchableSelect
              value={readinessFilter}
              onValueChange={setReadinessFilter}
              aria-label={t('userAccounts:filters.allStatuses')}
              className="h-10 rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] font-semibold text-ink"
            >
              <option value="ALL">{t('userAccounts:filters.allStatuses')}</option>
              <option value="VerifiedReady">{t('userAccounts:readiness.VerifiedReady')}</option>
              <option value="PendingOnly">{t('userAccounts:readiness.PendingOnly')}</option>
              <option value="AllDisabledOrRejected">
                {t('userAccounts:readiness.AllDisabledOrRejected')}
              </option>
            </SearchableSelect>
          </div>
        </section>

        {/* Clean User Profile Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-[16px] border border-line-subtle bg-surface"
              />
            ))}
          </div>
        ) : filteredProfiles.length === 0 ? (
          <div className="rounded-[16px] border border-line-subtle bg-surface p-8">
            <EmptyState
              icon="wallet"
              title={t('userAccounts:empty.title')}
              description={t('userAccounts:empty.desc')}
            />
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredProfiles.map((prof) => {
              const owned = accountsByOwner.get(prof.ownerAccountId) ?? [];
              const firstPending = owned.find((a) => a.verificationStatus === 'PendingVerification');
              return (
                <article
                  key={prof.ownerAccountId}
                  className="admin-surface-card flex flex-col justify-between gap-4 p-4 transition hover:border-primary/40"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-[14.5px] font-bold text-ink">
                          {prof.ownerDisplayName}
                        </h2>
                        <p className="mt-0.5 text-[12px] text-ink-muted">
                          {prof.ownerRoleLabel || t('userAccounts:labels.customer')}
                        </p>
                      </div>
                      <StatusBadge
                        label={t(`userAccounts:readiness.${prof.readinessStatus}`)}
                        tone={readinessTone(prof.readinessStatus)}
                      />
                    </div>

                    {/* Linked Account Mini Brand Icons Strip (DESIGN_GUIDELINES.md §10) */}
                    <div className="flex flex-wrap items-center gap-2">
                      {owned.slice(0, 4).map((acc) => {
                        const provName = isArabic ? acc.providerNameAr : acc.providerNameEn;
                        return (
                          <span
                            key={acc.userFinancialAccountId}
                            title={`${provName} • ${acc.currencyCode}`}
                            className="inline-flex items-center gap-1.5 rounded-[9px] border border-line-subtle bg-surface-subtle px-2 py-1 text-[11px] font-semibold text-ink-secondary"
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-[5px] border border-line-subtle bg-logo-plate p-0.5">
                              <PaymentBrandIcon
                                providerCode={acc.providerCode}
                                logoUrl={acc.providerLogoUrl}
                                alt={provName}
                                size={14}
                                fallback={<AppIcon name="wallet" size="xs" />}
                              />
                            </span>
                            <span className="max-w-[140px] truncate">{provName}</span>
                          </span>
                        );
                      })}
                      {owned.length > 4 && (
                        <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-bold text-ink-muted tabular-nums">
                          +{owned.length - 4}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {prof.verifiedCount > 0 && (
                        <StatusBadge
                          label={`${prof.verifiedCount} ${t('userAccounts:statuses.Verified')}`}
                          tone="success"
                        />
                      )}
                      {prof.pendingCount > 0 && (
                        <StatusBadge
                          label={`${prof.pendingCount} ${t('userAccounts:statuses.PendingVerification')}`}
                          tone="warning"
                        />
                      )}
                      {prof.hasDuplicateAlert && (
                        <StatusBadge label={t('userAccounts:badges.duplicateAlert')} tone="danger" />
                      )}
                      {prof.hasNameMismatchAlert && (
                        <StatusBadge label={t('userAccounts:nameMatch.Mismatch')} tone="danger" />
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 border-t border-line-subtle pt-3">
                    <button
                      type="button"
                      onClick={() => setOpenProfileId(prof.ownerAccountId)}
                      className="admin-btn-press h-9 flex-1 cursor-pointer rounded-[10px] bg-primary px-3 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                    >
                      {t('userAccounts:actions.openProfile')}
                    </button>
                    {firstPending && (
                      <button
                        type="button"
                        onClick={() => {
                          setModalError(null);
                          setReviewTarget(firstPending);
                        }}
                        className="admin-btn-press h-9 cursor-pointer rounded-[10px] border border-warning-border bg-warning-soft px-3 text-[12px] font-bold text-warning-strong"
                      >
                        {t('userAccounts:actions.reviewProof')}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>

      {openProfile && (
        <UserFinancialProfileModal
          summary={openProfile}
          accounts={accountsByOwner.get(openProfile.ownerAccountId) ?? []}
          isArabic={isArabic}
          onInspectAccount={(acc) => {
            setModalError(null);
            setReviewTarget(acc);
          }}
          onClose={() => setOpenProfileId(null)}
        />
      )}

      {reviewTarget && (
        <AccountProofReviewModal
          key={reviewTarget.userFinancialAccountId}
          account={reviewTarget}
          isArabic={isArabic}
          busy={busy}
          serverError={modalError}
          onVerify={(acc, payload: VerifyAccountChecklistPayload) =>
            void runAction(
              () => adminUserAccountsApi.verify(acc.userFinancialAccountId, payload),
              t('userAccounts:toasts.verified'),
            )
          }
          onReject={(acc, reason) =>
            void runAction(
              () => adminUserAccountsApi.reject(acc.userFinancialAccountId, reason),
              t('userAccounts:toasts.rejected'),
            )
          }
          onDisable={(acc, reason) =>
            void runAction(
              () => adminUserAccountsApi.disable(acc.userFinancialAccountId, reason),
              t('userAccounts:toasts.disabled'),
            )
          }
          onReopen={(acc) =>
            void runAction(
              () => adminUserAccountsApi.reopen(acc.userFinancialAccountId),
              t('userAccounts:toasts.reopened'),
            )
          }
          onClose={() => {
            setModalError(null);
            setReviewTarget(null);
          }}
        />
      )}
    </AdminShell>
  );
}
