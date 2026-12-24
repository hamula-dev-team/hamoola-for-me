import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { adminUserAccountsApi } from '../api/userAccountsApi.ts';
import type { AdminUserFinancialAccountDto } from '../types/userAccounts.types.ts';

function resolveStatusTone(status: string): StatusBadgeTone {
  switch (status) {
    case 'Verified':
      return 'success';
    case 'PendingVerification':
      return 'info';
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
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [currencyFilter, setCurrencyFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<AdminUserFinancialAccountDto | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const loadAccounts = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const list = await adminUserAccountsApi.list(undefined, controller.signal);
      if (!controller.signal.aborted) setAccounts(list);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      pushToast(
        'error',
        err instanceof CatalogApiError
          ? err.message
          : t('userAccounts:errors.loadFailed'),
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
        const list = await adminUserAccountsApi.list(undefined, controller.signal);
        if (!controller.signal.aborted) setAccounts(list);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        pushToast(
          'error',
          err instanceof CatalogApiError
            ? err.message
            : t('userAccounts:errors.loadFailed'),
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [pushToast, t]);

  const stats = useMemo(
    () => ({
      total: accounts.length,
      pending: accounts.filter((a) => a.verificationStatus === 'PendingVerification').length,
      verified: accounts.filter((a) => a.verificationStatus === 'Verified').length,
      rejected: accounts.filter((a) => a.verificationStatus === 'Rejected').length,
    }),
    [accounts],
  );

  const currencies = useMemo(
    () => Array.from(new Set(accounts.map((a) => a.currencyCode))),
    [accounts],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((a) => {
      if (statusFilter !== 'ALL' && a.verificationStatus !== statusFilter) return false;
      if (currencyFilter !== 'ALL' && a.currencyCode !== currencyFilter) return false;
      if (!q) return true;
      return (
        a.ownerDisplayName.toLowerCase().includes(q) ||
        a.accountHolderName.toLowerCase().includes(q) ||
        a.accountNumberOrIdentifier.toLowerCase().includes(q) ||
        a.providerNameAr.toLowerCase().includes(q) ||
        a.providerNameEn.toLowerCase().includes(q)
      );
    });
  }, [accounts, currencyFilter, searchQuery, statusFilter]);

  const handleVerify = async (acc: AdminUserFinancialAccountDto) => {
    setBusyId(acc.userFinancialAccountId);
    try {
      await adminUserAccountsApi.verify(acc.userFinancialAccountId);
      pushToast('success', t('userAccounts:toasts.verified'));
      await loadAccounts();
    } catch (err) {
      pushToast(
        'error',
        err instanceof CatalogApiError
          ? err.message
          : t('userAccounts:errors.actionFailed'),
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError(t('userAccounts:rejectModal.reasonRequired'));
      return;
    }
    setBusyId(rejectTarget.userFinancialAccountId);
    setRejectError(null);
    try {
      await adminUserAccountsApi.reject(
        rejectTarget.userFinancialAccountId,
        rejectReason,
      );
      pushToast('success', t('userAccounts:toasts.rejected'));
      setRejectTarget(null);
      setRejectReason('');
      await loadAccounts();
    } catch (err) {
      setRejectError(
        err instanceof CatalogApiError
          ? err.message
          : t('userAccounts:errors.actionFailed'),
      );
    } finally {
      setBusyId(null);
    }
  };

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
            <h1 className="text-[22px] font-bold text-ink">
              {t('userAccounts:title')}
            </h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              {t('userAccounts:subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAccounts()}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-secondary hover:bg-surface-subtle"
          >
            <AppIcon name="refresh" size="xs" />
            <span>{t('userAccounts:actions.refresh')}</span>
          </button>
        </header>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: t('userAccounts:stats.total'), value: stats.total, tone: 'text-ink' },
            { label: t('userAccounts:stats.pending'), value: stats.pending, tone: 'text-primary-text' },
            { label: t('userAccounts:stats.verified'), value: stats.verified, tone: 'text-success-strong' },
            { label: t('userAccounts:stats.rejected'), value: stats.rejected, tone: 'text-danger-strong' },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-[14px] border border-line-subtle bg-surface px-4 py-3.5"
            >
              <p className="text-[12px] font-semibold text-ink-muted">{k.label}</p>
              <p className={`mt-1 text-[22px] font-extrabold tabular-nums ${k.tone}`}>
                {k.value}
              </p>
            </div>
          ))}
        </section>

        {/* Filters */}
        <section className="flex flex-wrap items-center gap-3 rounded-[14px] border border-line-subtle bg-surface p-3.5">
          <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-[10px] border border-line bg-surface-subtle px-3 py-2">
            <AppIcon name="search" size="xs" className="text-ink-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('userAccounts:filters.searchPlaceholder')}
              className="w-full bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none"
            />
          </div>

          <SearchableSelect
            value={statusFilter}
            onValueChange={setStatusFilter}
            aria-label={t('userAccounts:filters.allStatuses')}
            className="h-9 rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] font-semibold text-ink"
          >
            <option value="ALL">{t('userAccounts:filters.allStatuses')}</option>
            <option value="PendingVerification">
              {t('userAccounts:statuses.PendingVerification')}
            </option>
            <option value="Verified">{t('userAccounts:statuses.Verified')}</option>
            <option value="Rejected">{t('userAccounts:statuses.Rejected')}</option>
          </SearchableSelect>

          <SearchableSelect
            value={currencyFilter}
            onValueChange={setCurrencyFilter}
            aria-label={t('userAccounts:filters.allCurrencies')}
            className="h-9 rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] font-semibold text-ink"
          >
            <option value="ALL">{t('userAccounts:filters.allCurrencies')}</option>
            {currencies.map((cur) => (
              <option key={cur} value={cur}>
                {cur}
              </option>
            ))}
          </SearchableSelect>
        </section>

        {/* Verification Table */}
        {loading ? (
          <div className="h-64 animate-pulse rounded-[16px] border border-line-subtle bg-surface" />
        ) : filtered.length === 0 ? (
          <div className="rounded-[16px] border border-line-subtle bg-surface p-8">
            <EmptyState
              icon="wallet"
              title={t('userAccounts:empty.title')}
              description={t('userAccounts:empty.desc')}
            />
          </div>
        ) : (
          <div className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-start">
                <thead>
                  <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
                    <th className="px-4 py-3 text-start">{t('userAccounts:columns.owner')}</th>
                    <th className="px-4 py-3 text-start">{t('userAccounts:columns.provider')}</th>
                    <th className="px-4 py-3 text-start">
                      {t('userAccounts:columns.holderAndNumber')}
                    </th>
                    <th className="px-4 py-3 text-start">
                      {t('userAccounts:columns.capabilities')}
                    </th>
                    <th className="px-4 py-3 text-start">{t('userAccounts:columns.status')}</th>
                    <th className="px-4 py-3 text-end">{t('userAccounts:columns.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {filtered.map((acc) => {
                    const providerName = isArabic ? acc.providerNameAr : acc.providerNameEn;
                    const isBusy = busyId === acc.userFinancialAccountId;
                    return (
                      <tr
                        key={acc.userFinancialAccountId}
                        className="transition-colors hover:bg-surface-subtle/60"
                      >
                        <td className="px-4 py-3.5">
                          <p className="text-[13.5px] font-bold text-ink">
                            {acc.ownerDisplayName}
                          </p>
                          {acc.ownerRoleLabel && (
                            <p className="text-[11.5px] font-semibold text-ink-muted">
                              {acc.ownerRoleLabel}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[9px] border border-line-subtle bg-logo-plate p-1">
                              <PaymentBrandIcon
                                providerCode={acc.providerCode}
                                logoUrl={acc.providerLogoUrl}
                                alt={providerName}
                                size={26}
                                fallback={<AppIcon name="wallet" size="xs" />}
                              />
                            </span>
                            <div>
                              <p className="text-[13px] font-bold text-ink">{providerName}</p>
                              <span
                                dir="ltr"
                                className="rounded bg-primary-soft px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-primary-text"
                              >
                                {acc.currencyCode}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="text-[13px] font-bold text-ink">{acc.accountHolderName}</p>
                          <p
                            dir="ltr"
                            className="font-mono text-[12.5px] font-semibold text-primary-text tabular-nums"
                          >
                            {acc.accountNumberOrIdentifier}
                          </p>
                          {acc.rejectionReason && (
                            <p className="mt-1 text-[11.5px] text-danger-strong">
                              {acc.rejectionReason}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap gap-1">
                            {acc.supportsTopup && (
                              <span className="rounded-full border border-line-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                                {t('userAccounts:badges.supportsTopup')}
                              </span>
                            )}
                            {acc.supportsPayout && (
                              <span className="rounded-full border border-line-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                                {t('userAccounts:badges.supportsPayout')}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <StatusBadge
                            label={t(`userAccounts:statuses.${acc.verificationStatus}`, {
                              defaultValue: acc.verificationStatus,
                            })}
                            tone={resolveStatusTone(acc.verificationStatus)}
                          />
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            {acc.isSelfOwned ? (
                              <span className="text-[11.5px] font-semibold text-ink-muted">
                                {t('userAccounts:actions.selfOwnedLocked')}
                              </span>
                            ) : (
                              <>
                                {acc.verificationStatus !== 'Verified' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleVerify(acc)}
                                    className="h-8 cursor-pointer rounded-[8px] bg-primary px-3 text-[12px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                                  >
                                    {t('userAccounts:actions.verify')}
                                  </button>
                                )}
                                {acc.verificationStatus !== 'Rejected' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setRejectTarget(acc);
                                      setRejectReason('');
                                      setRejectError(null);
                                    }}
                                    className="h-8 cursor-pointer rounded-[8px] border border-danger-border bg-danger-soft/50 px-3 text-[12px] font-bold text-danger-strong hover:bg-danger-soft disabled:opacity-50"
                                  >
                                    {t('userAccounts:actions.reject')}
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setRejectTarget(null)}
        >
          <form
            onSubmit={handleSubmitReject}
            className="w-full max-w-md space-y-4 rounded-[16px] border border-line-subtle bg-surface p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h2 className="text-[16px] font-bold text-ink">
                {t('userAccounts:rejectModal.title')}
              </h2>
              <p className="mt-1 text-[13px] text-ink-muted">
                {t('userAccounts:rejectModal.subtitle')}
              </p>
            </div>

            {rejectError && (
              <div className="rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-[12.5px] font-semibold text-danger-strong">
                {rejectError}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
                {t('userAccounts:rejectModal.reasonLabel')}
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t('userAccounts:rejectModal.reasonPlaceholder')}
                required
                className="w-full rounded-[10px] border border-line bg-surface-subtle p-3 text-[13px] text-ink"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary"
              >
                {t('userAccounts:actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={busyId !== null}
                className="h-10 cursor-pointer rounded-[10px] bg-danger px-4 text-[13px] font-bold text-on-accent hover:bg-danger-hover disabled:opacity-50"
              >
                {t('userAccounts:actions.confirmReject')}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
