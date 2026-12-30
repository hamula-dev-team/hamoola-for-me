import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { PartnerCatalogBundle } from '../../marketplace/types/catalogs.types.ts';

export interface OutboundStepVehicleHandlingProps {
  lang: 'ar' | 'en';
  isEditMode: boolean;
  catalogs: PartnerCatalogBundle;
  selectedPresetId: string;
  truckTypeId: string;
  bodyTypeId: string;
  trailerTypeId: string;
  truckCount: number;
  selectedHandlingIds: string[];
  requiresSpecialPermit: boolean;
  onSelectPreset: (presetId: string) => void;
  onChangeTruckType: (value: string) => void;
  onChangeBodyType: (value: string) => void;
  onChangeTrailerType: (value: string) => void;
  onChangeTruckCount: (value: number) => void;
  onToggleHandling: (requirementId: string) => void;
  onChangeSpecialPermit: (value: boolean) => void;
}

export function OutboundStepVehicleHandling({
  lang,
  isEditMode,
  catalogs,
  selectedPresetId,
  truckTypeId,
  bodyTypeId,
  trailerTypeId,
  truckCount,
  selectedHandlingIds,
  requiresSpecialPermit,
  onSelectPreset,
  onChangeTruckType,
  onChangeBodyType,
  onChangeTrailerType,
  onChangeTruckCount,
  onToggleHandling,
  onChangeSpecialPermit,
}: OutboundStepVehicleHandlingProps) {
  const { t } = useTranslation('outboundLoads');
  const presets = catalogs.presets ?? [];

  const compatibleHandling = useMemo(() => {
    const all = catalogs.handling ?? [];
    return all.filter((h) => {
      if (h.appliesToAllVehicles) return true;
      if (bodyTypeId && h.compatibleBodyTypeIds.includes(bodyTypeId)) return true;
      if (trailerTypeId && (h.compatibleTrailerTypeIds ?? []).includes(trailerTypeId)) return true;
      return !bodyTypeId && !trailerTypeId;
    });
  }, [bodyTypeId, catalogs.handling, trailerTypeId]);

  return (
    <div className="space-y-5">
      {/* Quick Vehicle Presets */}
      {presets.length > 0 && (
        <section className="partner-surface-card space-y-3 rounded-[16px] p-5">
          <h3 className="text-[14px] font-extrabold text-ink">{t('editor.presetsTitle')}</h3>
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => {
              const active = selectedPresetId === p.presetId;
              return (
                <button
                  key={p.presetId}
                  type="button"
                  onClick={() => onSelectPreset(p.presetId)}
                  className={`min-h-[38px] cursor-pointer rounded-[10px] border px-3.5 text-[12.5px] font-bold transition-colors ${
                    active
                      ? 'border-primary bg-primary text-on-accent'
                      : 'border-line bg-surface-subtle text-ink hover:border-primary'
                  }`}
                >
                  {lang === 'en' ? p.displayNameEn : p.displayNameAr}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Truck / Body / Trailer / Multi-Truck Count */}
      <section className="partner-surface-card space-y-4 rounded-[16px] p-5">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <label htmlFor="outbound-truck-type" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.truckType')} *
            </label>
            <select
              id="outbound-truck-type"
              name="truckTypeId"
              value={truckTypeId}
              onChange={(e) => onChangeTruckType(e.target.value)}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
            >
              <option value="">{t('editor.selectOption')}</option>
              {catalogs.trucks.map((tr) => (
                <option key={tr.truckTypeId} value={tr.truckTypeId}>
                  {lang === 'en' ? tr.nameEn : tr.nameAr}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="outbound-body-type" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.bodyType')}
            </label>
            <select
              id="outbound-body-type"
              name="bodyTypeId"
              value={bodyTypeId}
              onChange={(e) => onChangeBodyType(e.target.value)}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
            >
              <option value="">{t('editor.selectOption')}</option>
              {catalogs.bodies.map((b) => (
                <option key={b.bodyTypeId} value={b.bodyTypeId}>
                  {lang === 'en' ? b.nameEn : b.nameAr}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="outbound-trailer-type" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.trailerType')}
            </label>
            <select
              id="outbound-trailer-type"
              name="trailerTypeId"
              value={trailerTypeId}
              onChange={(e) => onChangeTrailerType(e.target.value)}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
            >
              <option value="">{t('editor.selectOption')}</option>
              {catalogs.trailers.map((tr) => (
                <option key={tr.trailerTypeId} value={tr.trailerTypeId}>
                  {lang === 'en' ? tr.nameEn : tr.nameAr}
                </option>
              ))}
            </select>
          </div>

          {!isEditMode && (
            <div className="space-y-1">
              <label htmlFor="outbound-truck-count" className="block text-[12.5px] font-bold text-ink-secondary">
                {t('editor.truckCount')}
              </label>
              <input
                id="outbound-truck-count"
                name="requiredTruckCount"
                dir="ltr"
                type="number"
                min={1}
                max={20}
                step={1}
                value={truckCount}
                onChange={(e) => {
                  const parsed = Math.max(1, Math.min(20, Math.floor(Number(e.target.value) || 1)));
                  onChangeTruckCount(parsed);
                }}
                className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] font-bold tabular-nums text-ink outline-none focus:border-primary"
              />
            </div>
          )}
        </div>

        {!isEditMode && truckCount > 1 && (
          <p className="rounded-[10px] border border-info-border bg-info-bg px-3.5 py-2 text-[12px] font-semibold text-info-strong">
            {t('editor.truckCountHint')}
          </p>
        )}

        {/* Handling Requirements */}
        {compatibleHandling.length > 0 && (
          <div className="space-y-2 border-t border-line-subtle pt-4">
            <p className="text-[13px] font-bold text-ink">{t('editor.handlingTitle')}</p>
            <div className="flex flex-wrap gap-2">
              {compatibleHandling.map((req) => {
                const checked = selectedHandlingIds.includes(req.requirementId);
                return (
                  <button
                    key={req.requirementId}
                    type="button"
                    onClick={() => onToggleHandling(req.requirementId)}
                    className={`min-h-[34px] cursor-pointer rounded-full border px-3 text-[12px] font-bold transition-colors ${
                      checked
                        ? 'border-primary bg-primary-soft text-primary-text'
                        : 'border-line bg-surface-subtle text-ink-secondary hover:border-primary'
                    }`}
                  >
                    {lang === 'en' ? req.nameEn : req.nameAr}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <label className="flex cursor-pointer items-center gap-2.5 pt-2 text-[13px] font-semibold text-ink">
          <input
            id="outbound-special-permit"
            name="requiresSpecialPermit"
            type="checkbox"
            checked={requiresSpecialPermit}
            onChange={(e) => onChangeSpecialPermit(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          <span>{t('editor.requiresSpecialPermit')}</span>
        </label>
      </section>
    </div>
  );
}
