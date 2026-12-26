import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import type { LocalDraftPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type {
  BodyTypeItem,
  HandlingRequirementItem,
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
  handlingRequirements?: HandlingRequirementItem[];
  selectedBody: BodyTypeItem | null;
  selectedTrailer?: TrailerTypeItem | null;
  onSelectPreset: (presetId: string) => void;
  onUpdatePayload: (updater: (prev: LocalDraftPayload) => LocalDraftPayload) => void;
}

function reconcileHandlingForSpec(
  prev: LocalDraftPayload,
  catalog: HandlingRequirementItem[],
  nextBodyId: string | null,
  nextTrailerId: string | null,
) {
  const retained = (prev.handlingRequirements ?? []).filter((sel) => {
    const def = catalog.find((h) => h.requirementId === sel.requirementId);
    if (!def) return false;
    if (def.appliesToAllVehicles) return true;
    return Boolean(
      (nextBodyId && def.compatibleBodyTypeIds.includes(nextBodyId)) ||
        (nextTrailerId &&
          (def.compatibleTrailerTypeIds ?? []).includes(nextTrailerId)),
    );
  });
  const existingIds = new Set(retained.map((x) => x.requirementId));
  for (const def of catalog) {
    const isMand = Boolean(
      (nextBodyId && (def.mandatoryBodyTypeIds ?? []).includes(nextBodyId)) ||
        (nextTrailerId &&
          (def.mandatoryTrailerTypeIds ?? []).includes(nextTrailerId)),
    );
    if (isMand && !existingIds.has(def.requirementId)) {
      retained.push({
        requirementId: def.requirementId,
        isMandatory: true,
        customDescription: null,
      });
    }
  }
  return retained;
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
  handlingRequirements = [],
  selectedBody,
  selectedTrailer = null,
  onSelectPreset,
  onUpdatePayload,
}: VehicleHandlingStepProps) {
  const { t } = useTranslation('loads');
  const uid = useId();

  const selectedTruck = useMemo(
    () => trucks.find((tr) => tr.truckTypeId === payload.truckTypeId) ?? null,
    [trucks, payload.truckTypeId],
  );
  const structuralCategory = selectedTruck?.structuralCategory ?? null;
  const requiresTemp = Boolean(
    selectedBody?.requiresTemperatureControl ||
      selectedTrailer?.requiresTemperatureControl,
  );

  const visibleHandlingOptions = useMemo(() => {
    return handlingRequirements.filter((req) => {
      if (!req.isActive) return false;
      if (!isCommercial && !req.visibleToIndividualShipper) return false;
      if (req.appliesToAllVehicles) return true;
      if (!payload.bodyTypeId && !payload.trailerTypeId) return false;
      const matchesBody =
        Boolean(payload.bodyTypeId) &&
        req.compatibleBodyTypeIds.includes(payload.bodyTypeId!);
      const matchesTrailer =
        Boolean(payload.trailerTypeId) &&
        (req.compatibleTrailerTypeIds ?? []).includes(payload.trailerTypeId!);
      return matchesBody || matchesTrailer;
    });
  }, [handlingRequirements, isCommercial, payload.bodyTypeId, payload.trailerTypeId]);

  const selectedHandlingMap = useMemo(() => {
    const map = new Map<string, { isMandatory: boolean; customDescription: string | null }>();
    for (const item of payload.handlingRequirements ?? []) {
      map.set(item.requirementId, {
        isMandatory: item.isMandatory,
        customDescription: item.customDescription ?? null,
      });
    }
    return map;
  }, [payload.handlingRequirements]);

  const isAutoMandatory = (req: HandlingRequirementItem): boolean =>
    Boolean(
      (payload.bodyTypeId &&
        (req.mandatoryBodyTypeIds ?? []).includes(payload.bodyTypeId)) ||
        (payload.trailerTypeId &&
          (req.mandatoryTrailerTypeIds ?? []).includes(payload.trailerTypeId)),
    );

  const toggleHandlingRequirement = (req: HandlingRequirementItem) => {
    if (!isEditing) return;
    if (isAutoMandatory(req)) return;
    onUpdatePayload((prev) => {
      const current = [...(prev.handlingRequirements ?? [])];
      const idx = current.findIndex((x) => x.requirementId === req.requirementId);
      if (idx >= 0) {
        current.splice(idx, 1);
      } else {
        current.push({
          requirementId: req.requirementId,
          isMandatory: true,
          customDescription: null,
        });
      }
      return { ...prev, handlingRequirements: current };
    });
  };

  const updateCustomDescription = (requirementId: string, value: string) => {
    onUpdatePayload((prev) => ({
      ...prev,
      handlingRequirements: (prev.handlingRequirements ?? []).map((item) =>
        item.requirementId === requirementId
          ? { ...item, customDescription: value || null }
          : item,
      ),
    }));
  };

  const otherSelectedDef = visibleHandlingOptions.find(
    (req) => req.requiresCustomDescription && selectedHandlingMap.has(req.requirementId),
  );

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
              if (selectedValue) {
                onSelectPreset(selectedValue);
              } else {
                onUpdatePayload((prev) => ({
                  ...prev,
                  selectedPresetId: null,
                  truckTypeId: null,
                  bodyTypeId: null,
                  trailerTypeId: null,
                  handlingRequirements: reconcileHandlingForSpec(
                    prev,
                    handlingRequirements,
                    null,
                    null,
                  ),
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
                if (selectedValue) {
                  onSelectPreset(selectedValue);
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

          <div className="grid gap-4 border-t border-line-subtle pt-4 sm:grid-cols-2">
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
                onValueChange={(selectedValue) => {
                  const nextTruck =
                    trucks.find((tr) => tr.truckTypeId === selectedValue) ?? null;
                  onUpdatePayload((prev) => {
                    const nextBodyId =
                      nextTruck?.structuralCategory === 'Rigid'
                        ? prev.bodyTypeId
                        : null;
                    const nextTrailerId =
                      nextTruck?.structuralCategory === 'Articulated'
                        ? prev.trailerTypeId
                        : null;
                    return {
                      ...prev,
                      selectedPresetId: null,
                      truckTypeId: selectedValue || null,
                      truckTypeSelectionMode:
                        nextTruck?.structuralCategory === 'Custom'
                          ? 'CustomCombination'
                          : 'Standard',
                      bodyTypeId: nextBodyId,
                      trailerTypeId: nextTrailerId,
                      handlingRequirements: reconcileHandlingForSpec(
                        prev,
                        handlingRequirements,
                        nextBodyId,
                        nextTrailerId,
                      ),
                    };
                  });
                }}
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

            {structuralCategory === 'Rigid' && (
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
                  onValueChange={(selectedValue) => {
                    const nextBodyId = selectedValue || null;
                    onUpdatePayload((prev) => ({
                      ...prev,
                      selectedPresetId: null,
                      bodyTypeId: nextBodyId,
                      trailerTypeId: null,
                      handlingRequirements: reconcileHandlingForSpec(
                        prev,
                        handlingRequirements,
                        nextBodyId,
                        null,
                      ),
                    }));
                  }}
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
            )}

            {structuralCategory === 'Articulated' && (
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
                  onValueChange={(selectedValue) => {
                    const nextTrailerId = selectedValue || null;
                    onUpdatePayload((prev) => ({
                      ...prev,
                      selectedPresetId: null,
                      bodyTypeId: null,
                      trailerTypeId: nextTrailerId,
                      handlingRequirements: reconcileHandlingForSpec(
                        prev,
                        handlingRequirements,
                        null,
                        nextTrailerId,
                      ),
                    }));
                  }}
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
            )}

            {structuralCategory === 'Custom' && (
              <div>
                <label
                  htmlFor={`${uid}-custom-truck`}
                  className="mb-1 block text-[13px] font-bold text-ink-secondary"
                >
                  {t('editor.vehicle.customTruckSpec')}
                </label>
                <input
                  id={`${uid}-custom-truck`}
                  type="text"
                  disabled={!isEditing}
                  value={payload.customTruckSpecification ?? ''}
                  onChange={(e) =>
                    onUpdatePayload((prev) => ({
                      ...prev,
                      customTruckSpecification: e.target.value || null,
                    }))
                  }
                  className="shipper-input px-3 text-[13.5px]"
                />
              </div>
            )}
          </div>

          {requiresTemp && (
            <div className="grid gap-4 rounded-[12px] border border-info-border bg-info-soft/40 p-3.5 sm:grid-cols-3">
              <div>
                <label
                  htmlFor={`${uid}-temp-mode`}
                  className="mb-1 block text-[13px] font-bold text-ink-secondary"
                >
                  {t('editor.vehicle.tempControl')}
                </label>
                <SearchableSelect
                  id={`${uid}-temp-mode`}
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
                <label
                  htmlFor={`${uid}-temp-min`}
                  className="mb-1 block text-[13px] font-bold text-ink-secondary"
                >
                  {t('editor.vehicle.tempMin')}
                </label>
                <input
                  id={`${uid}-temp-min`}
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
                <label
                  htmlFor={`${uid}-temp-max`}
                  className="mb-1 block text-[13px] font-bold text-ink-secondary"
                >
                  {t('editor.vehicle.tempMax')}
                </label>
                <input
                  id={`${uid}-temp-max`}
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
            </div>
          )}
        </div>
      )}

      {visibleHandlingOptions.length > 0 && (
        <div className="space-y-2.5 border-t border-line-subtle pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13.5px] font-bold text-ink-secondary">
              {t('editor.vehicle.handlingRequirementsTitle')}
            </p>
            <p className="text-[12px] text-ink-muted">
              {t('editor.vehicle.handlingRequirementsHint')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {visibleHandlingOptions.map((req) => {
              const autoMand = isAutoMandatory(req);
              const selected = autoMand || selectedHandlingMap.has(req.requirementId);
              const label = lang === 'en' ? req.nameEn : req.nameAr;
              return (
                <button
                  key={req.requirementId}
                  type="button"
                  disabled={!isEditing || autoMand}
                  onClick={() => toggleHandlingRequirement(req)}
                  aria-pressed={selected}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                    autoMand
                      ? 'cursor-not-allowed border-copper-border bg-copper-soft text-copper'
                      : selected
                        ? 'cursor-pointer border-primary bg-primary-soft text-primary-text'
                        : 'cursor-pointer border-line bg-surface text-ink-secondary hover:border-primary/50 hover:text-ink'
                  } disabled:opacity-80`}
                >
                  {autoMand ? (
                    <AppIcon name="lock" size="xs" />
                  ) : selected ? (
                    <AppIcon name="check" size="xs" />
                  ) : null}
                  <span>{label}</span>
                  {autoMand && (
                    <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10.5px] font-bold text-copper">
                      {t('editor.vehicle.autoMandatoryBadge')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {otherSelectedDef && (
            <div className="max-w-lg pt-1">
              <label
                htmlFor={`${uid}-handling-other`}
                className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
              >
                {t('editor.vehicle.handlingCustomDescLabel')}
              </label>
              <input
                id={`${uid}-handling-other`}
                type="text"
                disabled={!isEditing}
                value={
                  selectedHandlingMap.get(otherSelectedDef.requirementId)
                    ?.customDescription ?? ''
                }
                onChange={(e) =>
                  updateCustomDescription(
                    otherSelectedDef.requirementId,
                    e.target.value,
                  )
                }
                placeholder={t('editor.vehicle.handlingCustomDescPlaceholder')}
                className="shipper-input px-3 text-[13.5px]"
              />
            </div>
          )}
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
