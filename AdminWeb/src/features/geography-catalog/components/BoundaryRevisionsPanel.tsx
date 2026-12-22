import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { geographyApi } from '../api/geographyApi.ts';
import type {
  BoundaryRevisionHistoryDto,
  CountryDto,
  RegionDto,
} from '../types/geography.types.ts';

export interface BoundaryRevisionsPanelProps {
  country: CountryDto | null;
  regions: RegionDto[];
  onRequestRestore: (rev: BoundaryRevisionHistoryDto) => void;
  refreshNonce: number;
}

/**
 * Append-only historical timeline showing Approved, Superseded, and Rejected boundary revisions
 * for a selected Country or Region, with one-click supervised Rollback from Superseded versions.
 */
export function BoundaryRevisionsPanel({
  country,
  regions,
  onRequestRestore,
  refreshNonce,
}: BoundaryRevisionsPanelProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const isEn = i18n.language.startsWith('en');

  const [selectedTarget, setSelectedTarget] = useState<string>('Country');
  const [loadedState, setLoadedState] = useState<{ key: string; items: BoundaryRevisionHistoryDto[] }>({
    key: '',
    items: [],
  });

  const requestKey = country ? `${country.countryId}:${selectedTarget}:${refreshNonce}` : '';

  useEffect(() => {
    if (!country) return;
    let cancelled = false;
    const targetLevel: 'Country' | 'Region' = selectedTarget === 'Country' ? 'Country' : 'Region';
    const targetId = selectedTarget === 'Country' ? country.countryId : selectedTarget;

    void geographyApi
      .listEntityBoundaryRevisions(targetLevel, targetId)
      .then((items) => {
        if (!cancelled) setLoadedState({ key: requestKey, items });
      })
      .catch(() => {
        if (!cancelled) setLoadedState({ key: requestKey, items: [] });
      });

    return () => { cancelled = true; };
  }, [country, selectedTarget, requestKey]);

  if (!country) return null;

  const loading = loadedState.key !== requestKey;
  const history = loadedState.key === requestKey ? loadedState.items : [];

  const formatDate = (iso?: string | null) =>
    iso
      ? new Intl.DateTimeFormat(isEn ? 'en-GB' : 'ar-EG-u-nu-latn', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }).format(new Date(iso))
      : '—';

  return (
    <div className="admin-surface-card rounded-[16px] border border-line-subtle bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <label htmlFor="rev-entity-select" className="mb-1 block text-[12.5px] font-bold text-ink-muted">
            {t('geography:mapsCenter.selectEntityLabel')}
          </label>
          <SearchableSelect
            id="rev-entity-select"
            value={selectedTarget}
            onValueChange={(value) => setSelectedTarget(value)}
            className="min-h-[40px] min-w-[260px] rounded-[10px] border border-line bg-surface-subtle px-3 text-[13.5px] font-semibold text-ink outline-none focus:border-primary"
          >
            <option value="Country">
              {isEn ? `${country.nameEn} (${t('geography:mapsCenter.scopeCountry')})` : `${country.nameAr} (${t('geography:mapsCenter.scopeCountry')})`}
            </option>
            {regions.map((r) => (
              <option key={r.regionId} value={r.regionId}>
                {isEn ? `${r.nameEn} (L${r.adminLevel})` : `${r.nameAr} (م${r.adminLevel})`}
              </option>
            ))}
          </SearchableSelect>
        </div>
      </div>

      {loading ? (
        <div className="h-32 animate-pulse rounded-[12px] bg-line-subtle" />
      ) : history.length === 0 ? (
        <EmptyState
          icon="clock"
          title={t('geography:mapsCenter.noDraftsTitle')}
          description={t('geography:mapsCenter.noDraftsDesc')}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-start text-[13.5px]">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-semibold text-ink-muted">
                <th className="px-4 py-3 text-start">#</th>
                <th className="px-4 py-3 text-start">{t('geography:columns.status')}</th>
                <th className="px-4 py-3 text-start">{t('geography:readiness.sourceCol')}</th>
                <th className="px-4 py-3 text-start">{t('geography:mapsCenter.geometryDateLabel')}</th>
                <th className="px-4 py-3 text-start">{t('geography:mapsCenter.licenseLabel')}</th>
                <th className="px-4 py-3 text-end">{t('geography:columns.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {history.map((rev) => (
                <tr key={rev.revisionId} className="hover:bg-surface-subtle">
                  <td dir="ltr" className="px-4 py-3 font-mono font-bold text-ink">v{rev.revisionNo}</td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={t(`geography:mapsCenter.revStatuses.${rev.status}`)}
                      tone={rev.status === 'Approved' ? 'success' : rev.status === 'Superseded' ? 'info' : 'neutral'}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-ink">{rev.sourceName}</p>
                    <p className="text-[11.5px] text-ink-muted">{rev.reviewNote ?? rev.sourceVersion}</p>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{formatDate(rev.geometryAsOfDate ?? rev.reviewedAtUtc)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge label={rev.licenseCode} tone="info" />
                  </td>
                  <td className="px-4 py-3 text-end">
                    {rev.canRestore ? (
                      <button
                        type="button"
                        onClick={() => onRequestRestore(rev)}
                        className="cursor-pointer rounded-[8px] border border-primary/40 bg-primary-soft px-3 py-1.5 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
                      >
                        {t('geography:mapsCenter.restoreBtn')}
                      </button>
                    ) : rev.isGeometryPruned ? (
                      <span className="text-[11.5px] text-ink-faint">{t('geography:mapsCenter.prunedNote')}</span>
                    ) : (
                      <span className="text-ink-faint">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
