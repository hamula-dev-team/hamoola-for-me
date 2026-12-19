import { Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useEscapeLayer } from '../../keyboard/useEscapeLayer.ts';
import { AppIcon } from '../icons/AppIcon.tsx';

interface SearchableSelectProps {
  id?: string;
  name?: string;
  value: string | number | null | undefined;
  onValueChange: (value: string) => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
  onFocus?: () => void;
  'aria-label'?: string;
  'data-validation-field'?: string;
}

function textContent(node: ReactNode): string {
  return Children.toArray(node).map((child) => {
    if (typeof child === 'string' || typeof child === 'number') return String(child);
    return isValidElement<{ children?: ReactNode }>(child) ? textContent(child.props.children) : '';
  }).join('');
}

function searchableText(value: string): string {
  return value.toLocaleLowerCase().normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();
}

/** Portal-local searchable selection, with a floating list for drawers and dialogs. */
export function SearchableSelect({
  id, name, value, onValueChange, children, disabled = false, className, onFocus,
  'aria-label': ariaLabel, 'data-validation-field': validationField,
}: SearchableSelectProps) {
  const { t } = useTranslation('common');
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const options = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ value: string | number; children: ReactNode; disabled?: boolean }>(child)
      || child.type !== 'option') return [];
    return [{ value: String(child.props.value), label: textContent(child.props.children), disabled: Boolean(child.props.disabled) }];
  });
  const selected = options.find((option) => option.value === String(value ?? ''));
  const emptyLabel = options.find((option) => option.value === '')?.label;
  const normalized = searchableText(query);
  const filtered = normalized
    ? options.filter((option) => option.value !== '' && searchableText(option.label).includes(normalized))
    : options;
  const activeIndex = Math.min(active, filtered.length - 1);
  const close = () => { setOpen(false); setQuery(''); };
  const show = () => {
    const selectedIndex = options.findIndex((option) => option === selected && option.value !== '' && !option.disabled);
    const firstIndex = options.findIndex((option) => option.value !== '' && !option.disabled);
    setActive(selectedIndex >= 0 ? selectedIndex : Math.max(0, firstIndex));
    setQuery('');
    setOpen(true);
  };
  const choose = (index: number) => {
    const option = filtered[index];
    if (!option || option.disabled) return;
    if (option.value !== String(value ?? '')) onValueChange(option.value);
    close();
  };

  useEscapeLayer({ active: open && !disabled, onDismiss: close });
  useLayoutEffect(() => {
    if (!open || disabled) return undefined;
    const position = () => {
      const input = inputRef.current;
      const list = listRef.current;
      if (!input || !list) return;
      const rect = input.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 8;
      const above = rect.top - 8;
      const flip = below < Math.min(240, list.scrollHeight) && above > below;
      const width = Math.min(rect.width, window.innerWidth - 16);
      Object.assign(list.style, {
        width: `${width}px`,
        left: `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`,
        top: flip ? 'auto' : `${rect.bottom + 4}px`,
        bottom: flip ? `${window.innerHeight - rect.top + 4}px` : 'auto',
        maxHeight: `${Math.max(48, Math.min(240, flip ? above : below))}px`,
      });
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open, disabled, query]);
  useEffect(() => {
    if (open && activeIndex >= 0) {
      document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [open, activeIndex, listId]);

  return (
    <div className="relative" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) close();
    }}>
      {name && <input type="hidden" name={name} value={value ?? ''} disabled={disabled} />}
      <input ref={inputRef} id={id} role="combobox" type="text" autoComplete="off"
        aria-label={ariaLabel} aria-autocomplete="list" aria-expanded={open && !disabled}
        aria-controls={open && !disabled ? listId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        data-validation-field={validationField} disabled={disabled}
        className={`${className ?? 'partner-input px-3'} w-full pe-9`}
        value={open && !disabled ? query : (selected?.label ?? '')}
        placeholder={open ? t('select.searchPlaceholder') : (emptyLabel || t('select.searchPlaceholder'))}
        onFocus={() => { onFocus?.(); if (!disabled) show(); }}
        onClick={() => { if (!disabled && !open) show(); }}
        onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.preventDefault(); event.stopPropagation(); close();
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) { show(); return; }
            const direction = event.key === 'ArrowDown' ? 1 : -1;
            let next = activeIndex;
            for (let i = 0; i < filtered.length; i++) {
              next = (next + direction + filtered.length) % filtered.length;
              if (!filtered[next].disabled) { setActive(next); break; }
            }
          } else if (event.key === 'Enter') {
            event.preventDefault();
            if (open) choose(activeIndex); else show();
          } else if (!open && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault(); setQuery(event.key); setActive(0); setOpen(true);
          }
        }} />
      <AppIcon name="chevronDown" size="sm" className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-ink-muted" />
      {open && !disabled && createPortal(
        <ul ref={listRef} id={listId} role="listbox" className="fixed z-[1000] overflow-auto rounded-[12px] border border-line-subtle bg-surface p-1 shadow-lg">
          {filtered.map((option, index) => (
            <li key={option.value} id={`${listId}-${index}`} role="option"
              aria-selected={option.value === String(value ?? '')} aria-disabled={option.disabled || undefined}
              className={`rounded-[8px] px-3 py-2 text-start text-[13.5px] ${index === activeIndex ? 'bg-primary-soft text-primary-text' : 'text-ink'} ${option.disabled ? 'opacity-50' : 'cursor-pointer'}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => { if (!option.disabled) setActive(index); }}
              onClick={() => choose(index)}>{option.label}</li>
          ))}
          {filtered.length === 0 && <li className="px-3 py-2 text-[13px] text-ink-muted">{t('select.noResults')}</li>}
        </ul>, document.body,
      )}
    </div>
  );
}
