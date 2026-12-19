import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { GeographyFormField } from '../schemas/geographyValidation.ts';
import type {
  FieldErrorLookup,
  FieldUpdater,
  UnifiedGeoFieldsState,
} from '../utils/geographyFormModel.ts';

export interface GeographyAdvancedCoordStripProps {
  form: UnifiedGeoFieldsState;
  showCoordsFields: boolean;
  updateField: FieldUpdater;
  clearErrorFor: (field: GeographyFormField) => void;
  errorFor: FieldErrorLookup;
}

/**
 * Collapsible advanced section keeping manual lat/lng and sortOrder hidden on default Create flows
 * while auto-expanding whenever validation highlights a coordinate or sort error.
 */
export function GeographyAdvancedCoordStrip({
  form,
  showCoordsFields,
  updateField,
  clearErrorFor,
  errorFor,
}: GeographyAdvancedCoordStripProps) {
  const { t } = useTranslation('geography');
  const [manualOpen, setManualOpen] = useState(false);

  const compactError =
    errorFor('centerLatitude') ??
    errorFor('centerLongitude') ??
    errorFor('sortOrder');

  const isExpanded = manualOpen || Boolean(compactError);

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setManualOpen((v) => !v)}
        className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-bold text-primary-text hover:underline"
      >
        <AppIcon
          name="chevronDown"
          size="xs"
          className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}
        />
        <span>{t('drawer.advancedCoordsFields')}</span>
      </button>

      {isExpanded && (
        <div
          className={`grid gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3 ${
            showCoordsFields ? 'grid-cols-3' : 'grid-cols-1'
          }`}
        >
          {showCoordsFields && (
            <>
              <div>
                <label htmlFor="geo-lat" className="block text-[11.5px] font-bold text-ink">
                  {t('fields.centerLatitude')}
                </label>
                <input
                  id="geo-lat"
                  name="centerLatitude"
                  type="number"
                  step="0.000001"
                  dir="ltr"
                  value={form.centerLatitude}
                  onFocus={() => clearErrorFor('centerLatitude')}
                  onChange={(e) => updateField('centerLatitude', e.target.value)}
                  className={`admin-input mt-1 px-2.5 font-mono text-[12.5px] tabular-nums ${
                    errorFor('centerLatitude') ? 'admin-input--error' : ''
                  }`}
                />
              </div>

              <div>
                <label htmlFor="geo-lng" className="block text-[11.5px] font-bold text-ink">
                  {t('fields.centerLongitude')}
                </label>
                <input
                  id="geo-lng"
                  name="centerLongitude"
                  type="number"
                  step="0.000001"
                  dir="ltr"
                  value={form.centerLongitude}
                  onFocus={() => clearErrorFor('centerLongitude')}
                  onChange={(e) => updateField('centerLongitude', e.target.value)}
                  className={`admin-input mt-1 px-2.5 font-mono text-[12.5px] tabular-nums ${
                    errorFor('centerLongitude') ? 'admin-input--error' : ''
                  }`}
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="geo-sort-order" className="block text-[11.5px] font-bold text-ink">
              {t('fields.sortOrder')}
            </label>
            <input
              id="geo-sort-order"
              name="sortOrder"
              type="number"
              min={0}
              dir="ltr"
              value={form.sortOrder}
              onFocus={() => clearErrorFor('sortOrder')}
              onChange={(e) => updateField('sortOrder', Number(e.target.value || 0))}
              className={`admin-input mt-1 px-2.5 font-mono text-[12.5px] tabular-nums ${
                errorFor('sortOrder') ? 'admin-input--error' : ''
              }`}
            />
          </div>
        </div>
      )}

      {compactError && (
        <div
          role="alert"
          className="flex items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-soft px-3 py-1.5 text-[12px] font-semibold text-danger-strong"
        >
          <AppIcon name="alertTriangle" size="xs" />
          <span>{compactError}</span>
        </div>
      )}
    </div>
  );
}
