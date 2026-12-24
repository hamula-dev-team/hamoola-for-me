import { Children, isValidElement, useEffect, useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useEscapeLayer } from '../../keyboard/useEscapeLayer.ts';
import { AppIcon } from '../icons/AppIcon.tsx';

export interface SearchableSelectItem {
  value: string;
  label: string;
  subtitle?: string;
  keywords?: string;
  leading?: ReactNode;
  badge?: ReactNode;
  disabled?: boolean;
}

interface SearchableSelectProps {
  id?: string;
  name?: string;
  value: string;
  onValueChange: (value: string) => void;
  children?: ReactNode;
  /** Structured items supporting rich leading icons (e.g. PaymentBrandIcon), subtitles, and badges. */
  items?: readonly SearchableSelectItem[];
  disabled?: boolean;
  className?: string;
  containerClassName?: string;
  placement?: 'above' | 'below';
  emptyPrompt?: string;
  'aria-label'?: string;
  'data-validation-field'?: string;
}

function searchableText(value: string): string {
  return value.toLocaleLowerCase().normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

/** Controlled, keyboard-accessible selection for local catalog options and rich icon items. */
export function SearchableSelect({
  id, name, value, onValueChange, children, items, disabled = false, className, containerClassName,
  placement = 'below', emptyPrompt,
  'aria-label': ariaLabel, 'data-validation-field': validationField,
}: SearchableSelectProps) {
  const { t } = useTranslation('common');
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const options: SearchableSelectItem[] = items
    ? [...items]
    : Children.toArray(children).flatMap((child) => {
        if (!isValidElement<{ value: string | number; children: ReactNode; disabled?: boolean }>(child)
          || child.type !== 'option') return [];
        const label = typeof child.props.children === 'string' || typeof child.props.children === 'number'
          ? String(child.props.children) : '';
        return [{ value: String(child.props.value), label, disabled: Boolean(child.props.disabled) }];
      });

  const selected = options.find((option) => option.value === value);
  const hasLeading = Boolean(!open && selected?.leading);
  const emptyLabel = options.find((option) => option.value === '')?.label;
  const selectedIndex = options.findIndex((option) => option.value === value && !option.disabled);
  const firstOption = options.findIndex((option) => option.value !== '' && !option.disabled);
  const initialIndex = value && selectedIndex >= 0 ? selectedIndex : Math.max(0, firstOption);
  const normalized = searchableText(query);
  const filtered = normalized
    ? options.filter((option) =>
        option.value !== '' &&
        searchableText(`${option.label} ${option.subtitle ?? ''} ${option.keywords ?? ''}`).includes(normalized))
    : options;
  const activeIndex = Math.min(active, filtered.length - 1);
  const close = () => { setOpen(false); setQuery(''); };
  const choose = (index: number) => {
    const option = filtered[index];
    if (!option || option.disabled) return;
    if (option.value !== value) onValueChange(option.value);
    close();
  };

  useEscapeLayer({ active: open && !disabled, onDismiss: close });
  useEffect(() => {
    if (open && activeIndex >= 0) {
      document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [open, activeIndex, listId]);

  return (
    <div className={`relative ${containerClassName ?? ''}`} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) close();
    }}>
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      {hasLeading && (
        <span className="pointer-events-none absolute start-2.5 top-1/2 z-10 flex -translate-y-1/2 items-center">
          {selected?.leading}
        </span>
      )}
      <input
        id={id}
        role="combobox"
        type="text"
        autoComplete="off"
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={open && !disabled}
        aria-controls={open && !disabled ? listId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        data-validation-field={validationField}
        disabled={disabled}
        className={`${className ?? 'shipper-input px-3'} w-full pe-9 ${hasLeading ? 'ps-11' : ''}`}
        value={open && !disabled ? query : (value ? (selected?.label ?? '') : '')}
        placeholder={emptyPrompt || emptyLabel || t(open ? 'select.searchPlaceholder' : 'select.choosePlaceholder')}
        onFocus={() => { if (!disabled) { setQuery(''); setActive(initialIndex); setOpen(true); } }}
        onClick={() => { if (!disabled && !open) { setActive(initialIndex); setOpen(true); } }}
        onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.preventDefault(); event.stopPropagation(); close();
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) { setOpen(true); setActive(0); return; }
            const direction = event.key === 'ArrowDown' ? 1 : -1;
            let next = activeIndex;
            for (let i = 0; i < filtered.length; i++) {
              next = (next + direction + filtered.length) % filtered.length;
              if (!filtered[next].disabled) { setActive(next); break; }
            }
          } else if (event.key === 'Enter') {
            event.preventDefault();
            if (open) choose(activeIndex);
            else { setQuery(''); setActive(initialIndex); setOpen(true); }
          } else if (!open && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault(); setQuery(event.key); setActive(0); setOpen(true);
          }
        }}
      />
      <AppIcon name="chevronDown" size="sm" className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-ink-muted" />
      {open && !disabled && (
        <ul id={listId} role="listbox" className={`absolute z-30 max-h-64 w-full overflow-auto rounded-[12px] border border-line-subtle bg-surface p-1 shadow-lg ${placement === 'above' ? 'bottom-full mb-1' : 'top-full mt-1'}`}>
          {filtered.map((option, index) => (
            <li key={option.value} id={`${listId}-${index}`} role="option"
              aria-selected={option.value === value} aria-disabled={option.disabled || undefined}
              className={`flex items-center justify-between gap-2.5 rounded-[8px] px-2.5 py-2 text-start text-[13.5px] ${index === activeIndex ? 'bg-primary-soft text-primary-text' : 'text-ink'} ${option.disabled ? 'opacity-50' : 'cursor-pointer hover:bg-surface-subtle'}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => { if (!option.disabled) setActive(index); }}
              onClick={() => choose(index)}>
              <span className="flex min-w-0 items-center gap-2.5">
                {option.leading && <span className="shrink-0">{option.leading}</span>}
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{option.label}</span>
                  {option.subtitle && (
                    <span className="block truncate text-[11.5px] font-normal text-ink-muted">{option.subtitle}</span>
                  )}
                </span>
              </span>
              {option.badge && <span className="shrink-0">{option.badge}</span>}
            </li>
          ))}
          {filtered.length === 0 && <li className="px-3 py-2 text-[13px] text-ink-muted">{t('select.noResults')}</li>}
        </ul>
      )}
    </div>
  );
}
