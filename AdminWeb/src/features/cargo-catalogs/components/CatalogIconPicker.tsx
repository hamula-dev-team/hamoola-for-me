import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { AppIconName } from '../../../shared/components/icons/iconNames.ts';

export interface CatalogIconPickerProps {
  options: Array<{ key: string; icon: AppIconName }>;
  selectedKey: string;
  mediaUrl: string;
  iconError?: string | null;
  mediaUrlError?: string | null;
  onSelectKey: (key: string) => void;
  onChangeMediaUrl: (url: string) => void;
  onFocusField: (field: 'iconKey' | 'mediaUrl') => void;
}

/** Visual local AppIcon selector paired with optional Tier 3 transparent WebP preview. */
export function CatalogIconPicker({
  options,
  selectedKey,
  mediaUrl,
  iconError,
  mediaUrlError,
  onSelectKey,
  onChangeMediaUrl,
  onFocusField,
}: CatalogIconPickerProps) {
  const { t } = useTranslation('catalogs');
  const trimmedUrl = mediaUrl.trim();

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <span className="block text-[13.5px] font-bold text-ink">
          {t('fields.iconPicker')}
        </span>
        <div className="flex flex-wrap gap-2">
          {options.map((opt) => {
            const isSelected = selectedKey === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-label={opt.key}
                aria-pressed={isSelected}
                onClick={() => {
                  onFocusField('iconKey');
                  onSelectKey(opt.key);
                }}
                className={`inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[12px] border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isSelected
                    ? 'border-primary bg-primary-soft text-primary-text'
                    : 'border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
                }`}
              >
                <AppIcon name={opt.icon} size="md" />
              </button>
            );
          })}
        </div>
        {iconError && (
          <p role="alert" className="text-[12.5px] font-semibold text-danger">
            {iconError}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="catalog-media-url"
          className="block text-[13.5px] font-bold text-ink"
        >
          {t('fields.mediaUrl')}
        </label>
        <div className="flex items-center gap-2.5">
          <input
            id="catalog-media-url"
            type="url"
            dir="ltr"
            value={mediaUrl}
            onFocus={() => onFocusField('mediaUrl')}
            onChange={(e) => onChangeMediaUrl(e.target.value)}
            placeholder="https://cdn.hamoola.app/assets/..."
            className={`admin-input px-3.5 text-[13.5px] ${
              mediaUrlError ? 'admin-input--error' : ''
            }`}
          />
          {trimmedUrl && !mediaUrlError && (
            <img
              src={trimmedUrl}
              alt=""
              className="h-12 w-12 shrink-0 rounded-[10px] border border-line-subtle bg-surface-subtle object-contain p-1"
            />
          )}
        </div>
        <p className="text-[12px] text-ink-muted">{t('fields.mediaUrlHint')}</p>
        {mediaUrlError && (
          <p role="alert" className="text-[12.5px] font-semibold text-danger">
            {mediaUrlError}
          </p>
        )}
      </div>
    </div>
  );
}
