import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LocalDraftPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type {
  CargoCategoryItem,
  CargoItemTypeItem,
  MeasurementUnitItem,
  PackagingUnitItem,
} from '../types/loads.types.ts';
import { LoadItemsEditor } from './LoadItemsEditor.tsx';

export interface CargoWeightStepProps {
  payload: LocalDraftPayload;
  lang: 'ar' | 'en';
  isEditing: boolean;
  isCommercial: boolean;
  cargoCategories: CargoCategoryItem[];
  cargoItemTypes?: CargoItemTypeItem[];
  weightUnits: MeasurementUnitItem[];
  packagingUnits: PackagingUnitItem[];
  maxItemsLimit: number;
  onUpdatePayload: (updater: (prev: LocalDraftPayload) => LocalDraftPayload) => void;
}

export function CargoWeightStep({
  payload,
  lang,
  isEditing,
  isCommercial,
  cargoCategories,
  cargoItemTypes = [],
  weightUnits,
  packagingUnits,
  maxItemsLimit,
  onUpdatePayload,
}: CargoWeightStepProps) {
  const { t } = useTranslation('loads');
  const uid = useId();
  const [clearedItemsNotice, setClearedItemsNotice] = useState(false);
  const selectedCategory =
    cargoCategories.find((c) => c.cargoCategoryId === payload.primaryCargoCategoryId) ?? null;
  const availableItemTypes = payload.primaryCargoCategoryId
    ? cargoItemTypes.filter(
        (it) =>
          it.isActive && it.cargoCategoryId === payload.primaryCargoCategoryId,
      )
    : [];
  const isItemizedMode = payload.weightInputMode === 'ItemizedWeightRequired';
  const items = payload.items ?? [];
  const itemizedWeightKg = items.reduce((acc, item) => {
    if (item.quantity && item.quantity > 0 && item.unitWeightKg && item.unitWeightKg > 0) {
      return acc + item.quantity * item.unitWeightKg;
    }
    return acc;
  }, 0);

  const selectedUnit =
    weightUnits.find((u) => u.unitId === payload.preferredWeightUnitId) ??
    weightUnits[0] ??
    null;
  const conversionFactor = selectedUnit?.conversionFactorToBase ?? 1;
  const showEquivalentHint =
    conversionFactor !== 1 &&
    payload.estimatedTotalWeightKg !== null &&
    payload.estimatedTotalWeightKg > 0;

  return (
    <section className="shipper-surface-card rounded-[16px] border border-line-subtle bg-surface p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${uid}-category`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.cargo.categoryLabel')}
            <span className="ms-0.5 text-danger-strong" aria-hidden="true">
              *
            </span>
          </label>
          <SearchableSelect
            id={`${uid}-category`}
            name="primaryCargoCategoryId"
            data-validation-field="primaryCargoCategoryId"
            aria-required="true"
            disabled={!isEditing}
            value={payload.primaryCargoCategoryId ?? ''}
            onValueChange={(selectedValue) => {
              const nextCatId = selectedValue || null;
              const allowedIds = new Set(
                cargoItemTypes
                  .filter((it) => it.cargoCategoryId === nextCatId)
                  .map((it) => it.cargoItemTypeId),
              );
              const hadMismatch = (payload.items ?? []).some(
                (item) => item.cargoItemTypeId && !allowedIds.has(item.cargoItemTypeId),
              );
              setClearedItemsNotice(hadMismatch);
              onUpdatePayload((prev) => ({
                ...prev,
                primaryCargoCategoryId: nextCatId,
                items: (prev.items ?? []).map((item) =>
                  item.cargoItemTypeId && !allowedIds.has(item.cargoItemTypeId)
                    ? { ...item, cargoItemTypeId: null }
                    : item,
                ),
              }));
            }}
            className="shipper-input px-3 text-[14px]"
          >
            <option value="">{t('editor.cargo.selectCategory')}</option>
            {cargoCategories.map((c) => (
              <option key={c.cargoCategoryId} value={c.cargoCategoryId}>
                {lang === 'en' ? c.nameEn : c.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>

        <div>
          <label
            htmlFor={`${uid}-custom-cargo`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.cargo.customCargoLabel')}
          </label>
          <input
            id={`${uid}-custom-cargo`}
            type="text"
            disabled={!isEditing}
            value={payload.customCargoCategoryName ?? ''}
            onChange={(e) =>
              onUpdatePayload((prev) => ({
                ...prev,
                customCargoCategoryName: e.target.value || null,
              }))
            }
            className="shipper-input px-3 text-[14px]"
          />
        </div>

        <div>
          <label
            htmlFor={`${uid}-weight-mode`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.cargo.weightMode')}
          </label>
          <SearchableSelect
            id={`${uid}-weight-mode`}
            disabled={!isEditing}
            value={payload.weightInputMode}
            onValueChange={(selectedValue) => {
              const mode = selectedValue as
                | 'EstimatedTotalWeightAllowed'
                | 'ItemizedWeightRequired';
              onUpdatePayload((prev) => ({
                ...prev,
                weightInputMode: mode,
                enteredWeightValue: mode === 'ItemizedWeightRequired' ? null : prev.enteredWeightValue,
                estimatedTotalWeightKg:
                  mode === 'ItemizedWeightRequired'
                    ? itemizedWeightKg > 0
                      ? Number(itemizedWeightKg.toFixed(2))
                      : null
                    : prev.estimatedTotalWeightKg,
              }));
            }}
            className="shipper-input px-3 text-[14px]"
          >
            <option value="EstimatedTotalWeightAllowed">
              {t('editor.cargo.weightModeTotal')}
            </option>
            <option value="ItemizedWeightRequired">
              {t('editor.cargo.weightModeItemized')}
            </option>
          </SearchableSelect>
        </div>

        {isItemizedMode ? (
          <div className="sm:col-span-2 rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-[13px] font-semibold text-ink-secondary">
            {itemizedWeightKg > 0
              ? t('editor.cargo.itemizedDerivedTotal', {
                  kg: Number(itemizedWeightKg.toFixed(2)).toLocaleString(),
                })
              : t('editor.cargo.itemizedPendingHint')}
          </div>
        ) : (
          <>
        <div>
          <label
            htmlFor={`${uid}-weight`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.cargo.weightValue')}
            <span className="ms-0.5 text-danger-strong" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id={`${uid}-weight`}
            name="estimatedTotalWeightKg"
            data-validation-field="estimatedTotalWeightKg"
            aria-required="true"
            type="number"
            step="any"
            min="0"
            dir={
              lang === 'ar' &&
              (payload.enteredWeightValue ?? payload.estimatedTotalWeightKg) === null
                ? 'rtl'
                : 'ltr'
            }
            disabled={!isEditing}
            placeholder={t('editor.cargo.weightPlaceholder')}
            value={payload.enteredWeightValue ?? payload.estimatedTotalWeightKg ?? ''}
            onChange={(e) => {
              const num = e.target.value === '' ? null : Number(e.target.value);
              onUpdatePayload((prev) => ({
                ...prev,
                enteredWeightValue: num,
                estimatedTotalWeightKg:
                  num !== null
                    ? Number((num * conversionFactor).toFixed(2))
                    : null,
              }));
            }}
            className="shipper-input px-3 text-[14px] tabular-nums"
          />
          {showEquivalentHint && (
            <p className="mt-1 text-[12px] font-semibold text-ink-muted">
              {t('editor.cargo.equivalentKg', {
                kg: payload.estimatedTotalWeightKg?.toLocaleString(),
              })}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${uid}-unit`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.cargo.weightUnit')}
          </label>
          <SearchableSelect
            emptyPrompt={t('loads:editor.selection.unit')}
            id={`${uid}-unit`}
            disabled={!isEditing}
            value={payload.preferredWeightUnitId ?? ''}
            onValueChange={(selectedValue) => {
              const nextUnit = weightUnits.find(
                (u) => u.unitId === selectedValue,
              );
              const nextFactor = nextUnit?.conversionFactorToBase ?? 1;
              onUpdatePayload((prev) => {
                const rawVal = prev.enteredWeightValue;
                return {
                  ...prev,
                  preferredWeightUnitId: selectedValue || null,
                  estimatedTotalWeightKg:
                    rawVal !== null
                      ? Number((rawVal * nextFactor).toFixed(2))
                      : prev.estimatedTotalWeightKg,
                };
              });
            }}
            className="shipper-input px-3 text-[14px]"
          >
            <option value="">{t('common:select.clearSelection')}</option>
            {weightUnits.map((u) => (
              <option key={u.unitId} value={u.unitId}>
                {lang === 'en' ? u.nameEn : u.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>
          </>
        )}

        {isCommercial && (
          <>
            <div>
              <label
                htmlFor={`${uid}-cbm`}
                className="mb-1 block text-[13px] font-bold text-ink-secondary"
              >
                {t('editor.cargo.estimatedVolumeCbm')}
              </label>
              <input
                id={`${uid}-cbm`}
                type="number"
                step="any"
                min="0"
                dir="ltr"
                disabled={!isEditing}
                value={payload.estimatedTotalVolumeCbm ?? ''}
                onChange={(e) =>
                  onUpdatePayload((prev) => ({
                    ...prev,
                    estimatedTotalVolumeCbm:
                      e.target.value === '' ? null : Number(e.target.value),
                  }))
                }
                className="shipper-input px-3 text-[14px] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor={`${uid}-shipper-ref`}
                className="mb-1 block text-[13px] font-bold text-ink-secondary"
              >
                {t('editor.cargo.shipperRef')}
              </label>
              <input
                id={`${uid}-shipper-ref`}
                type="text"
                disabled={!isEditing}
                placeholder={t('editor.cargo.shipperRefPlaceholder')}
                value={payload.shipperReferenceNumber ?? ''}
                onChange={(e) =>
                  onUpdatePayload((prev) => ({
                    ...prev,
                    shipperReferenceNumber: e.target.value || null,
                  }))
                }
                className="shipper-input px-3 text-[14px]"
              />
            </div>
          </>
        )}
      </div>

      {clearedItemsNotice && (
        <div
          role="status"
          className="mt-3 rounded-[10px] border border-warning/30 bg-warning-soft px-3 py-2 text-[12.5px] font-bold text-warning"
        >
          {t('editor.cargo.categoryChangedClearedItems')}
        </div>
      )}

      <LoadItemsEditor
        items={items}
        lang={lang}
        isEditing={isEditing}
        isCommercial={isCommercial}
        isItemizedWeight={isItemizedMode}
        primaryCargoCategoryId={payload.primaryCargoCategoryId}
        primaryCategoryLabel={
          selectedCategory
            ? lang === 'en'
              ? selectedCategory.nameEn
              : selectedCategory.nameAr
            : ''
        }
        availableItemTypes={availableItemTypes}
        packagingUnits={packagingUnits}
        maxItemsLimit={maxItemsLimit}
        onUpdateItems={(updater) =>
          onUpdatePayload((prev) => ({
            ...prev,
            items: updater(prev.items ?? []),
          }))
        }
        onApplyComputedVolumeCbm={
          isCommercial
            ? (cbm) =>
                onUpdatePayload((prev) => ({
                  ...prev,
                  estimatedTotalVolumeCbm: cbm,
                }))
            : undefined
        }
      />

    </section>
  );
}
