import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { LocalDraftPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type {
  BodyTypeItem,
  TrailerTypeItem,
  TruckTypeItem,
  VehiclePresetItem,
} from '../types/loads.types.ts';

export interface VehicleHandlingStepProps {
  payload: LocalDraftPayload;
  lang: 'ar' | 'en';
  isEditing: boolean;
  isCommercial: boolean;
  vehiclePresets: VehiclePresetItem[];
  trucks: TruckTypeItem[];
  bodies: BodyTypeItem[];
  trailers: TrailerTypeItem[];
  selectedBody: BodyTypeItem | null;
  onSelectPreset: (presetId: string) => void;
  onUpdatePayload: (updater: (prev: LocalDraftPayload) => LocalDraftPayload) => void;
}

export function VehicleHandlingStep({
  payload,
  lang,
  isEditing,
  isCommercial,
  vehiclePresets,
  trucks,
  bodies,
  trailers,
  selectedBody,
  onSelectPreset,
  onUpdatePayload,
}: VehicleHandlingStepProps) {
  const { t } = useTranslation('loads');
  const uid = useId();

  return (
    <section className="shipper-surface-card space-y-5 rounded-[16px] border border-line-subtle bg-surface p-5">
      {!isCommercial ? (
        <div>
          <label
            htmlFor={`${uid}-individual-preset`}
            className="mb-1.5 block text-[13.5px] font-bold text-ink-secondary"
          >
            {t('editor.vehicle.individualSelectLabel')}
          </label>
          <SearchableSelect
            id={`${uid}-individual-preset`}
            disabled={!isEditing}
            value={payload.selectedPresetId ?? ''}
            onValueChange={(selectedValue) => {
              const id = selectedValue;
              if (id) {
                onSelectPreset(id);
              } else {
                onUpdatePayload((prev) => ({
                  ...prev,
                  selectedPresetId: null,
                  truckTypeId: null,
                  bodyTypeId: null,
                  trailerTypeId: null,
                }));
              }
            }}
            className="shipper-input max-w-md px-3 text-[14px]"
          >
            <option value="">{t('editor.vehicle.selectPresetPrompt')}</option>
            {vehiclePresets.map((preset) => (
              <option key={preset.presetId} value={preset.presetId}>
                {lang === 'en' ? preset.displayNameEn : preset.displayNameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="max-w-md">
            <label
              htmlFor={`${uid}-commercial-preset`}
              className="mb-1 block text-[13px] font-bold text-ink-secondary"
            >
              {t('editor.vehicle.quickPresetOptional')}
            </label>
            <SearchableSelect
              id={`${uid}-commercial-preset`}
              disabled={!isEditing}
              value={payload.selectedPresetId ?? ''}
              onValueChange={(selectedValue) => {
                const id = selectedValue;
                if (id) {
                  onSelectPreset(id);
                } else {
                  onUpdatePayload((prev) => ({
                    ...prev,
                    selectedPresetId: null,
                  }));
                }
              }}
              className="shipper-input px-3 text-[13.5px]"
            >
              <option value="">{t('editor.vehicle.nonePresetOption')}</option>
              {vehiclePresets.map((preset) => (
                <option key={preset.presetId} value={preset.presetId}>
                  {lang === 'en' ? preset.displayNameEn : preset.displayNameAr}
                </option>
              ))}
            </SearchableSelect>
          </div>

          <div className="grid gap-4 border-t border-line-subtle pt-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor={`${uid}-truck-type`}
                className="mb-1 block text-[13px] font-bold text-ink-secondary"
              >
                {t('editor.vehicle.truckType')}
              </label>
              <SearchableSelect
                emptyPrompt={t('loads:editor.selection.truck')}
                id={`${uid}-truck-type`}
                disabled={!isEditing}
                value={payload.truckTypeId ?? ''}
                onValueChange={(selectedValue) =>
                  onUpdatePayload((prev) => ({
                    ...prev,
                    selectedPresetId: null,
                    truckTypeId: selectedValue || null,
                  }))
                }
                className="shipper-input px-3 text-[13.5px]"
              >
                <option value="">{t('common:select.clearSelection')}</option>
                {trucks.map((tr) => (
                  <option key={tr.truckTypeId} value={tr.truckTypeId}>
                    {lang === 'en' ? tr.nameEn : tr.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </div>

            <div>
              <label
                htmlFor={`${uid}-body-type`}
                className="mb-1 block text-[13px] font-bold text-ink-secondary"
              >
                {t('editor.vehicle.bodyType')}
              </label>
              <SearchableSelect
                emptyPrompt={t('loads:editor.selection.body')}
                id={`${uid}-body-type`}
                disabled={!isEditing}
                value={payload.bodyTypeId ?? ''}
                onValueChange={(selectedValue) =>
                  onUpdatePayload((prev) => ({
                    ...prev,
                    selectedPresetId: null,
                    bodyTypeId: selectedValue || null,
                  }))
                }
                className="shipper-input px-3 text-[13.5px]"
              >
                <option value="">{t('common:select.clearSelection')}</option>
                {bodies.map((b) => (
                  <option key={b.bodyTypeId} value={b.bodyTypeId}>
                    {lang === 'en' ? b.nameEn : b.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </div>

            <div>
              <label
                htmlFor={`${uid}-trailer-type`}
                className="mb-1 block text-[13px] font-bold text-ink-secondary"
              >
                {t('editor.vehicle.trailerType')}
              </label>
              <SearchableSelect
                emptyPrompt={t('loads:editor.selection.trailer')}
                id={`${uid}-trailer-type`}
                disabled={!isEditing}
                value={payload.trailerTypeId ?? ''}
                onValueChange={(selectedValue) =>
                  onUpdatePayload((prev) => ({
                    ...prev,
                    selectedPresetId: null,
                    trailerTypeId: selectedValue || null,
                  }))
                }
                className="shipper-input px-3 text-[13.5px]"
              >
                <option value="">{t('common:select.clearSelection')}</option>
                {trailers.map((tr) => (
                  <option key={tr.trailerTypeId} value={tr.trailerTypeId}>
                    {lang === 'en' ? tr.nameEn : tr.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </div>

            {selectedBody?.requiresTemperatureControl && (
              <>
                <div>
                  <label className="mb-1 block text-[13px] font-bold text-ink-secondary">
                    {t('editor.vehicle.tempControl')}
                  </label>
                  <SearchableSelect
                    disabled={!isEditing}
                    value={payload.tempControlMode ?? ''}
                    onValueChange={(selectedValue) =>
                      onUpdatePayload((prev) => ({
                        ...prev,
                        tempControlMode: (selectedValue || null) as
                          | 'Continuous'
                          | 'StartStop'
                          | null,
                      }))
                    }
                    className="shipper-input px-3 text-[13.5px]"
                  >
                    <option value="">{t('editor.vehicle.tempNone')}</option>
                    <option value="Continuous">
                      {t('editor.vehicle.tempContinuous')}
                    </option>
                    <option value="StartStop">
                      {t('editor.vehicle.tempStartStop')}
                    </option>
                  </SearchableSelect>
                </div>

                <div>
                  <label className="mb-1 block text-[13px] font-bold text-ink-secondary">
                    {t('editor.vehicle.tempMin')}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    dir="ltr"
                    disabled={!isEditing}
                    value={payload.requiredTempMinC ?? ''}
                    onChange={(e) =>
                      onUpdatePayload((prev) => ({
                        ...prev,
                        requiredTempMinC:
                          e.target.value === '' ? null : Number(e.target.value),
                      }))
                    }
                    className="shipper-input px-3 text-[13.5px]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[13px] font-bold text-ink-secondary">
                    {t('editor.vehicle.tempMax')}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    dir="ltr"
                    disabled={!isEditing}
                    value={payload.requiredTempMaxC ?? ''}
                    onChange={(e) =>
                      onUpdatePayload((prev) => ({
                        ...prev,
                        requiredTempMaxC:
                          e.target.value === '' ? null : Number(e.target.value),
                      }))
                    }
                    className="shipper-input px-3 text-[13.5px]"
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-4 border-t border-line-subtle pt-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${uid}-handling-notes`}
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('editor.vehicle.handlingNotes')}
          </label>
          <textarea
            id={`${uid}-handling-notes`}
            rows={2}
            disabled={!isEditing}
            value={payload.handlingInstructions ?? ''}
            onChange={(e) =>
              onUpdatePayload((prev) => ({
                ...prev,
                handlingInstructions: e.target.value || null,
              }))
            }
            className="shipper-input min-h-[76px] p-3 text-[13.5px]"
          />
        </div>

        {isCommercial && (
          <div className="flex items-center gap-2.5 pt-5">
            <input
              id="special-permit-chk"
              type="checkbox"
              disabled={!isEditing}
              checked={payload.requiresSpecialPermit}
              onChange={(e) =>
                onUpdatePayload((prev) => ({
                  ...prev,
                  requiresSpecialPermit: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-primary"
            />
            <label
              htmlFor="special-permit-chk"
              className="text-[13.5px] font-semibold text-ink"
            >
              {t('editor.vehicle.specialPermit')}
            </label>
          </div>
        )}
      </div>
    </section>
  );
}
