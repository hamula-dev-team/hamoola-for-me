import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  SearchableSelect,
  type SearchableSelectItem,
} from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { adminUserAccountsApi } from '../api/userAccountsApi.ts';
import { AccountGovernanceCard } from '../components/AccountGovernanceCard.tsx';
import { AccountProofReviewModal } from '../components/AccountProofReviewModal.tsx';
import type {
  AdminUserFinancialAccountDto,
  UserFinancialProfileDetailDto,
  VerifyAccountChecklistPayload,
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

const STATUS_FILTERS = ['ALL', 'PendingVerification', 'Verified', 'Rejected', 'Disabled'] as const;

/** Dedicated full-page workspace for reviewing and governing all financial accounts of a single user. */
export function UserFinancialProfilePage() {
  const { ownerAccountId = '' } = useParams<{ ownerAccountId: string }>();
  const { t, i18n } = useTranslation(['userAccounts', 'common']);
  const isArabic = i18n.language !== 'en';

  const [detail, setDetail] = useState<UserFinancialProfileDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [providerFilter, setProviderFilter] = useState<string>('ALL');
  const [reviewTarget, setReviewTarget] = useState<AdminUserFinancialAccountDto | null>(null);
  const [reviewInitialMode, setReviewInitialMode] = useState<'review' | 'reject' | 'disable'>('review');
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const reloadDetail = useCallback(async () => {
    if (!ownerAccountId) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const data = await adminUserAccountsApi.getProfileDetail(ownerAccountId, controller.signal);
      if (!controller.signal.aborted) setDetail(data);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      pushToast(
        'error',
        err instanceof CatalogApiError ? err.message : t('userAccounts:errors.loadFailed'),
      );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [ownerAccountId, pushToast, t]);

  useEffect(() => {
    if (!ownerAccountId) return;
    const controller = new AbortController();
    abortRef.current = controller;
    void (async () => {
      try {
        const data = await adminUserAccountsApi.getProfileDetail(ownerAccountId, controller.signal);
        if (!controller.signal.aborted) setDetail(data);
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
  }, [ownerAccountId, pushToast, t]);

  const providerItems = useMemo<SearchableSelectItem[]>(() => {
    const accounts = detail?.accounts ?? [];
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
  }, [detail?.accounts, isArabic, t]);

  const filteredAccounts = useMemo(() => {
    const list = detail?.accounts ?? [];
    return list.filter((acc) => {
      if (statusFilter !== 'ALL' && acc.verificationStatus !== statusFilter) return false;
      if (providerFilter !== 'ALL' && acc.providerCode !== providerFilter) return false;
      return true;
    });
  }, [detail?.accounts, providerFilter, statusFilter]);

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
      await reloadDetail();
    } catch (err) {
      setModalError(
        err instanceof CatalogApiError ? err.message : t('userAccounts:errors.actionFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  const summary = detail?.summary;
  const roleLabel = formatOwnerRoleLabel(summary?.ownerRoleLabel, t);

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('userAccounts:title'),
        summary?.ownerDisplayName ?? '...',
      ]}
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
        {/* Top Back Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/finance/user-accounts"
            className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink-secondary shadow-2xs transition hover:border-primary/40 hover:text-ink"
          >
            <AppIcon name="arrowLeft" size="xs" className={isArabic ? 'rotate-180' : ''} />
            <span>{t('userAccounts:actions.backToList')}</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/finance/reports/user-statement/${ownerAccountId}`}
              className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
            >
              <AppIcon name="fileText" size="xs" />
              <span>{isArabic ? 'كشف حساب شامل (PDF)' : 'Full Statement (PDF)'}</span>
            </Link>
            <button
              type="button"
              onClick={() => void reloadDetail()}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-secondary shadow-2xs hover:bg-surface-subtle"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('userAccounts:actions.refresh')}</span>
            </button>
          </div>
        </div>

        {/* Loading Skeleton */}
        {loading && !detail ? (
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-[16px] border border-line bg-surface" />
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-64 animate-pulse rounded-[16px] border border-line bg-surface" />
              ))}
            </div>
          </div>
        ) : !summary ? (
          <div className="admin-surface-card p-10">
            <EmptyState
              icon="wallet"
              title={t('userAccounts:empty.profileNotFound')}
              description={t('userAccounts:empty.desc')}
            />
          </div>
        ) : (
          <>
            {/* Executive User Header Summary Card */}
            <section className="admin-surface-card overflow-hidden">
              <div className="flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] border border-primary-border bg-primary-soft text-[18px] font-extrabold text-primary-text">
                    {extractNameInitials(summary.ownerDisplayName)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="truncate text-[20px] font-extrabold text-ink">
                        {summary.ownerDisplayName}
                      </h1>
                      <StatusBadge
                        label={t(`userAccounts:readiness.${summary.readinessStatus}`)}
                        tone={readinessTone(summary.readinessStatus)}
                      />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
                      <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-[12px] font-bold text-ink-secondary">
                        {roleLabel}
                      </span>
                      {summary.hasDuplicateAlert && (
                        <StatusBadge label={t('userAccounts:badges.duplicateAlert')} tone="danger" />
                      )}
                      {summary.hasNameMismatchAlert && (
                        <StatusBadge label={t('userAccounts:nameMatch.Mismatch')} tone="danger" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Compact Inline KPI Counters */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { label: t('userAccounts:profileStats.total'), value: summary.totalActiveAccounts, tone: 'text-ink' },
                    { label: t('userAccounts:profileStats.verified'), value: summary.verifiedCount, tone: 'text-success-strong' },
                    { label: t('userAccounts:profileStats.pending'), value: summary.pendingCount, tone: 'text-warning-strong' },
                    { label: t('userAccounts:profileStats.issues'), value: summary.rejectedCount + summary.disabledCount, tone: 'text-danger-strong' },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-center"
                    >
                      <p className="text-[11px] font-semibold text-ink-muted">{item.label}</p>
                      <p className={`mt-0.5 text-[20px] font-extrabold tabular-nums ${item.tone}`}>
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Filter Strip inside Hero Card */}
              <div className="flex flex-col gap-3 border-t border-line-subtle bg-surface-subtle/60 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {STATUS_FILTERS.map((key) => {
                    const active = statusFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStatusFilter(key)}
                        className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-bold transition ${
                          active
                            ? 'bg-primary text-on-accent shadow-xs'
                            : 'border border-line bg-surface text-ink-secondary hover:border-primary/40 hover:text-ink'
                        }`}
                      >
                        {key === 'ALL'
                          ? t('userAccounts:filters.allStatuses')
                          : t(`userAccounts:statuses.${key}`)}
                      </button>
                    );
                  })}
                </div>

                <div className="w-full lg:w-64">
                  <SearchableSelect
                    value={providerFilter}
                    onValueChange={setProviderFilter}
                    items={providerItems}
                    aria-label={t('userAccounts:filters.allProviders')}
                    className="h-9 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink"
                  />
                </div>
              </div>
            </section>

            {/* Spacious 2-Column Account Cards Grid */}
            {filteredAccounts.length === 0 ? (
              <div className="admin-surface-card p-10">
                <EmptyState
                  icon="wallet"
                  title={t('userAccounts:empty.title')}
                  description={t('userAccounts:empty.desc')}
                />
              </div>
            ) : (
              <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                {filteredAccounts.map((acc) => (
                  <AccountGovernanceCard
                    key={acc.userFinancialAccountId}
                    account={acc}
                    isArabic={isArabic}
                    busy={busy}
                    onReviewProof={(target) => {
                      setModalError(null);
                      setReviewInitialMode('review');
                      setReviewTarget(target);
                    }}
                    onReject={(target) => {
                      setModalError(null);
                      setReviewInitialMode('reject');
                      setReviewTarget(target);
                    }}
                    onDisable={(target) => {
                      setModalError(null);
                      setReviewInitialMode('disable');
                      setReviewTarget(target);
                    }}
                    onReopen={(target) =>
                      void runAction(
                        () => adminUserAccountsApi.reopen(target.userFinancialAccountId),
                        t('userAccounts:toasts.reopened'),
                      )
                    }
                  />
                ))}
              </section>
            )}
          </>
        )}
      </div>

      {reviewTarget && (
        <AccountProofReviewModal
          key={`${reviewTarget.userFinancialAccountId}-${reviewInitialMode}`}
          account={reviewTarget}
          initialMode={reviewInitialMode}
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
