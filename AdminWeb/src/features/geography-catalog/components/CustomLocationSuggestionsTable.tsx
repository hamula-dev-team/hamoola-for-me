import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { TableToolbar } from '../../../shared/components/ui/TableToolbar.tsx';
import { useTablePreferences } from '../../../shared/hooks/useTablePreferences.ts';
import type {
  CityDto,
  CountryDto,
  CustomLocationSuggestionDto,
  RegionDto,
} from '../types/geography.types.ts';

export interface CustomLocationSuggestionsTableProps {
  rows: CustomLocationSuggestionDto[];
  countriesById: ReadonlyMap<string, CountryDto>;
  regionsById: ReadonlyMap<string, RegionDto>;
  citiesById: ReadonlyMap<string, CityDto>;
  loading: boolean;
  hasActiveFilters: boolean;
  onPromote: (item: CustomLocationSuggestionDto) => void;
  onMerge: (item: CustomLocationSuggestionDto) => void;
  onArchive: (item: CustomLocationSuggestionDto) => void;
  onReopen?: (item: CustomLocationSuggestionDto) => void;
  onResetFilters: () => void;
}

/** Promotion queue ranking shipper custom location suggestions by frequency with Promote, Merge & Archive actions. */
export function CustomLocationSuggestionsTable({
  rows,
  countriesById,
  regionsById,
  citiesById,
  loading,
  hasActiveFilters,
  onPromote,
  onMerge,
  onArchive,
  onReopen,
  onResetFilters,
}: CustomLocationSuggestionsTableProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const tablePrefs = useTablePreferences('geography-suggestions');
  const isEn = i18n.language.startsWith('en');

  const formatSuggestionDate = (iso: string) =>
    new Intl.DateTimeFormat(isEn ? 'en-GB' : 'ar-EG-u-nu-latn', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));

  if (loading) {
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="divide-y divide-line-subtle">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-4 px-5 py-4">
              <div className="h-5 flex-1 animate-pulse rounded bg-line-subtle" />
              <div className="h-6 w-24 animate-pulse rounded-full bg-line-subtle" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (rows.length === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          icon="search"
          title={t('geography:empty.noFilterMatchesTitle')}
          description={t('geography:empty.noFilterMatchesDescription')}
          actionLabel={t('common:actions.resetFilters')}
          onAction={onResetFilters}
        />
      );
    }
    return (
      <EmptyState
        icon="mapPin"
        title={t('geography:empty.noPromotionsTitle')}
        description={t('geography:empty.noPromotionsDescription')}
      />
    );
  }

  const pickName = (
    item: { nameAr: string; nameEn: string } | undefined,
    fallback: string,
  ) => (item ? (isEn ? item.nameEn : item.nameAr) : fallback);

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <TableToolbar
        density={tablePrefs.density}
        onChangeDensity={tablePrefs.setDensity}
        totalCount={rows.length}
      />
      <div className="admin-table-shell max-h-[65vh]">
        <table className="admin-data-table min-w-[820px]">
          <thead>
            <tr>
              <th scope="col" className="col-start">
                {t('geography:columns.customName')}
              </th>
              <th scope="col">
                {t('geography:columns.suggestedLevel')}
              </th>
              <th scope="col">
                {t('geography:columns.parentScope')}
              </th>
              <th scope="col">
                {t('geography:columns.coordinates')}
              </th>
              <th scope="col">
                {t('geography:columns.occurrences')}
              </th>
              <th scope="col">
                {t('geography:columns.lastSeen')}
              </th>
              <th scope="col" className="col-sticky-end">
                {t('geography:columns.actions')}
              </th>
            </tr>
          </thead>

          <tbody>
            {rows.map((item) => {
              const countryName = pickName(
                countriesById.get(item.countryId),
                '—',
              );
              const regionName = pickName(
                regionsById.get(item.parentRegionId),
                '—',
              );
              const cityName = item.parentCityId
                ? pickName(citiesById.get(item.parentCityId), '—')
                : item.pendingParentCityName?.trim()
                  ? `${item.pendingParentCityName.trim()} (${t('geography:badges.pendingParentCity')})`
                  : null;

              const parentPath = cityName
                ? `${countryName} / ${regionName} / ${cityName}`
                : `${countryName} / ${regionName}`;

              const levelLabel =
                item.targetLevel === 'City'
                  ? t('geography:badges.cityBadge')
                  : item.targetLevel === 'LogisticsHub'
                    ? t('geography:badges.hubBadge')
                    : t('geography:badges.districtBadge');

              const statusTone =
                item.status === 'Promoted'
                  ? 'success'
                  : item.status === 'Merged'
                    ? 'info'
                    : item.status === 'Archived'
                      ? 'neutral'
                      : 'warning';

              return (
                <tr key={item.suggestionId}>
                  <td className="col-start">
                    <div className="space-y-1">
                      <p className="font-bold text-ink">{item.enteredName}</p>
                      {item.sampleLandmark && (
                        <p className="text-[12px] text-ink-secondary">
                          {t('geography:fields.suggestionLandmark')}: {item.sampleLandmark}
                        </p>
                      )}
                      {item.status !== 'Pending' && item.resolutionReason && (
                        <p className="text-[12px] text-ink-muted">
                          {item.resolutionReason}
                        </p>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <StatusBadge
                      label={levelLabel}
                      tone={item.targetLevel === 'City' ? 'info' : 'neutral'}
                    />
                  </td>

                  <td className="px-4 py-3.5 text-[13.5px] text-ink-secondary">
                    {parentPath}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.coordBucket === 'GEO' &&
                      item.sampleLatitude !== null &&
                      item.sampleLatitude !== undefined &&
                      item.sampleLongitude !== null &&
                      item.sampleLongitude !== undefined ? (
                        <span
                          dir="ltr"
                          className="font-mono text-[12px] text-ink-body tabular-nums"
                        >
                          {`${item.sampleLatitude.toFixed(4)}, ${item.sampleLongitude.toFixed(4)}`}
                        </span>
                      ) : (
                        <StatusBadge
                          label={t('geography:badges.noCoordsPinRequired')}
                          tone="warning"
                        />
                      )}

                      {item.hasMixedCoordAvailability && (
                        <StatusBadge
                          label={t('geography:badges.mixedCoords')}
                          tone="warning"
                        />
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <StatusBadge
                      label={t('geography:badges.occurrencesValue', {
                        count: item.occurrenceCount,
                      })}
                      tone="warning"
                    />
                  </td>

                  <td className="px-4 py-3.5 text-[13px] text-ink-muted tabular-nums">
                    {formatSuggestionDate(item.lastSeenAtUtc)}
                  </td>

                  <td className="col-sticky-end">
                    {item.status === 'Pending' ? (
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onPromote(item)}
                          className="admin-btn-press inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-primary px-3 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                        >
                          <AppIcon name="plus" size="xs" />
                          <span>{t('geography:actions.promote')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onMerge(item)}
                          className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-[10px] border border-primary-border bg-primary-soft/60 px-3 text-[12.5px] font-bold text-primary-text hover:bg-primary-soft"
                        >
                          {t('geography:actions.merge')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onArchive(item)}
                          className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle bg-surface px-3 text-[12.5px] font-semibold text-ink-muted hover:border-line hover:text-ink"
                        >
                          {t('geography:actions.archive')}
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <StatusBadge
                          label={t(`geography:badges.suggestion${item.status}`)}
                          tone={statusTone}
                        />
                        {item.status === 'Archived' && onReopen && (
                          <button
                            type="button"
                            onClick={() => onReopen(item)}
                            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[10px] border border-primary-border bg-primary-soft/60 px-3 text-[12px] font-bold text-primary-text hover:bg-primary-soft"
                          >
                            <AppIcon name="refresh" size="xs" />
                            <span>{t('geography:actions.reopen')}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
