import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { type CenterSubView, useMapsBoundariesCenter } from '../hooks/useMapsBoundariesCenter.ts';
import type { CountryDto, GeoTargetScope } from '../types/geography.types.ts';
import { BoundaryAuditActionModal } from './BoundaryAuditActionModal.tsx';
import { BoundaryDraftReviewPanel } from './BoundaryDraftReviewPanel.tsx';
import { BoundaryRevisionsPanel } from './BoundaryRevisionsPanel.tsx';
import { GeoSourcesRegistryTable } from './GeoSourcesRegistryTable.tsx';

export interface MapsBoundariesCenterPanelProps {
  countries: CountryDto[];
  mapError: (err: unknown) => string;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onCatalogMutated: () => Promise<void>;
}

/**
 * Clean task-oriented Advanced Geographic Tools workspace:
 * Context bar + task tabs separating Fetch/Review Drafts, Revision Rollbacks, and Provider Registry.
 */
export function MapsBoundariesCenterPanel(props: MapsBoundariesCenterPanelProps) {
  const { t, i18n } = useTranslation(['geography']);
  const isEn = i18n.language.startsWith('en');
  const mc = useMapsBoundariesCenter(props);
  const [fetchExpanded, setFetchExpanded] = useState(false);

  const showFetchPanel = fetchExpanded || mc.actionableDrafts.length === 0;

  return (
    <div className="space-y-4">
      {/* Unified Country Context & Sub-View Navigation */}
      <div className="admin-surface-card rounded-[16px] border border-line-subtle bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label htmlFor="mc-country" className="mb-1 block text-[11.5px] font-bold text-ink-muted">
                {t('geography:mapsCenter.countryLabel')}
              </label>
              <SearchableSelect
                id="mc-country"
                value={mc.activeCountry?.countryId ?? ''}
                onValueChange={(value) => mc.setCountryId(value)}
                className="min-h-[40px] min-w-[200px] rounded-[10px] border border-line bg-surface-subtle px-3 text-[13.5px] font-bold text-ink outline-none focus:border-primary"
              >
                {props.countries.map((c) => (
                  <option key={c.countryId} value={c.countryId}>
                    {isEn ? c.nameEn : c.nameAr} ({c.isoAlpha2})
                  </option>
                ))}
              </SearchableSelect>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5 rounded-[12px] bg-surface-subtle p-1">
              {(['drafts', 'revisions', 'sources'] as CenterSubView[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => mc.setSubView(k)}
                  className={`cursor-pointer rounded-[9px] px-3 py-1.5 text-[12.5px] font-bold transition-colors ${
                    mc.subView === k
                      ? 'bg-surface text-primary-text shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t(`geography:mapsCenter.subViews.${k}`)}
                </button>
              ))}
            </div>

            {mc.subView === 'drafts' && mc.actionableDrafts.length > 0 && (
              <button
                type="button"
                onClick={() => setFetchExpanded((v) => !v)}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft/60 px-3 text-[12.5px] font-bold text-primary-text hover:bg-primary-soft"
              >
                <AppIcon name="globe" size="xs" />
                <span>
                  {fetchExpanded
                    ? t('geography:mapsCenter.hideFetchBtn')
                    : t('geography:mapsCenter.toggleFetchBtn')}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Fetch New Boundary Draft Controls — visible ONLY inside Drafts view */}
        {mc.subView === 'drafts' && showFetchPanel && (
          <div className="mt-4 border-t border-line-subtle pt-4">
            <p className="mb-2.5 text-[12.5px] font-bold text-ink">
              {t('geography:mapsCenter.fetchSectionTitle')}
            </p>
            <div className="grid gap-3 md:grid-cols-12">
              <div className="md:col-span-3">
                <label htmlFor="mc-scope" className="mb-1 block text-[11.5px] font-bold text-ink-muted">
                  {t('geography:mapsCenter.scopeLabel')}
                </label>
                <SearchableSelect
                  id="mc-scope"
                  value={mc.scope}
                  onValueChange={(value) => mc.setScope(value as GeoTargetScope)}
                  className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-semibold text-ink outline-none focus:border-primary"
                >
                  <option value="Country">{t('geography:mapsCenter.scopeCountry')}</option>
                  <option value="Region_L1">
                    {isEn ? (mc.activeCountry?.primaryRegionLabelEn ?? 'Level 1') : (mc.activeCountry?.primaryRegionLabelAr ?? 'المستوى الأول')}
                  </option>
                  {mc.activeCountry?.secondaryRegionLabelAr && (
                    <option value="Region_L2">
                      {isEn ? mc.activeCountry.secondaryRegionLabelEn : mc.activeCountry.secondaryRegionLabelAr}
                    </option>
                  )}
                </SearchableSelect>
              </div>

              <div className="md:col-span-4">
                <label htmlFor="mc-source" className="mb-1 block text-[11.5px] font-bold text-ink-muted">
                  {t('geography:mapsCenter.sourceLabel')}
                </label>
                <SearchableSelect
                  id="mc-source"
                  value={mc.sourceId}
                  onValueChange={(value) => mc.setSourceId(value)}
                  className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-semibold text-ink outline-none focus:border-primary"
                >
                  {mc.scopeRules.map((r) => (
                    <option key={r.ruleId} value={r.sourceId}>
                      {isEn ? r.sourceNameEn : r.sourceNameAr} — {t(`geography:mapsCenter.roles.${r.preferenceRole}`)} ({r.effectiveLicenseCode})
                    </option>
                  ))}
                  {mc.countryBoundarySource && (
                    <option value={mc.countryBoundarySource.sourceId}>
                      {isEn ? mc.countryBoundarySource.nameEn : mc.countryBoundarySource.nameAr} ({mc.countryBoundarySource.defaultLicenseCode})
                    </option>
                  )}
                </SearchableSelect>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="mc-compare" className="mb-1 block text-[11.5px] font-bold text-ink-muted">
                  {t('geography:mapsCenter.compareSourceLabel')}
                </label>
                <SearchableSelect
                  id="mc-compare"
                  value={mc.compareSourceId}
                  onValueChange={(value) => mc.setCompareSourceId(value)}
                  className="min-h-[42px] w-full rounded-[10px] border border-line bg-surface-subtle px-2.5 text-[12.5px] font-medium text-ink"
                >
                  <option value="">{t('geography:mapsCenter.noCompareSource')}</option>
                  {mc.scopeRules
                    .filter((r) => r.sourceId !== mc.sourceId && r.effectiveAllowsCommercial)
                    .map((r) => (
                      <option key={r.ruleId} value={r.sourceId}>
                        {isEn ? r.sourceNameEn : r.sourceNameAr}
                      </option>
                    ))}
                </SearchableSelect>
              </div>

              <div className="flex items-end md:col-span-3">
                <button
                  type="button"
                  disabled={
                    mc.fetching ||
                    !mc.canFetchDraft
                  }
                  onClick={() => void mc.handleFetchDraft()}
                  className="admin-btn-press inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <AppIcon name="globe" size="sm" />
                  <span>{mc.fetching ? t('geography:mapsCenter.fetchingBtn') : t('geography:mapsCenter.fetchDraftBtn')}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {mc.subView === 'drafts' && (
        <BoundaryDraftReviewPanel
          drafts={mc.visibleDrafts}
          allDraftsCount={mc.drafts.length}
          showAllBatches={mc.showAllBatches}
          selectedDraftId={mc.selectedDraftId}
          detail={mc.detail}
          selectedRevisionId={mc.selectedRevisionId}
          compareData={mc.compareData}
          loadingDetail={mc.loadingDetail}
          loadingCompare={mc.loadingCompare}
          formatScopeLabel={mc.formatScopeLabel}
          onToggleShowAll={mc.setShowAllBatches}
          onSelectDraft={mc.setSelectedDraftId}
          onSelectRevision={mc.setSelectedRevisionId}
          onRequestApprove={(unit) => {
            mc.setActionErr(null);
            mc.setModalState({ kind: 'approve', unit });
          }}
          onRequestReject={() => {
            mc.setActionErr(null);
            mc.setModalState({ kind: 'reject' });
          }}
        />
      )}

      {mc.subView === 'revisions' && (
        <BoundaryRevisionsPanel
          key={mc.activeCountry?.countryId ?? 'none'}
          country={mc.activeCountry}
          regions={mc.regions}
          refreshNonce={mc.refreshNonce}
          onRequestRestore={(rev) => {
            mc.setActionErr(null);
            mc.setModalState({ kind: 'restore', rev });
          }}
        />
      )}

      {mc.subView === 'sources' && mc.overview && (
        <GeoSourcesRegistryTable
          sources={mc.overview.sources}
          rules={mc.overview.coverageRules}
          recentBatches={mc.recentBatches}
          formatScopeLabel={mc.formatScopeLabel}
          onChangeRuleRole={mc.handleChangeRuleRole}
        />
      )}

      <BoundaryAuditActionModal
        open={mc.modalState !== null}
        tone={
          mc.modalState?.kind === 'reject'
            ? 'danger'
            : mc.modalState?.kind === 'restore'
              ? 'warning'
              : 'primary'
        }
        title={t(
          mc.modalState?.kind === 'reject'
            ? 'geography:mapsCenter.confirmRejectTitle'
            : mc.modalState?.kind === 'restore'
              ? 'geography:mapsCenter.restoreTitle'
              : 'geography:mapsCenter.confirmApproveTitle',
        )}
        description={t(
          mc.modalState?.kind === 'reject'
            ? 'geography:mapsCenter.confirmRejectDesc'
            : mc.modalState?.kind === 'restore'
              ? 'geography:mapsCenter.restoreDesc'
              : 'geography:mapsCenter.confirmApproveDesc',
        )}
        confirmLabel={t(
          mc.modalState?.kind === 'reject'
            ? 'geography:mapsCenter.rejectBtn'
            : mc.modalState?.kind === 'restore'
              ? 'geography:mapsCenter.restoreBtn'
              : 'geography:mapsCenter.approveAllBtn',
        )}
        requireLegalCheck={
          mc.modalState?.kind === 'approve' && Boolean(mc.detail?.batch.legalReviewRequired)
        }
        busy={mc.actionBusy}
        errorMessage={mc.actionErr}
        onClose={() => mc.setModalState(null)}
        onConfirm={mc.handleConfirmModal}
      />
    </div>
  );
}
