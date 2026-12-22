import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { AppIconName } from '../../../shared/components/icons/iconNames.ts';

export interface CatalogIconPickerProps {
  options: Array<{ key: string; icon: AppIconName }>;
  selectedKey: string;
  iconError?: string | null;
  onSelectKey: (key: string) => void;
  onFocusField: (field: 'iconKey') => void;
}

/** Visual unified monoline icon selector mapped directly to PostgreSQL icon_key values. */
export function CatalogIconPicker({
  options,
  selectedKey,
  iconError,
  onSelectKey,
  onFocusField,
}: CatalogIconPickerProps) {
  const { t } = useTranslation('catalogs');
  const normalizedSelected = selectedKey.trim().toLowerCase();

  return (
    <div className="space-y-2">
      <span className="block text-[13.5px] font-bold text-ink">
        {t('fields.iconPicker')}
      </span>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isSelected = normalizedSelected === opt.key.toLowerCase();
          return (
            <button
              key={opt.key}
              type="button"
              aria-label={t(`icons.${opt.key}`)}
              title={t(`icons.${opt.key}`)}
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
  );
}
