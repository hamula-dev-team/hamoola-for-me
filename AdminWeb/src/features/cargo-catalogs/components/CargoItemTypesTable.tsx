import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  type CargoCategoryDto,
  type CargoItemTypeDto,
  resolveCatalogAppIcon,
} from '../types/cargoCatalogs.types.ts';

export interface CargoItemTypesTableProps {
  categories: CargoCategoryDto[];
  selectedCategoryId: string;
  items: CargoItemTypeDto[];
  allItems: CargoItemTypeDto[];
  loading: boolean;
  onSelectCategory: (categoryId: string) => void;
  onEdit: (item: CargoItemTypeDto) => void;
  onToggleActive: (item: CargoItemTypeDto) => void;
  onAddNew: () => void;
}

/**
 * Master-Detail workspace for managing sub-level CargoItemTypes under top-level CargoCategories.
 * Renders a 280px category rail on desktop (RTL-aware) that collapses into a select bar on mobile.
 */
export function CargoItemTypesTable({
  categories,
  selectedCategoryId,
  items,
  allItems,
  loading,
  onSelectCategory,
  onEdit,
  onToggleActive,
  onAddNew,
}: CargoItemTypesTableProps) {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isEn = i18n.language.startsWith('en');
  const selectableCategories = categories.filter(
    (c) => !c.requiresCustomDescription,
  );
  const categoryMap = new Map(categories.map((c) => [c.cargoCategoryId, c]));

  const countFor = (catId: string) => {
    const list = allItems.filter((i) => i.cargoCategoryId === catId);
    return { active: list.filter((i) => i.isActive).length, total: list.length };
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      {/* Mobile Category Selector */}
      <div className="lg:hidden">
        <SearchableSelect
          aria-label={t('catalogs:fields.parentCategory')}
          value={selectedCategoryId}
          onValueChange={onSelectCategory}
          items={[
            {
              value: 'all',
              label: `${t('catalogs:filters.all')} (${allItems.length})`,
            },
            ...selectableCategories.map((c) => {
              const cnt = countFor(c.cargoCategoryId);
              return {
                value: c.cargoCategoryId,
                label: `${isEn ? c.nameEn : c.nameAr} (${cnt.active}/${cnt.total})`,
                keywords: c.code,
              };
            }),
          ]}
          className="admin-input w-full px-3 text-[13.5px]"
        />
      </div>

      {/* Desktop Master Category Rail */}
      <aside className="hidden rounded-[16px] border border-line-subtle bg-surface p-2.5 lg:block">
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`mb-1.5 flex w-full cursor-pointer items-center justify-between rounded-[12px] px-3 py-2.5 text-start text-[13.5px] font-bold transition-colors ${
            selectedCategoryId === 'all'
              ? 'bg-primary-soft text-primary-text'
              : 'text-ink-secondary hover:bg-surface-subtle'
          }`}
        >
          <span>{t('catalogs:filters.all')}</span>
          <span className="rounded-full bg-surface px-2 py-0.5 text-[11.5px] font-extrabold tabular-nums">
            {allItems.length}
          </span>
        </button>

        <div className="space-y-1">
          {selectableCategories.map((cat) => {
            const cnt = countFor(cat.cargoCategoryId);
            const active = selectedCategoryId === cat.cargoCategoryId;
            const closedAll =
              !cat.visibleToIndividualShipper &&
              cat.visibleToCommercialShipper === false;
            return (
              <button
                key={cat.cargoCategoryId}
                type="button"
                onClick={() => onSelectCategory(cat.cargoCategoryId)}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-start transition-colors ${
                  active
                    ? 'bg-primary-soft text-primary-text'
                    : 'text-ink hover:bg-surface-subtle'
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-surface-subtle text-ink-secondary">
                  <AppIcon name={resolveCatalogAppIcon(cat.iconKey)} size="sm" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-extrabold">
                    {isEn ? cat.nameEn : cat.nameAr}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                    <span dir="ltr" className="font-mono">
                      {cat.code}
                    </span>
                    {closedAll && (
                      <span className="rounded bg-warning-soft px-1 text-warning">
                        {t('catalogs:badges.closedAudience')}
                      </span>
                    )}
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-extrabold text-ink-secondary tabular-nums">
                  {cnt.active}/{cnt.total}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Detail Items Table */}
      <div className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        {loading ? (
          <div className="space-y-2 p-5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-11 animate-pulse rounded-[10px] bg-surface-subtle"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon="layers"
            title={t('catalogs:empty.noItemsTitle')}
            description={t('catalogs:empty.noItemsDescription')}
            actionLabel={t('catalogs:addButtons.itemTypes')}
            onAction={onAddNew}
          />
        ) : (
          <div className="admin-table-shell">
            <table className="admin-data-table w-full min-w-[760px]">
              <thead>
                <tr>
                  <th scope="col" className="col-start">{t('catalogs:columns.name')}</th>
                  <th scope="col">{t('catalogs:columns.parentCategory')}</th>
                  <th scope="col">{t('catalogs:columns.hsCode')}</th>
                  <th scope="col">{t('catalogs:columns.visibility')}</th>
                  <th scope="col">{t('catalogs:columns.restrictions')}</th>
                  <th scope="col">{t('catalogs:columns.status')}</th>
                  <th scope="col" className="col-sticky-end">{t('catalogs:columns.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const cat = categoryMap.get(item.cargoCategoryId);
                  const advisory = isEn ? item.advisoryNotesEn : item.advisoryNotesAr;
                  return (
                    <tr key={item.cargoItemTypeId}>
                      <td className="col-start">
                        <div className="font-extrabold text-ink">
                          {isEn ? item.nameEn : item.nameAr}
                        </div>
                        <div
                          dir="ltr"
                          className="font-mono text-[11.5px] font-semibold text-ink-muted"
                        >
                          {item.code}
                        </div>
                        {advisory && (
                          <div
                            title={advisory}
                            className="mt-0.5 max-w-[260px] truncate text-[11.5px] font-medium text-ink-secondary"
                          >
                            {advisory}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="text-[12.5px] font-bold text-ink-secondary">
                          {cat ? (isEn ? cat.nameEn : cat.nameAr) : '—'}
                        </span>
                      </td>
                      <td>
                        {item.hsCodePrefix ? (
                          <span
                            dir="ltr"
                            className="inline-block rounded-md bg-surface-subtle px-2 py-0.5 font-mono text-[12px] font-bold text-ink-secondary"
                          >
                            HS {item.hsCodePrefix}
                          </span>
                        ) : (
                          <span className="text-ink-faint">—</span>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {item.visibleToIndividualShipper && (
                            <StatusBadge
                              label={t('catalogs:badges.audienceIndividual')}
                              tone="success"
                            />
                          )}
                          {item.visibleToCommercialShipper && (
                            <StatusBadge
                              label={t('catalogs:badges.audienceCommercial')}
                              tone="info"
                            />
                          )}
                          {!item.visibleToIndividualShipper &&
                            !item.visibleToCommercialShipper && (
                              <StatusBadge
                                label={t('catalogs:badges.closedAudience')}
                                tone="warning"
                              />
                            )}
                        </div>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {item.isRestrictedOrHazardous && (
                            <span title={t('catalogs:badges.hazardousTip')}>
                              <StatusBadge
                                label={t('catalogs:badges.hazardous')}
                                tone="warning"
                                showDot
                              />
                            </span>
                          )}
                          {item.requiresSpecialHandlingNotice && (
                            <span title={t('catalogs:badges.specialHandlingTip')}>
                              <StatusBadge
                                label={t('catalogs:badges.specialHandling')}
                                tone="info"
                              />
                            </span>
                          )}
                          {!item.isRestrictedOrHazardous &&
                            !item.requiresSpecialHandlingNotice && (
                              <span
                                title={t('catalogs:badges.noRestrictionsTip')}
                                className="cursor-help text-ink-faint"
                              >
                                —
                              </span>
                            )}
                        </div>
                      </td>
                      <td>
                        <StatusBadge
                          label={
                            item.isActive
                              ? t('catalogs:badges.active')
                              : t('catalogs:badges.inactive')
                          }
                          tone={item.isActive ? 'success' : 'neutral'}
                        />
                      </td>
                      <td className="col-sticky-end">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            className="cursor-pointer rounded-[8px] border border-line px-2.5 py-1 text-[12px] font-bold text-ink hover:bg-surface-subtle"
                          >
                            {t('common:actions.edit')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleActive(item)}
                            className="cursor-pointer rounded-[8px] border border-line px-2.5 py-1 text-[12px] font-bold text-ink-secondary hover:bg-surface-subtle"
                          >
                            {item.isActive
                              ? t('common:actions.deactivate')
                              : t('common:actions.activate')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
