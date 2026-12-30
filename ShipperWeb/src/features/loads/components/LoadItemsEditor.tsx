import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { LocalDraftItemPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type {
  CargoItemTypeItem,
  PackagingUnitItem,
} from '../types/loads.types.ts';
import { createDefaultLoadItem } from '../utils/draftMappers.ts';
import {
  computeTotalItemsVolumeCbm,
  computeUnitVolumeCbm,
  getItemVolumeSummary,
  hasAnyDimensionInput,
} from '../utils/itemVolumeMath.ts';
import { SuggestCargoItemModal } from './SuggestCargoItemModal.tsx';

export interface LoadItemsEditorProps {
  items: LocalDraftItemPayload[];
  lang: 'ar' | 'en';
  isEditing: boolean;
  isCommercial: boolean;
  isItemizedWeight: boolean;
  primaryCargoCategoryId?: string | null;
  primaryCategoryLabel?: string;
  availableItemTypes?: CargoItemTypeItem[];
  packagingUnits: PackagingUnitItem[];
  maxItemsLimit: number;
  onUpdateItems: (
    updater: (prev: LocalDraftItemPayload[]) => LocalDraftItemPayload[],
  ) => void;
  onApplyComputedVolumeCbm?: (totalVolumeCbm: number) => void;
}

export function LoadItemsEditor({
  items,
  lang,
  isEditing,
  isCommercial,
  isItemizedWeight,
  primaryCargoCategoryId = null,
  primaryCategoryLabel = '',
  availableItemTypes = [],
  packagingUnits,
  maxItemsLimit,
  onUpdateItems,
  onApplyComputedVolumeCbm,
}: LoadItemsEditorProps) {
  const { t } = useTranslation('loads');
  const uid = useId();
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [expandedDimsKeys, setExpandedDimsKeys] = useState<Record<string, boolean>>({});
  const defaultUnitId = packagingUnits[0]?.packagingUnitId ?? null;
  const totalItemsVolumeCbm = computeTotalItemsVolumeCbm(items);

  const updateItemAt = (
    idx: number,
    patch: Partial<LocalDraftItemPayload>,
  ) => {
    onUpdateItems((prev) =>
      prev.map((row, rowIdx) => {
        if (rowIdx !== idx) return row;
        const next = { ...row, ...patch };
        const computedUnit = computeUnitVolumeCbm(
          next.lengthCm,
          next.widthCm,
          next.heightCm,
        );
        if (computedUnit !== null) {
          next.unitVolumeCbm = computedUnit;
        } else if (
          'lengthCm' in patch ||
          'widthCm' in patch ||
          'heightCm' in patch
        ) {
          next.unitVolumeCbm = null;
        }
        return next;
      }),
    );
  };

  return (
    <div
      data-validation-field="items"
      className="mt-5 border-t border-line-subtle pt-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AppIcon name="packageBox" size="sm" className="text-primary" />
          <h3 className="text-[14.5px] font-extrabold text-ink">
            {t('editor.cargo.itemsSectionTitle')}
          </h3>
          <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[12px] font-bold text-ink-muted tabular-nums">
            {items.length} / {maxItemsLimit}
          </span>
        </div>

        {isEditing && (
          <div className="flex flex-wrap items-center gap-2">
            {primaryCargoCategoryId && (
              <button
                type="button"
                onClick={() => setSuggestOpen(true)}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink-secondary hover:bg-surface-subtle"
              >
                <AppIcon name="plus" size="xs" />
                <span>{t('editor.cargo.suggestNewItemBtn')}</span>
              </button>
            )}
            {items.length < maxItemsLimit && (
              <button
                type="button"
                onClick={() =>
                  onUpdateItems((prev) => [
                    ...prev,
                    createDefaultLoadItem(prev.length + 1, defaultUnitId),
                  ])
                }
                className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary bg-primary-soft px-3 text-[13px] font-bold text-primary-text hover:bg-primary/15"
              >
                <AppIcon name="plus" size="xs" />
                <span>{t('editor.cargo.addItemBtn')}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-line bg-surface-subtle p-4 text-[13px] font-semibold text-ink-muted">
          {t('editor.cargo.itemsEmptyHint')}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const selectedPkg = packagingUnits.find(
              (u) => u.packagingUnitId === item.packagingUnitId,
            );
            const showCustomPkg = selectedPkg?.requiresCustomDescription ?? false;
            const totalItemKg =
              item.quantity && item.quantity > 0 && item.unitWeightKg && item.unitWeightKg > 0
                ? Number((item.quantity * item.unitWeightKg).toFixed(2))
                : null;

            const selectedItemType = item.cargoItemTypeId
              ? availableItemTypes.find(
                  (it) => it.cargoItemTypeId === item.cargoItemTypeId,
                ) ?? null
              : null;
            const advisoryNote = selectedItemType
              ? lang === 'en'
                ? selectedItemType.advisoryNotesEn ?? selectedItemType.advisoryNotesAr
                : selectedItemType.advisoryNotesAr ?? selectedItemType.advisoryNotesEn
              : null;
            const itemKey = `${item.itemOrder}-${idx}`;
            const volumeSummary = getItemVolumeSummary(item);
            const hasAnyDims = hasAnyDimensionInput(item);
            const showDimensions =
              Boolean(expandedDimsKeys[itemKey]) ||
              hasAnyDims ||
              volumeSummary.hasInvalidDimensions;

            return (
              <div
                key={itemKey}
                className="rounded-[12px] border border-line-subtle bg-surface-subtle p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-primary-soft px-2 text-[12px] font-extrabold text-primary-text tabular-nums">
                      #{idx + 1}
                    </span>
                    {totalItemKg !== null && (
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-bold text-ink-secondary tabular-nums">
                        {t('editor.cargo.itemTotalKgBadge', {
                          kg: totalItemKg.toLocaleString(),
                        })}
                      </span>
                    )}
                    {volumeSummary.unitVolumeCbm !== null && (
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-semibold text-ink-secondary tabular-nums">
                        {volumeSummary.totalVolumeCbm !== null && (item.quantity ?? 0) > 1 ? (
                          <>
                            <span className="font-bold">
                              {t('editor.cargo.itemTotalVolumeBadge', {
                                total: volumeSummary.totalVolumeCbm,
                              })}
                            </span>{' '}
                            <span className="text-[11px] font-medium text-ink-muted">
                              {t('editor.cargo.itemVolumeBreakdown', {
                                unit: volumeSummary.unitVolumeCbm,
                                qty: item.quantity,
                              })}
                            </span>
                          </>
                        ) : (
                          t('editor.cargo.itemUnitVolumeBadge', {
                            cbm: volumeSummary.unitVolumeCbm,
                          })
                        )}
                      </span>
                    )}
                  </div>

                  {isEditing && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateItems((prev) =>
                          prev
                            .filter((_, rIdx) => rIdx !== idx)
                            .map((r, orderIdx) => ({
                              ...r,
                              itemOrder: orderIdx + 1,
                            })),
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] px-2.5 py-1 text-[12px] font-bold text-danger-strong hover:bg-danger-subtle"
                    >
                      <AppIcon name="close" size="xs" />
                      <span>{t('editor.cargo.removeItemBtn')}</span>
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-12">
                  {primaryCargoCategoryId && availableItemTypes.length > 0 && (
                    <div className="sm:col-span-12">
                      <label
                        htmlFor={`${uid}-item-type-${idx}`}
                        className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                      >
                        {t('editor.cargo.itemTypeLabel')}
                      </label>
                      <SearchableSelect
                        id={`${uid}-item-type-${idx}`}
                        disabled={!isEditing}
                        value={item.cargoItemTypeId ?? ''}
                        onValueChange={(val) =>
                          updateItemAt(idx, {
                            cargoItemTypeId: val || null,
                          })
                        }
                        items={[
                          {
                            value: '',
                            label: t('editor.cargo.itemTypeOtherOption'),
                          },
                          ...availableItemTypes.map((it) => ({
                            value: it.cargoItemTypeId,
                            label: lang === 'en' ? it.nameEn : it.nameAr,
                            keywords: [it.hsCodePrefix, ...(it.aliases ?? [])]
                              .filter(Boolean)
                              .join(' ') || undefined,
                          })),
                        ]}
                        className="shipper-input px-3 text-[13.5px]"
                      />
                      {advisoryNote && (
                        <div className="mt-2 flex items-start gap-2 rounded-[10px] border border-primary/20 bg-primary-soft/60 px-3 py-2 text-[12px] font-semibold text-primary-text">
                          <AppIcon name="info" size="xs" className="mt-0.5 shrink-0" />
                          <span>{advisoryNote}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="sm:col-span-5">
                    <label
                      htmlFor={`${uid}-item-desc-${idx}`}
                      className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                    >
                      {t('editor.cargo.itemDescription')}
                    </label>
                    <input
                      id={`${uid}-item-desc-${idx}`}
                      type="text"
                      disabled={!isEditing}
                      placeholder={t('editor.cargo.itemDescriptionPlaceholder')}
                      value={item.itemDescription ?? ''}
                      onChange={(e) =>
                        updateItemAt(idx, {
                          itemDescription: e.target.value || null,
                        })
                      }
                      className="shipper-input px-3 text-[13.5px]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`${uid}-item-qty-${idx}`}
                      className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                    >
                      {t('editor.cargo.itemQuantity')}
                    </label>
                    <input
                      id={`${uid}-item-qty-${idx}`}
                      type="number"
                      min="0"
                      step="any"
                      dir="ltr"
                      disabled={!isEditing}
                      value={item.quantity ?? ''}
                      onChange={(e) =>
                        updateItemAt(idx, {
                          quantity:
                            e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="shipper-input px-3 text-[13.5px] tabular-nums"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor={`${uid}-item-pkg-${idx}`}
                      className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                    >
                      {t('editor.cargo.itemPackagingUnit')}
                    </label>
                    <SearchableSelect
                      id={`${uid}-item-pkg-${idx}`}
                      disabled={!isEditing}
                      value={item.packagingUnitId ?? ''}
                      onValueChange={(selectedValue) => {
                        const nextId = selectedValue || null;
                        const nextPkg = packagingUnits.find(
                          (u) => u.packagingUnitId === nextId,
                        );
                        updateItemAt(idx, {
                          packagingUnitId: nextId,
                          customPackagingUnitName: nextPkg?.requiresCustomDescription
                            ? item.customPackagingUnitName
                            : null,
                        });
                      }}
                      className="shipper-input px-3 text-[13.5px]"
                    >
                      <option value="">{t('editor.cargo.selectPackagingUnit')}</option>
                      {packagingUnits.map((u) => (
                        <option key={u.packagingUnitId} value={u.packagingUnitId}>
                          {lang === 'en' ? u.nameEn : u.nameAr}
                        </option>
                      ))}
                    </SearchableSelect>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`${uid}-item-weight-${idx}`}
                      className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                    >
                      {isItemizedWeight
                        ? t('editor.cargo.itemUnitWeightRequired')
                        : t('editor.cargo.itemUnitWeightOptional')}
                    </label>
                    <input
                      id={`${uid}-item-weight-${idx}`}
                      type="number"
                      min="0"
                      step="any"
                      dir="ltr"
                      disabled={!isEditing}
                      value={item.unitWeightKg ?? ''}
                      onChange={(e) =>
                        updateItemAt(idx, {
                          unitWeightKg:
                            e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="shipper-input px-3 text-[13.5px] tabular-nums"
                    />
                  </div>

                  {showCustomPkg && (
                    <div className="sm:col-span-6">
                      <label
                        htmlFor={`${uid}-item-custom-pkg-${idx}`}
                        className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                      >
                        {t('editor.cargo.customPackagingName')}
                      </label>
                      <input
                        id={`${uid}-item-custom-pkg-${idx}`}
                        type="text"
                        disabled={!isEditing}
                        value={item.customPackagingUnitName ?? ''}
                        onChange={(e) =>
                          updateItemAt(idx, {
                            customPackagingUnitName: e.target.value || null,
                          })
                        }
                        className="shipper-input px-3 text-[13.5px]"
                      />
                    </div>
                  )}

                  {isCommercial && (
                    <div className="sm:col-span-12 space-y-2.5 border-t border-line-subtle/70 pt-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-secondary">
                          <input
                            type="checkbox"
                            disabled={!isEditing}
                            checked={item.isStackable}
                            onChange={(e) =>
                              updateItemAt(idx, { isStackable: e.target.checked })
                            }
                            className="h-4 w-4 accent-primary"
                          />
                          <span>{t('editor.cargo.isStackable')}</span>
                        </label>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDimsKeys((prev) => ({
                              ...prev,
                              [itemKey]: !showDimensions,
                            }))
                          }
                          aria-expanded={showDimensions}
                          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12px] font-bold text-ink-secondary hover:bg-surface-subtle"
                        >
                          <AppIcon
                            name="chevronDown"
                            size="xs"
                            className={`transition-transform ${showDimensions ? 'rotate-180' : ''}`}
                          />
                          <span>{t('editor.cargo.dimensionsToggle')}</span>
                        </button>
                      </div>

                      {showDimensions && (
                        <div className="rounded-[10px] border border-line-subtle bg-surface p-3 space-y-2">
                          <p className="text-[12px] font-medium text-ink-muted">
                            {t('editor.cargo.dimensionsHint')}
                          </p>
                          <div className="grid gap-3 sm:grid-cols-3">
                            <div>
                              <label
                                htmlFor={`${uid}-item-len-${idx}`}
                                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                              >
                                {t('editor.cargo.lengthCm')}
                              </label>
                              <input
                                id={`${uid}-item-len-${idx}`}
                                data-validation-field={`item-${idx}-dimensions`}
                                type="number"
                                min="0"
                                step="any"
                                dir="ltr"
                                disabled={!isEditing}
                                value={item.lengthCm ?? ''}
                                onChange={(e) =>
                                  updateItemAt(idx, {
                                    lengthCm:
                                      e.target.value === '' ? null : Number(e.target.value),
                                  })
                                }
                                className="shipper-input px-2.5 text-[13px] tabular-nums"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`${uid}-item-wid-${idx}`}
                                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                              >
                                {t('editor.cargo.widthCm')}
                              </label>
                              <input
                                id={`${uid}-item-wid-${idx}`}
                                type="number"
                                min="0"
                                step="any"
                                dir="ltr"
                                disabled={!isEditing}
                                value={item.widthCm ?? ''}
                                onChange={(e) =>
                                  updateItemAt(idx, {
                                    widthCm:
                                      e.target.value === '' ? null : Number(e.target.value),
                                  })
                                }
                                className="shipper-input px-2.5 text-[13px] tabular-nums"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`${uid}-item-hei-${idx}`}
                                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                              >
                                {t('editor.cargo.heightCm')}
                              </label>
                              <input
                                id={`${uid}-item-hei-${idx}`}
                                type="number"
                                min="0"
                                step="any"
                                dir="ltr"
                                disabled={!isEditing}
                                value={item.heightCm ?? ''}
                                onChange={(e) =>
                                  updateItemAt(idx, {
                                    heightCm:
                                      e.target.value === '' ? null : Number(e.target.value),
                                  })
                                }
                                className="shipper-input px-2.5 text-[13px] tabular-nums"
                              />
                            </div>
                          </div>
                          {volumeSummary.hasInvalidDimensions && (
                            <p role="alert" className="text-[12px] font-semibold text-danger-strong">
                              {t('editor.cargo.dimensionsIncompleteError')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isCommercial && totalItemsVolumeCbm !== null && totalItemsVolumeCbm > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-primary-border bg-primary-soft px-3.5 py-2.5 text-[12.5px]">
          <span className="font-bold text-primary-text tabular-nums">
            {t('editor.cargo.totalItemsVolumeSummary', { total: totalItemsVolumeCbm })}
          </span>
          {isEditing && onApplyComputedVolumeCbm && (
            <button
              type="button"
              onClick={() => onApplyComputedVolumeCbm(totalItemsVolumeCbm)}
              className="shipper-btn-press inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[8px] border border-primary bg-surface px-3 text-[12px] font-bold text-primary-text hover:bg-primary/10"
            >
              <span>{t('editor.cargo.applyComputedVolumeBtn')}</span>
            </button>
          )}
        </div>
      )}

      <SuggestCargoItemModal
        open={suggestOpen && Boolean(primaryCargoCategoryId)}
        cargoCategoryId={primaryCargoCategoryId ?? ''}
        categoryLabel={primaryCategoryLabel}
        onClose={() => setSuggestOpen(false)}
      />
    </div>
  );
}
