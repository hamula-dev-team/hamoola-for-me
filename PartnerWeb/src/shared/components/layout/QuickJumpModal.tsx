import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PartnerNavItem } from '../../config/navigationMap.ts';
import {
  useEscapeLayer,
  useFocusRestore,
} from '../../keyboard/useEscapeLayer.ts';
import { AppIcon } from '../icons/AppIcon.tsx';

export interface QuickJumpModalProps {
  open: boolean;
  query: string;
  items: PartnerNavItem[];
  onChangeQuery: (value: string) => void;
  onSelectPath: (path: string) => void;
  onOpenShortcutsHelp?: () => void;
  onClose: () => void;
}

/**
 * Keyboard-first Ctrl/Cmd+K quick jump dialog supporting Arabic/English layout-safe
 * invocation, ArrowUp/ArrowDown/Home/End navigation, Enter activation, and LIFO Escape.
 */
export function QuickJumpModal({
  open,
  query,
  items,
  onChangeQuery,
  onSelectPath,
  onOpenShortcutsHelp,
  onClose,
}: QuickJumpModalProps) {
  const { t } = useTranslation('common');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  useEscapeLayer({ active: open, onDismiss: onClose });
  useFocusRestore(open);

  if (!open) return null;

  const activeIndex =
    items.length === 0 ? -1 : Math.min(highlightedIndex, items.length - 1);
  const activeOptionId =
    activeIndex >= 0
      ? `partner-quick-jump-item-${items[activeIndex].id}`
      : undefined;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (items.length === 0 || event.nativeEvent.isComposing) return;

    const code = event.code;
    if (code === 'ArrowDown' || (!code && event.key === 'ArrowDown')) {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % items.length);
    } else if (code === 'ArrowUp' || (!code && event.key === 'ArrowUp')) {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (code === 'Home' || (!code && event.key === 'Home')) {
      event.preventDefault();
      setHighlightedIndex(0);
    } else if (code === 'End' || (!code && event.key === 'End')) {
      event.preventDefault();
      setHighlightedIndex(items.length - 1);
    } else if (
      (code === 'Enter' ||
        code === 'NumpadEnter' ||
        (!code && event.key === 'Enter')) &&
      activeIndex >= 0
    ) {
      event.preventDefault();
      onSelectPath(items[activeIndex].path);
    }
  };

  return (
    <div
      className="partner-backdrop-in fixed inset-0 z-50 flex items-start justify-center bg-scrim p-4 pt-20 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={t('shell.quickSearchTitle')}
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        className="partner-modal-panel w-full max-w-lg overflow-hidden rounded-[16px] border border-line-subtle bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-line-subtle px-4 py-3">
          <AppIcon name="search" size="sm" className="text-ink-muted" />
          <input
            id="partner-quick-jump-search"
            name="partnerQuickJumpQuery"
            type="text"
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="partner-quick-jump-listbox"
            aria-activedescendant={activeOptionId}
            value={query}
            onChange={(e) => {
              setHighlightedIndex(0);
              onChangeQuery(e.target.value);
            }}
            placeholder={t('shell.quickSearchInputPlaceholder')}
            className="w-full bg-transparent text-[14.5px] font-medium text-ink outline-none placeholder:text-ink-faint"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t('actions.close')}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-ink-muted hover:bg-canvas"
          >
            <AppIcon name="close" size="xs" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13.5px] text-ink-muted">
              {t('shell.quickSearchEmpty')}
            </p>
          ) : (
            <ul
              id="partner-quick-jump-listbox"
              role="listbox"
              className="space-y-1"
            >
              {items.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <li
                    key={item.id}
                    id={`partner-quick-jump-item-${item.id}`}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => onSelectPath(item.path)}
                      className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] px-3 py-2 text-start text-[14px] font-semibold transition-colors ${
                        isSelected
                          ? 'bg-primary-soft text-primary-text'
                          : 'text-ink hover:bg-primary-soft/60 hover:text-primary-text'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <AppIcon name={item.icon} size="sm" />
                        <span>{t(item.labelKey)}</span>
                      </span>
                      {item.badge === 'planned' && (
                        <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                          {t('shell.plannedBadge')}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <footer className="flex items-center justify-between gap-2 border-t border-line-subtle bg-surface-subtle px-4 py-2 text-[11.5px] text-ink-muted">
          <div className="flex items-center gap-3">
            <span>↑↓ {t('shortcuts.hintNavigate')}</span>
            <span>Enter {t('shortcuts.hintSelect')}</span>
          </div>
          {onOpenShortcutsHelp && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShortcutsHelp();
              }}
              className="cursor-pointer font-semibold hover:text-primary-text"
            >
              <kbd
                dir="ltr"
                className="me-1 rounded border border-line bg-surface px-1 py-0.5 text-[10.5px]"
              >
                ?
              </kbd>
              <span>{t('shortcuts.hintHelp')}</span>
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
