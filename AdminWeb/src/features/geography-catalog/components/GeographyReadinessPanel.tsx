import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { TableToolbar } from '../../../shared/components/ui/TableToolbar.tsx';
import { useTablePreferences } from '../../../shared/hooks/useTablePreferences.ts';
import type { CountryDto, GeographyCoverageSummaryDto } from '../types/geography.types.ts';
import { NationalFlagBadge } from './NationalFlagBadge.tsx';

export interface GeographyReadinessPanelProps {
  summary: GeographyCoverageSummaryDto | null;
  countries: CountryDto[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onOpenMapsCenter?: () => void;
  onInspectNeedsReview: (countryId: string) => void;
  onActivateCountryMarket: (countryId: string) => void;
  onOpenCountryDirectory: (countryId: string) => void;
}

/**
 * Operational Coverage & Readiness dashboard oriented around daily catalog health:
 * market visibility, verified settlements/hubs, boundary readiness, and one-click gap resolution.
 * Technical boundary fetch/license logs live separately inside Advanced Geographic Tools.
 */
export function GeographyReadinessPanel({
  summary,
  loading,
  onRefresh,
  onOpenMapsCenter,
  onInspectNeedsReview,
  onActivateCountryMarket,
  onOpenCountryDirectory,
}: GeographyReadinessPanelProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const { currentStaff } = useAdminStore();
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const tablePrefs = useTablePreferences('geography-readiness');
  const isEn = i18n.language.startsWith('en');

  if (loading && !summary) {
    return (
      <div className="admin-surface-card rounded-[16px] border border-line-subtle bg-surface p-5">
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-[12px] bg-line-subtle" />
          ))}
        </div>
      </div>
    );
  }

  if (!summary) {
    return (
      <EmptyState
        icon="layers"
        title={t('geography:empty.noBackendTitle')}
        description={t('geography:empty.noBackendDescription')}
        actionLabel={t('common:actions.refresh')}
        onAction={() => void onRefresh()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="border-b border-line-subtle px-5 py-4">
          <div className="flex items-center gap-2.5">
            <AppIcon name="shieldCheck" size="md" className="text-primary-text" />
            <h2 className="text-[16px] font-bold text-ink">
              {t('geography:readiness.countriesTitle')}
            </h2>
          </div>
          <p className="mt-1 text-[12.5px] text-ink-muted">
            {t('geography:readiness.countriesSubtitle')}
          </p>
        </div>
        <TableToolbar
          density={tablePrefs.density}
          onChangeDensity={tablePrefs.setDensity}
          totalCount={summary.countries.length}
        />

        <div className="admin-table-shell max-h-[65vh]">
          <table className="admin-data-table min-w-[780px]">
            <thead>
              <tr>
                <th scope="col" className="col-start">{t('geography:columns.country')}</th>
                <th scope="col">{t('geography:readiness.marketCol')}</th>
                <th scope="col">{t('geography:readiness.verifiedCol')}</th>
                <th scope="col">{t('geography:readiness.boundaryCol')}</th>
                <th scope="col">{t('geography:readiness.reviewCol')}</th>
                <th scope="col" className="col-sticky-end">{t('geography:readiness.actionCol')}</th>
              </tr>
            </thead>
            <tbody>
              {summary.countries.map((row) => {
                const name = isEn ? row.nameEn : row.nameAr;
                const isMarketReady = row.verifiedCitiesCount > 0;
                return (
                  <tr key={row.countryId}>
                    <td className="col-start">
                      <div className="flex items-center gap-2.5">
                        <NationalFlagBadge isoAlpha2={row.isoAlpha2} />
                        <span className="font-bold text-ink">{name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={
                          isMarketReady
                            ? t('geography:readiness.marketReady')
                            : t('geography:readiness.marketHidden')
                        }
                        tone={isMarketReady ? 'success' : 'warning'}
                        showDot
                      />
                    </td>
                    <td className="px-4 py-3.5 text-[13px] font-medium text-ink-body tabular-nums">
                      {t('geography:readiness.verifiedSummary', {
                        cities: row.verifiedCitiesCount,
                        districts: row.verifiedDistrictsCount,
                        hubs: row.verifiedHubsCount,
                      })}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge
                          label={t(`geography:readiness.quality${row.boundaryQuality}`)}
                          tone={
                            row.boundaryQuality === 'Exact'
                              ? 'success'
                              : row.boundaryQuality === 'Approximate'
                                ? 'warning'
                                : 'neutral'
                          }
                        />
                        <span className="text-[11.5px] text-ink-muted tabular-nums">
                          {t('geography:readiness.boundedRatio', {
                            bounded: row.regionsWithBoundaryCount,
                          })}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={String(row.needsReviewTotalCount)}
                        tone={row.needsReviewTotalCount > 0 ? 'warning' : 'success'}
                      />
                    </td>
                    <td className="col-sticky-end">
                      {row.needsReviewTotalCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => onInspectNeedsReview(row.countryId)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-warning-border bg-notice-soft px-3 text-[12px] font-bold text-notice-strong hover:opacity-90"
                        >
                          <AppIcon name="alertTriangle" size="xs" />
                          <span>
                            {t('geography:readiness.actionFixReview', {
                              count: row.needsReviewTotalCount,
                            })}
                          </span>
                        </button>
                      ) : !isMarketReady ? (
                        <button
                          type="button"
                          onClick={() => onActivateCountryMarket(row.countryId)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft/60 px-3 text-[12px] font-bold text-primary-text hover:bg-primary-soft"
                        >
                          <AppIcon name="plus" size="xs" />
                          <span>{t('geography:readiness.actionAddCities')}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenCountryDirectory(row.countryId)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12px] font-bold text-ink hover:border-primary hover:text-primary-text"
                        >
                          <span>{t('geography:readiness.actionOpenDirectory')}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {onOpenMapsCenter && isSuperAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle px-4 py-3.5">
          <div className="space-y-0.5">
            <p className="text-[13px] font-bold text-ink">
              {t('geography:readiness.advancedCardTitle')}
            </p>
            <p className="text-[12px] text-ink-muted">
              {t('geography:readiness.advancedAdminNote')}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenMapsCenter}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink transition-colors hover:border-primary hover:text-primary-text"
          >
            <AppIcon name="globe" size="xs" />
            <span>{t('geography:readiness.openMapsCenterBtn')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
