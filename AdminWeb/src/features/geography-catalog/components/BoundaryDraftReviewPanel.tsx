import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  BoundaryDraftBatchSummaryDto,
  BoundaryDraftDetailDto,
  BoundaryDraftRevisionItemDto,
  RevisionCompareGeoJsonDto,
} from '../types/geography.types.ts';
import { BoundaryCompareMap } from './BoundaryCompareMap.tsx';

export interface BoundaryDraftReviewPanelProps {
  drafts: BoundaryDraftBatchSummaryDto[];
  allDraftsCount: number;
  showAllBatches: boolean;
  selectedDraftId: string | null;
  detail: BoundaryDraftDetailDto | null;
  selectedRevisionId: string | null;
  compareData: RevisionCompareGeoJsonDto | null;
  loadingDetail: boolean;
  loadingCompare: boolean;
  formatScopeLabel: (targetScope?: string | null, isEn?: boolean) => string;
  onToggleShowAll: (showAll: boolean) => void;
  onSelectDraft: (batchId: string) => void;
  onSelectRevision: (revisionId: string) => void;
  onRequestApprove: (revision?: BoundaryDraftRevisionItemDto) => void;
  onRequestReject: () => void;
}

/**
 * Displays the queue of staged boundary drafts alongside human-readable IoU/area/impact metrics
 * and interactive visual diff comparison before explicit supervisor approval or rejection.
 */
export function BoundaryDraftReviewPanel({
  drafts,
  allDraftsCount,
  showAllBatches,
  selectedDraftId,
  detail,
  selectedRevisionId,
  compareData,
  loadingDetail,
  loadingCompare,
  formatScopeLabel,
  onToggleShowAll,
  onSelectDraft,
  onSelectRevision,
  onRequestApprove,
  onRequestReject,
}: BoundaryDraftReviewPanelProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const isEn = i18n.language.startsWith('en');

  const formatDate = (iso?: string | null) =>
    iso
      ? new Intl.DateTimeFormat(isEn ? 'en-GB' : 'ar-EG-u-nu-latn', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }).format(new Date(iso))
      : '—';

  if (allDraftsCount === 0) {
    return (
      <EmptyState
        icon="layers"
        title={t('geography:mapsCenter.noDraftsTitle')}
        description={t('geography:mapsCenter.noDraftsDesc')}
      />
    );
  }

  const batch = detail?.batch;
  const isReviewable = batch?.status === 'ReadyForReview' || batch?.status === 'PartiallyApproved';
  const showEmptyActionableState = !showAllBatches && drafts.length === 0;

  return (
    <div className="space-y-4">
      <div className="admin-surface-card rounded-[16px] border border-line-subtle bg-surface p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AppIcon name="layers" size="sm" className="text-primary-text" />
            <h3 className="text-[14.5px] font-bold text-ink">{t('geography:mapsCenter.draftsQueueTitle')}</h3>
          </div>

          <div className="inline-flex items-center gap-1 rounded-[10px] bg-surface-subtle p-1">
            <button
              type="button"
              onClick={() => onToggleShowAll(false)}
              className={`cursor-pointer rounded-[8px] px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                !showAllBatches ? 'bg-primary text-on-accent' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t('geography:mapsCenter.filterActionable')}
            </button>
            <button
              type="button"
              onClick={() => onToggleShowAll(true)}
              className={`cursor-pointer rounded-[8px] px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                showAllBatches ? 'bg-primary text-on-accent' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t('geography:mapsCenter.filterAllBatches', { count: allDraftsCount })}
            </button>
          </div>
        </div>

        {showEmptyActionableState ? (
          <div className="rounded-[12px] border border-line-subtle bg-surface-subtle px-4 py-3 text-[12.5px] text-ink-muted">
            <p className="font-bold text-ink">{t('geography:mapsCenter.noActionableDraftsTitle')}</p>
            <p className="mt-0.5">{t('geography:mapsCenter.noActionableDraftsDesc')}</p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            {drafts.map((d) => {
              const active = d.batchId === selectedDraftId;
              return (
                <button
                  key={d.batchId}
                  type="button"
                  onClick={() => onSelectDraft(d.batchId)}
                  className={`flex cursor-pointer items-center gap-2 rounded-[12px] border px-3 py-2 text-start text-[12.5px] transition-colors ${
                    active ? 'border-primary bg-primary-soft text-primary-text' : 'border-line bg-surface-subtle text-ink-secondary hover:border-primary'
                  }`}
                >
                  <span className="font-bold">{d.sourceName}</span>
                  <span className="opacity-75">• {formatScopeLabel(d.targetScope, isEn)}</span>
                  <StatusBadge
                    label={t(`geography:mapsCenter.batchStatuses.${d.status}`)}
                    tone={d.status === 'Approved' ? 'success' : d.status === 'Rejected' || d.status === 'ValidationFailed' ? 'danger' : 'warning'}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!showEmptyActionableState && loadingDetail && !detail && (
        <div className="h-44 animate-pulse rounded-[16px] bg-line-subtle" />
      )}

      {!showEmptyActionableState && detail && batch && (batch.status === 'Fetching' || batch.status === 'ValidationFailed') && detail.revisions.length === 0 && (
        <div className="rounded-[14px] border border-warning-border bg-notice-soft px-4 py-3 text-[13px] font-semibold text-notice-strong">
          {batch.status === 'Fetching'
            ? t('geography:mapsCenter.batchFetchingNotice')
            : t('geography:mapsCenter.batchFailedNotice')}
        </div>
      )}

      {!showEmptyActionableState && detail && batch && detail.revisions.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 lg:col-span-6">
            <div className="admin-surface-card rounded-[16px] border border-line-subtle bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] font-bold text-ink">{batch.sourceVersion}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-ink-muted">
                    <span>{t('geography:mapsCenter.packageDateLabel')}: {formatDate(batch.packageModifiedAtUtc)}</span>
                    <span>•</span>
                    <span>{t('geography:mapsCenter.geometryDateLabel')}: {formatDate(batch.geometryAsOfDate)}</span>
                    <span>•</span>
                    <StatusBadge label={batch.licenseCode} tone="info" />
                    {batch.legalReviewRequired && (
                      <StatusBadge label={t('geography:mapsCenter.legalFlag')} tone="warning" />
                    )}
                  </div>
                </div>

                {isReviewable && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onRequestReject}
                      className="cursor-pointer rounded-[10px] border border-danger/40 bg-danger-soft px-3 py-2 text-[12.5px] font-bold text-danger-strong hover:opacity-90"
                    >
                      {t('geography:mapsCenter.rejectBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestApprove()}
                      className="admin-btn-press cursor-pointer rounded-[10px] bg-primary px-3.5 py-2 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                    >
                      {t('geography:mapsCenter.approveAllBtn')}
                    </button>
                  </div>
                )}
              </div>
              {batch.rejectionReason && (
                <p className="mt-2 rounded-[8px] bg-danger-soft px-3 py-2 text-[12.5px] font-medium text-danger-strong">
                  {batch.rejectionReason}
                </p>
              )}
            </div>

            <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
              <div className="max-h-[380px] overflow-auto">
                <table className="w-full border-collapse text-start text-[13px]">
                  <thead className="sticky top-0 border-b border-line-subtle bg-surface-subtle text-[12px] font-semibold text-ink-muted">
                    <tr>
                      <th className="px-3.5 py-2.5 text-start">{t('geography:mapsCenter.unitCol')}</th>
                      <th className="px-3.5 py-2.5 text-start">{t('geography:mapsCenter.matchCol')}</th>
                      <th className="px-3.5 py-2.5 text-start">{t('geography:mapsCenter.diffAreaCol')}</th>
                      <th className="px-3.5 py-2.5 text-start">{t('geography:mapsCenter.impactCol')}</th>
                      <th className="px-3.5 py-2.5 text-end">{t('geography:columns.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {detail.revisions.map((rev) => {
                      const isSelected = rev.revisionId === selectedRevisionId;
                      const matchPct = rev.iouScore != null ? `${(rev.iouScore * 100).toFixed(1)}%` : '—';
                      return (
                        <tr
                          key={rev.revisionId}
                          onClick={() => onSelectRevision(rev.revisionId)}
                          className={`cursor-pointer transition-colors ${isSelected ? 'bg-primary-soft/50' : 'hover:bg-surface-subtle'}`}
                        >
                          <td className="px-3.5 py-2.5 font-bold text-ink">
                            {isEn ? rev.targetNameEn : rev.targetNameAr}
                            <div className="text-[11px] font-normal text-ink-muted">{rev.externalCode ?? ''}</div>
                          </td>
                          <td dir="ltr" className="px-3.5 py-2.5 font-mono font-semibold text-ink-body tabular-nums">{matchPct}</td>
                          <td dir="ltr" className="px-3.5 py-2.5 font-mono text-ink-body tabular-nums">
                            {rev.symDiffAreaKm2 != null ? rev.symDiffAreaKm2.toFixed(2) : '—'}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <StatusBadge
                              label={
                                rev.impactedChildrenCount > 0
                                  ? t('geography:mapsCenter.impactWarn', { count: rev.impactedChildrenCount })
                                  : t('geography:mapsCenter.impactSafe')
                              }
                              tone={rev.impactedChildrenCount > 0 ? 'warning' : 'success'}
                            />
                          </td>
                          <td className="px-3.5 py-2.5 text-end">
                            {rev.status === 'Draft' ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRequestApprove(rev);
                                }}
                                className="cursor-pointer rounded-[8px] border border-primary/40 px-2.5 py-1 text-[11.5px] font-bold text-primary-text hover:bg-primary-soft"
                              >
                                {t('geography:mapsCenter.approveUnitBtn')}
                              </button>
                            ) : (
                              <StatusBadge
                                label={t(`geography:mapsCenter.revStatuses.${rev.status}`)}
                                tone={rev.status === 'Approved' ? 'success' : 'neutral'}
                              />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <BoundaryCompareMap compareData={compareData} loading={loadingCompare} />
          </div>
        </div>
      )}
    </div>
  );
}
