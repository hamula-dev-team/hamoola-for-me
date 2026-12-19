import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { LocalDraftPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type { CargoCategoryItem, MeasurementUnitItem } from '../types/loads.types.ts';

export interface CargoWeightStepProps {
  payload: LocalDraftPayload;
  lang: 'ar' | 'en';
  isEditing: boolean;
  isCommercial: boolean;
  cargoCategories: CargoCategoryItem[];
  weightUnits: MeasurementUnitItem[];
  onUpdatePayload: (updater: (prev: LocalDraftPayload) => LocalDraftPayload) => void;
}

export function CargoWeightStep({
  payload,
  lang,
  isEditing,
  isCommercial,
  cargoCategories,
  weightUnits,
  onUpdatePayload,
}: CargoWeightStepProps) {
  const { t } = useTranslation('loads');
  const uid = useId();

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
          </label>
          <select
            id={`${uid}-category`}
            disabled={!isEditing}
            value={payload.primaryCargoCategoryId ?? ''}
            onChange={(e) =>
              onUpdatePayload((prev) => ({
                ...prev,
                primaryCargoCategoryId: e.target.value || null,
              }))
            }
            className="shipper-input px-3 text-[14px]"
          >
            <option value="">{t('editor.cargo.selectCategory')}</option>
            {cargoCategories.map((c) => (
              <option key={c.cargoCategoryId} value={c.cargoCategoryId}>
                {lang === 'en' ? c.nameEn : c.nameAr}
              </option>
            ))}
          </select>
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
            htmlFor={`${uid}-weight`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.cargo.weightValue')}
          </label>
          <input
            id={`${uid}-weight`}
            type="number"
            step="any"
            min="0"
            dir="ltr"
            disabled={!isEditing}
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
          <select
            id={`${uid}-unit`}
            disabled={!isEditing}
            value={payload.preferredWeightUnitId ?? ''}
            onChange={(e) => {
              const nextUnit = weightUnits.find(
                (u) => u.unitId === e.target.value,
              );
              const nextFactor = nextUnit?.conversionFactorToBase ?? 1;
              onUpdatePayload((prev) => {
                const rawVal = prev.enteredWeightValue;
                return {
                  ...prev,
                  preferredWeightUnitId: e.target.value || null,
                  estimatedTotalWeightKg:
                    rawVal !== null
                      ? Number((rawVal * nextFactor).toFixed(2))
                      : prev.estimatedTotalWeightKg,
                };
              });
            }}
            className="shipper-input px-3 text-[14px]"
          >
            <option value="">—</option>
            {weightUnits.map((u) => (
              <option key={u.unitId} value={u.unitId}>
                {lang === 'en' ? u.nameEn : u.nameAr}
              </option>
            ))}
          </select>
        </div>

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
    </section>
  );
}
