import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import type { ShipperMapStyleMode } from '../services/shipperMapStyleService.ts';
import { StopPinMapCanvas } from './StopPinMapCanvas.tsx';

export interface SuggestCustomLocationValue {
  name: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  sentImmediately?: boolean;
}

export interface SuggestCustomLocationModalProps {
  open: boolean;
  targetLevel: 'City' | 'District';
  countryLabel: string;
  regionLabel: string;
  cityLabel?: string | null;
  initialName: string;
  initialLandmark: string;
  initialLatitude: number | null;
  initialLongitude: number | null;
  alreadySent?: boolean;
  onClose: () => void;
  onSave: (value: SuggestCustomLocationValue) => void;
  onSendNow?: (value: SuggestCustomLocationValue) => Promise<void>;
  onClear?: () => void;
}

/**
 * Dedicated modal for suggesting a missing public City or District (e.g., "حي النور").
 * Deliberately starts with NO prefilled warehouse coordinates so private/temp pins NEVER leak.
 */
export function SuggestCustomLocationModal({
  open,
  targetLevel,
  countryLabel,
  regionLabel,
  cityLabel,
  initialName,
  initialLandmark,
  initialLatitude,
  initialLongitude,
  alreadySent = false,
  onClose,
  onSave,
  onSendNow,
  onClear,
}: SuggestCustomLocationModalProps) {
  const { t } = useTranslation(['loads', 'common']);
  const [name, setName] = useState(initialName);
  const [landmark, setLandmark] = useState(initialLandmark);
  const [lat, setLat] = useState<number | null>(initialLatitude);
  const [lng, setLng] = useState<number | null>(initialLongitude);
  const [showMap, setShowMap] = useState(initialLatitude !== null && initialLongitude !== null);
  const [mapStyleMode, setMapStyleMode] = useState<ShipperMapStyleMode>('streets');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(initialName);
    setLandmark(initialLandmark);
    setLat(initialLatitude);
    setLng(initialLongitude);
    setShowMap(initialLatitude !== null && initialLongitude !== null);
    setError(null);
    setSending(false);
  }, [open, initialName, initialLandmark, initialLatitude, initialLongitude]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError(t('loads:editor.locations.suggestModalNameRequired'));
      return;
    }
    onSave({
      name: trimmed,
      landmark: landmark.trim(),
      latitude: lat,
      longitude: lng,
    });
    onClose();
  };

  const handleSendNowClick = async () => {
    if (!onSendNow || sending) return;
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError(t('loads:editor.locations.suggestModalNameRequired'));
      return;
    }
    setError(null);
    setSending(true);
    try {
      const value: SuggestCustomLocationValue = {
        name: trimmed,
        landmark: landmark.trim(),
        latitude: lat,
        longitude: lng,
        sentImmediately: true,
      };
      await onSendNow(value);
      onClose();
    } catch {
      setError(t('loads:editor.locations.suggestModalSendError'));
    } finally {
      setSending(false);
    }
  };

  const scopeParts = [countryLabel, regionLabel, cityLabel].filter(Boolean);
  const title =
    targetLevel === 'City'
      ? t('loads:editor.locations.suggestCityModalTitle')
      : t('loads:editor.locations.suggestDistrictModalTitle');

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        {onClear && initialName.trim().length > 0 && (
          <button
            type="button"
            onClick={() => {
              onClear();
              onClose();
            }}
            className="min-h-[40px] cursor-pointer rounded-[10px] border border-danger-border bg-danger-subtle px-3.5 text-[13px] font-bold text-danger-strong hover:bg-danger-soft"
          >
            {t('loads:editor.locations.suggestModalClear')}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={sending}
          className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:bg-surface-subtle disabled:opacity-60"
        >
          {t('common:actions.cancel')}
        </button>
        {onSendNow && !alreadySent && (
          <button
            type="button"
            disabled={sending}
            onClick={() => void handleSendNowClick()}
            className="min-h-[40px] cursor-pointer rounded-[10px] border border-primary bg-primary-soft px-4 text-[13px] font-bold text-primary-text hover:bg-primary hover:text-on-accent disabled:opacity-60"
          >
            {sending
              ? t('loads:editor.locations.suggestModalSending')
              : t('loads:editor.locations.suggestModalSendNow')}
          </button>
        )}
        <button
          type="submit"
          form="suggest-custom-location-form"
          disabled={sending}
          className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-5 text-[13px] font-extrabold text-on-accent hover:bg-primary-hover disabled:opacity-60"
        >
          {t('loads:editor.locations.suggestModalApply')}
        </button>
      </div>
    </div>
  );

  return (
    <CenteredModal
      open={open}
      size="lg"
      title={title}
      closeAriaLabel={t('common:actions.close')}
      onClose={onClose}
      footer={footer}
    >
      <form
        id="suggest-custom-location-form"
        noValidate
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div className="flex items-start gap-2 rounded-[12px] border border-info-border bg-info-soft p-3 text-[12.5px] font-semibold text-info-strong">
          <AppIcon name="shieldCheck" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('loads:editor.locations.suggestModalPrivacyNotice')}</span>
        </div>

        {scopeParts.length > 0 && (
          <div className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-[13px]">
            <span className="font-semibold text-ink-muted">
              {t('loads:editor.locations.suggestModalScope')}:{' '}
            </span>
            <span className="font-bold text-ink">{scopeParts.join(' • ')}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="suggest-location-name"
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {targetLevel === 'City'
              ? t('loads:editor.locations.customCityField')
              : t('loads:editor.locations.customDistrictField')}
          </label>
          <input
            id="suggest-location-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder={
              targetLevel === 'City'
                ? t('loads:editor.locations.customCityPlaceholder')
                : t('loads:editor.locations.customDistrictPlaceholder')
            }
            className="shipper-input px-3 text-[13.5px]"
          />
          {error && (
            <p role="alert" className="mt-1 text-[12px] font-semibold text-danger-strong">
              {error}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="suggest-location-landmark"
            className="mb-1 block text-[13px] font-bold text-ink-secondary"
          >
            {t('loads:editor.locations.suggestModalLandmarkLabel')}
          </label>
          <input
            id="suggest-location-landmark"
            type="text"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            placeholder={t('loads:editor.locations.suggestModalLandmarkPlaceholder')}
            className="shipper-input px-3 text-[13.5px]"
          />
        </div>

        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-bold text-ink">
                {t('loads:editor.locations.suggestModalPinToggleTitle')}
              </p>
              <p className="text-[11.5px] text-ink-muted">
                {t('loads:editor.locations.suggestModalPinHint')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {lat !== null && lng !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setLat(null);
                    setLng(null);
                  }}
                  className="cursor-pointer rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-[12px] font-semibold text-ink-muted hover:text-ink"
                >
                  {t('loads:editor.locations.suggestModalClearPin')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[9px] border border-primary-border bg-surface px-3 text-[12.5px] font-bold text-primary-text hover:bg-primary-soft"
              >
                <AppIcon name="mapPin" size="xs" />
                <span>
                  {showMap
                    ? t('loads:editor.locations.suggestModalHideMap')
                    : t('loads:editor.locations.suggestModalShowMap')}
                </span>
              </button>
            </div>
          </div>

          {lat !== null && lng !== null && (
            <p className="text-[12px] font-semibold text-success-strong">
              {t('loads:editor.locations.suggestModalSelectedCoords')}{' '}
              <span dir="ltr" className="font-mono tabular-nums">
                {lat.toFixed(5)}, {lng.toFixed(5)}
              </span>
            </p>
          )}

          {showMap && (
            <div className="overflow-hidden rounded-[10px] border border-line">
              <StopPinMapCanvas
                latitude={lat}
                longitude={lng}
                mapStyleMode={mapStyleMode}
                onChangeStyleMode={setMapStyleMode}
                onPickPin={(nextLat, nextLng) => {
                  setLat(Number(nextLat.toFixed(6)));
                  setLng(Number(nextLng.toFixed(6)));
                }}
                heightClassName="h-[240px]"
              />
            </div>
          )}
        </div>
      </form>
    </CenteredModal>
  );
}
