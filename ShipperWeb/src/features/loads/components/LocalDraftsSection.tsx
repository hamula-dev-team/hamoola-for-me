import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type { LocalDraftRecord } from '../../../shared/storage/shipperIndexedDb.ts';
import type { ShipperCatalogBundle } from '../types/loads.types.ts';
import {
  formatCompactDateTime,
  formatDraftRouteSummary,
} from '../utils/draftFormatting.ts';
import { resolveStopDisplayLabel } from '../utils/draftMappers.ts';

export interface LocalDraftsSectionProps {
  items: LocalDraftRecord[];
  catalogs: ShipperCatalogBundle | null;
  lang: 'ar' | 'en';
  onDiscardRequest: (record: LocalDraftRecord) => void;
}

const LOCAL_STATE_KEY: Record<LocalDraftRecord['syncState'], string> = {
  LocalOnly: 'loads:localSection.statusLocalOnly',
  DirtyChanges: 'loads:localSection.statusDirtyChanges',
  SaveFailed: 'loads:localSection.statusSaveFailed',
  ConflictDetected: 'loads:localSection.statusConflict',
  OfficialUnavailable: 'loads:localSection.statusUnavailable',
};

export function LocalDraftsSection({
  items,
  catalogs,
  lang,
  onDiscardRequest,
}: LocalDraftsSectionProps) {
  const { t } = useTranslation('loads');
  const navigate = useNavigate();

  if (items.length === 0) return null;

  return (
    <section className="shipper-surface-card rounded-[16px] border border-warning-border bg-notice-soft p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-bold text-notice-strong">
            {t('localSection.title')}
          </h2>
          <p className="text-[12.5px] text-ink-secondary">
            {t('localSection.subtitle')}
          </p>
        </div>
        <StatusBadge
          label={`${items.length} ${t('localSection.badgeLocal')}`}
          tone="warning"
          showDot
        />
      </div>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {items.map((local) => {
          const origin = local.payload.locations[0];
          const dest = local.payload.locations[local.payload.locations.length - 1];
          const originLabel = origin
            ? resolveStopDisplayLabel(origin, catalogs, lang)
            : null;
          const destLabel = dest
            ? resolveStopDisplayLabel(dest, catalogs, lang)
            : null;

          return (
            <div
              key={local.localDraftId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={t(LOCAL_STATE_KEY[local.syncState])}
                    tone="warning"
                  />
                  <span className="truncate text-[13px] font-bold text-ink">
                    {formatDraftRouteSummary(originLabel, destLabel, t)}
                  </span>
                </div>
                <p className="mt-1 text-[11.5px] text-ink-muted tabular-nums">
                  {formatCompactDateTime(local.lastLocalEditAtUtc, lang)}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/loads/new?localId=${local.localDraftId}`)
                  }
                  className="shipper-btn-press inline-flex min-h-[38px] cursor-pointer items-center rounded-[10px] bg-primary px-3 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                >
                  {t('localSection.resumeAction')}
                </button>
                <button
                  type="button"
                  onClick={() => onDiscardRequest(local)}
                  className="shipper-btn-press inline-flex min-h-[38px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-2.5 text-[12px] font-semibold text-ink-secondary hover:border-danger hover:text-danger-strong"
                >
                  {t('localSection.discardAction')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
