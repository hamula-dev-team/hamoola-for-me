import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type { CustomLocationSuggestionDto } from '../types/geography.types.ts';

export interface CustomLocationSuggestionsTableProps {
  rows: CustomLocationSuggestionDto[];
  loading: boolean;
  hasActiveFilters: boolean;
  onPromote: (item: CustomLocationSuggestionDto) => void;
  onArchive: (item: CustomLocationSuggestionDto) => void;
  onResetFilters: () => void;
}

/** Tab 2 promotion queue ranking shipper manual OTHER location entries by frequency. */
export function CustomLocationSuggestionsTable({
  rows,
  loading,
  hasActiveFilters,
  onPromote,
  onArchive,
  onResetFilters,
}: CustomLocationSuggestionsTableProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const isEn = i18n.language.startsWith('en');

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

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line-subtle bg-surface-subtle text-[12.5px] font-semibold text-ink-muted">
              <th className="px-4 py-3 text-start">
                {t('geography:columns.customName')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('geography:columns.suggestedLevel')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('geography:columns.parentScope')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('geography:columns.occurrences')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('geography:columns.lastSeen')}
              </th>
              <th className="px-4 py-3 text-end">
                {t('geography:columns.actions')}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-line-subtle text-[14px]">
            {rows.map((item) => {
              const countryName = isEn
                ? item.countryNameEn
                : item.countryNameAr;
              const regionName = isEn ? item.regionNameEn : item.regionNameAr;
              const cityName = isEn ? item.cityNameEn : item.cityNameAr;
              const parentPath = cityName
                ? `${countryName} / ${regionName} / ${cityName}`
                : `${countryName} / ${regionName}`;

              return (
                <tr
                  key={item.suggestionId}
                  className="transition-colors hover:bg-surface-subtle"
                >
                  <td className="px-4 py-3.5 font-bold text-ink">
                    {item.enteredName}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge
                      label={
                        item.targetLevel === 'City'
                          ? t('geography:badges.cityBadge')
                          : t('geography:badges.districtBadge')
                      }
                      tone={item.targetLevel === 'City' ? 'info' : 'neutral'}
                    />
                  </td>
                  <td className="px-4 py-3.5 text-[13.5px] text-ink-secondary">
                    {parentPath}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge
                      label={t('geography:badges.occurrencesValue', {
                        count: item.occurrenceCount,
                      })}
                      tone="warning"
                    />
                  </td>
                  <td
                    dir="ltr"
                    className="px-4 py-3.5 text-[13px] text-ink-muted tabular-nums"
                  >
                    {new Date(item.lastSeenAtUtc).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3.5 text-end">
                    <div className="inline-flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onPromote(item)}
                        className="admin-btn-press inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
                      >
                        <AppIcon name="plus" size="xs" />
                        <span>{t('geography:actions.promote')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onArchive(item)}
                        className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle bg-surface px-3 text-[12.5px] font-semibold text-ink-muted hover:border-line hover:text-ink"
                      >
                        {t('geography:actions.archive')}
                      </button>
                    </div>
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
