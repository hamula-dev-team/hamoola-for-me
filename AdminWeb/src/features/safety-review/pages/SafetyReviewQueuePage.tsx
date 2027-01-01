import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { useAdminQueueLiveSync } from '../../../shared/hooks/useAdminQueueLiveSync.ts';
import { safetyReviewApi } from '../api/safetyReviewApi.ts';
import type {
  SafetyReviewDetailDto,
  SafetyReviewItemDto,
  SafetyReviewStatus,
} from '../types/safetyReview.types.ts';

const STATUS_TONE: Record<SafetyReviewStatus, 'warning' | 'success' | 'danger' | 'info'> = {
  Open: 'warning',
  NeedsInfo: 'info',
  Approved: 'success',
  Rejected: 'danger',
};

const HAZARD_CLASSES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'N/A'];
const PACKING_GROUPS = ['I', 'II', 'III', 'N/A'];

export function SafetyReviewQueuePage() {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isEn = i18n.language.startsWith('en');
  const [searchParams, setSearchParams] = useSearchParams();
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } = useToastNotifications();

  const [items, setItems] = useState<SafetyReviewItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [detail, setDetail] = useState<SafetyReviewDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [unNumber, setUnNumber] = useState('');
  const [hazardClass, setHazardClass] = useState('');
  const [packingGroup, setPackingGroup] = useState('');
  const [sdsDocumentRef, setSdsDocumentRef] = useState('');
  const [decisionNote, setDecisionNote] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const loadList = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const rows = await safetyReviewApi.list(undefined, signal);
      if (!signal?.aborted) setItems(rows);
    } catch {
      if (!signal?.aborted) setError(t('catalogs:safetyReview.loadError'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const controller = new AbortController();
    void loadList(controller.signal);
    return () => controller.abort();
  }, [loadList]);

  const { hasPendingUpdate, applyPendingUpdate } = useAdminQueueLiveSync({
    topics: ['safety_reviews'],
    onRefresh: () => loadList(),
    isEditing: Boolean(detail),
    language: i18n.language,
  });

  const openTicket = useCallback(async (reviewId: string) => {
    setDetailLoading(true);
    setModalError(null);
    try {
      const d = await safetyReviewApi.getDetail(reviewId);
      setDetail(d);
      setUnNumber(d.item.unNumber ?? '');
      setHazardClass(d.item.hazardClass ?? '');
      setPackingGroup(d.item.packingGroup ?? '');
      setSdsDocumentRef(d.item.sdsDocumentRef ?? '');
      setDecisionNote(d.item.decisionNote ?? '');
      setInternalNote(d.item.internalNote ?? '');
    } catch {
      pushToast('error', t('catalogs:safetyReview.loadError'));
    } finally {
      setDetailLoading(false);
    }
  }, [pushToast, t]);

  useEffect(() => {
    const reviewId = searchParams.get('reviewId');
    if (reviewId && !detail && !detailLoading) {
      void openTicket(reviewId);
    }
  }, [detail, detailLoading, openTicket, searchParams]);

  const closeTicket = () => {
    setDetail(null);
    setModalError(null);
    if (searchParams.has('reviewId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('reviewId');
      setSearchParams(next, { replace: true });
    }
  };

  const handleResolve = async (decision: 'Approve' | 'Reject' | 'NeedsInfo') => {
    if (!detail) return;
    if ((decision === 'Reject' || decision === 'NeedsInfo') && decisionNote.trim().length < 5) {
      setModalError(t('catalogs:safetyReview.rejectNoteRequired'));
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      await safetyReviewApi.resolve(detail.item.reviewId, {
        decision,
        decisionNote: decisionNote.trim() || null,
        internalNote: internalNote.trim() || null,
        unNumber: unNumber.trim() || null,
        hazardClass: hazardClass || null,
        packingGroup: packingGroup || null,
        sdsDocumentRef: sdsDocumentRef.trim() || null,
        rowVersion: detail.item.rowVersion,
      });
      pushToast('success', t('catalogs:safetyReview.savedToast'));
      closeTicket();
      await loadList();
    } catch {
      setModalError(t('catalogs:safetyReview.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const counts = useMemo(() => ({
    open: items.filter((r) => r.status === 'Open' || r.status === 'NeedsInfo').length,
    overdue: items.filter((r) => r.isOverdue).length,
    approved: items.filter((r) => r.status === 'Approved').length,
    rejected: items.filter((r) => r.status === 'Rejected').length,
  }), [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      if (statusFilter === 'overdue' && !r.isOverdue) return false;
      if (statusFilter !== 'all' && statusFilter !== 'overdue' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.titleAr.toLowerCase().includes(q) ||
        (r.unNumber ?? '').toLowerCase().includes(q) ||
        (r.decisionNote ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  return (
    <AdminShell
      breadcrumb={[
        t('catalogs:safetyReview.breadcrumbOps'),
        t('catalogs:safetyReview.title'),
      ]}
      allowedRoles={['SuperAdmin', 'Admin']}
    >
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[22px] font-extrabold text-ink">
            {t('catalogs:safetyReview.title')}
          </h1>
          <button
            type="button"
            onClick={() => void loadList()}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:bg-surface-subtle"
          >
            <AppIcon name="refresh" size="sm" />
            <span>{t('catalogs:refreshBtn')}</span>
          </button>
        </header>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label={t('catalogs:safetyReview.kpiOpen')}
            value={counts.open}
            icon="shield"
            tone="amber"
            active={statusFilter === 'Open'}
            onClick={() => setStatusFilter(statusFilter === 'Open' ? 'all' : 'Open')}
          />
          <KpiCard
            label={t('catalogs:safetyReview.kpiOverdue')}
            value={counts.overdue}
            icon="alertTriangle"
            tone="danger"
            active={statusFilter === 'overdue'}
            onClick={() => setStatusFilter(statusFilter === 'overdue' ? 'all' : 'overdue')}
          />
          <KpiCard
            label={t('catalogs:safetyReview.kpiApproved')}
            value={counts.approved}
            icon="check"
            tone="emerald"
            active={statusFilter === 'Approved'}
            onClick={() => setStatusFilter(statusFilter === 'Approved' ? 'all' : 'Approved')}
          />
          <KpiCard
            label={t('catalogs:safetyReview.kpiRejected')}
            value={counts.rejected}
            icon="close"
            tone="default"
            active={statusFilter === 'Rejected'}
            onClick={() => setStatusFilter(statusFilter === 'Rejected' ? 'all' : 'Rejected')}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {hasPendingUpdate && (
            <div
              role="status"
              aria-live="polite"
              className="flex w-full flex-wrap items-center justify-between gap-2 rounded-[12px] border border-primary/25 bg-primary-soft px-4 py-2.5 text-[13px] font-semibold text-ink"
            >
              <span>{t('catalogs:suggestions.liveUpdateBanner')}</span>
              <button
                type="button"
                onClick={applyPendingUpdate}
                className="cursor-pointer rounded-[8px] bg-primary px-3 py-1 text-[12px] font-bold text-white hover:bg-primary-hover"
              >
                {t('catalogs:suggestions.showUpdatesNow')}
              </button>
            </div>
          )}
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('catalogs:safetyReview.searchPlaceholder')}
            className="admin-input h-10 w-full max-w-sm px-3 text-[13px]"
          />
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'Open', 'NeedsInfo', 'Approved', 'Rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`cursor-pointer rounded-full border px-3 py-1 text-[12px] font-bold transition-colors ${
                  statusFilter === st
                    ? 'border-primary bg-primary text-white'
                    : 'border-line bg-surface text-ink-secondary hover:bg-surface-subtle'
                }`}
              >
                {t(`catalogs:safetyReview.status.${st}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
          {loading ? (
            <div className="space-y-2 p-5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 animate-pulse rounded-[10px] bg-surface-subtle" />
              ))}
            </div>
          ) : error ? (
            <EmptyState
              icon="alertTriangle"
              title={t('catalogs:safetyReview.loadError')}
              description=""
              actionLabel={t('catalogs:refreshBtn')}
              onAction={() => void loadList()}
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon="shield"
              title={t('catalogs:safetyReview.emptyTitle')}
              description={t('catalogs:safetyReview.emptyDescription')}
            />
          ) : (
            <div className="admin-table-shell">
              <table className="admin-data-table w-full min-w-[740px]">
                <thead>
                  <tr>
                    <th scope="col" className="col-start">{t('catalogs:safetyReview.colTitle')}</th>
                    <th scope="col">{t('catalogs:safetyReview.colTarget')}</th>
                    <th scope="col">{t('catalogs:safetyReview.colDgCode')}</th>
                    <th scope="col">{t('catalogs:safetyReview.colSla')}</th>
                    <th scope="col">{t('catalogs:columns.status')}</th>
                    <th scope="col" className="col-sticky-end">{t('catalogs:columns.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => (
                    <tr key={item.reviewId}>
                      <td className="col-start">
                        <p className="font-extrabold text-ink">{item.titleAr}</p>
                        {item.decisionNote && (
                          <p className="max-w-[280px] truncate text-[12px] text-ink-secondary">
                            {item.decisionNote}
                          </p>
                        )}
                      </td>
                      <td>
                        <StatusBadge
                          label={t(`catalogs:safetyReview.targets.${item.targetType}`)}
                          tone="neutral"
                        />
                      </td>
                      <td>
                        {item.unNumber ? (
                          <span dir="ltr" className="font-mono text-[12px] font-bold text-ink">
                            {item.unNumber}
                            {item.hazardClass ? ` · C${item.hazardClass}` : ''}
                          </span>
                        ) : (
                          <span className="text-ink-faint">—</span>
                        )}
                      </td>
                      <td>
                        {item.slaDueAtUtc ? (
                          <span
                            className={`text-[12px] font-bold ${
                              item.isOverdue ? 'text-danger-strong' : 'text-ink-secondary'
                            }`}
                          >
                            {new Date(item.slaDueAtUtc).toLocaleDateString(isEn ? 'en-GB' : 'ar-YE')}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <StatusBadge
                          label={t(`catalogs:safetyReview.status.${item.status}`)}
                          tone={STATUS_TONE[item.status]}
                        />
                      </td>
                      <td className="col-sticky-end">
                        <button
                          type="button"
                          onClick={() => void openTicket(item.reviewId)}
                          className="cursor-pointer rounded-[8px] border border-line bg-surface px-3 py-1 text-[12px] font-bold text-ink hover:bg-surface-subtle"
                        >
                          {t('catalogs:safetyReview.reviewBtn')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <CenteredModal
        open={detail !== null}
        size="lg"
        title={detail ? `${t('catalogs:safetyReview.modalTitle')}: ${detail.item.titleAr}` : ''}
        closeAriaLabel={t('catalogs:drawer.closeAria')}
        onClose={closeTicket}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={closeTicket}
              className="min-h-[40px] cursor-pointer rounded-[12px] border border-line bg-surface px-4 text-[13px] font-bold text-ink-secondary"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleResolve('NeedsInfo')}
              className="min-h-[40px] cursor-pointer rounded-[12px] border border-info/40 bg-info-soft px-3.5 text-[13px] font-bold text-ink"
            >
              {t('catalogs:safetyReview.actionNeedsInfo')}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleResolve('Reject')}
              className="min-h-[40px] cursor-pointer rounded-[12px] bg-danger px-4 text-[13px] font-bold text-white disabled:opacity-50"
            >
              {t('catalogs:safetyReview.actionReject')}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleResolve('Approve')}
              className="min-h-[40px] cursor-pointer rounded-[12px] bg-primary px-4 text-[13px] font-extrabold text-white disabled:opacity-50"
            >
              {t('catalogs:safetyReview.actionApprove')}
            </button>
          </div>
        }
      >
        {detail && (
          <div className="space-y-4">
            {modalError && (
              <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-bold text-danger-strong">
                {modalError}
              </div>
            )}

            <div className="grid gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle/50 p-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="dg-un" className="block text-[12px] font-bold text-ink-secondary">
                  {t('catalogs:safetyReview.unNumber')}
                </label>
                <input
                  id="dg-un"
                  type="text"
                  dir="ltr"
                  placeholder="UN1203"
                  value={unNumber}
                  onChange={(e) => setUnNumber(e.target.value.toUpperCase())}
                  className="admin-input h-10 w-full px-3 font-mono text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="dg-class" className="block text-[12px] font-bold text-ink-secondary">
                  {t('catalogs:safetyReview.hazardClass')}
                </label>
                <SearchableSelect
                  id="dg-class"
                  aria-label={t('catalogs:safetyReview.hazardClass')}
                  emptyPrompt="—"
                  value={hazardClass}
                  onValueChange={setHazardClass}
                  items={HAZARD_CLASSES.map((c) => ({ value: c, label: c === 'N/A' ? 'N/A' : `Class ${c}`, keywords: c }))}
                  className="admin-input h-10 w-full px-3 text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="dg-pg" className="block text-[12px] font-bold text-ink-secondary">
                  {t('catalogs:safetyReview.packingGroup')}
                </label>
                <SearchableSelect
                  id="dg-pg"
                  aria-label={t('catalogs:safetyReview.packingGroup')}
                  emptyPrompt="—"
                  value={packingGroup}
                  onValueChange={setPackingGroup}
                  items={PACKING_GROUPS.map((p) => ({ value: p, label: p, keywords: p }))}
                  className="admin-input h-10 w-full px-3 text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="dg-sds" className="block text-[12px] font-bold text-ink-secondary">
                  {t('catalogs:safetyReview.sdsRef')}
                </label>
                <input
                  id="dg-sds"
                  type="text"
                  dir="ltr"
                  placeholder="SDS-2026-01"
                  value={sdsDocumentRef}
                  onChange={(e) => setSdsDocumentRef(e.target.value)}
                  className="admin-input h-10 w-full px-3 font-mono text-[13px]"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="dg-note" className="block text-[12px] font-bold text-ink-secondary">
                  {t('catalogs:safetyReview.decisionNote')}
                </label>
                <textarea
                  id="dg-note"
                  rows={2}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder={t('catalogs:safetyReview.decisionNotePlaceholder')}
                  className="admin-input h-auto w-full px-3 py-2 text-[13px]"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="dg-internal-note" className="block text-[12px] font-bold text-ink-secondary">
                  {t('catalogs:safetyReview.internalNote')}
                </label>
                <textarea
                  id="dg-internal-note"
                  rows={2}
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  placeholder={t('catalogs:safetyReview.internalNotePlaceholder')}
                  className="admin-input h-auto w-full px-3 py-2 text-[13px]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-[13px] font-extrabold text-ink">
                {t('catalogs:safetyReview.timelineTitle')}
              </h3>
              <ul className="space-y-1.5 rounded-[14px] border border-line-subtle bg-surface p-3">
                {detail.events.map((ev) => (
                  <li key={ev.eventId} className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-1.5 text-[12px] last:border-b-0 last:pb-0">
                    <div>
                      <span className="font-bold text-ink">{ev.eventType}</span>
                      {ev.note && <span className="ms-2 text-ink-secondary">{ev.note}</span>}
                    </div>
                    <span dir="ltr" className="font-mono text-[11px] text-ink-faint">
                      {new Date(ev.createdAtUtc).toLocaleString(isEn ? 'en-GB' : 'ar-YE')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </CenteredModal>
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
