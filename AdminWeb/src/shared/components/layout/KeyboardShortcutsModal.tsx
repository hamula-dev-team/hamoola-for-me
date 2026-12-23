import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getModKeySymbol } from '../../keyboard/keyboardUtils.ts';
import { useEscapeLayer, useFocusRestore } from '../../keyboard/useEscapeLayer.ts';
import { AppIcon } from '../icons/AppIcon.tsx';

export interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShortcutItemSpec {
  id: string;
  keys: string[];
  labelKey: string;
}

/**
 * Context- and role-aware shortcuts reference modal triggered via `?` outside inputs.
 * Inspects active DOM context so page-specific shortcuts appear only when actually available.
 */
export function KeyboardShortcutsModal({
  open,
  onClose,
}: KeyboardShortcutsModalProps) {
  const { t } = useTranslation('common');
  const modKey = getModKeySymbol();

  useEscapeLayer({ active: open, onDismiss: onClose });
  useFocusRestore(open);

  const contextFlags = useMemo(() => {
    if (!open || typeof document === 'undefined') {
      return { hasSearch: false, hasSave: false, hasMap: false };
    }
    return {
      hasSearch:
        document.querySelectorAll('[data-shortcut-search="true"]').length === 1,
      hasSave:
        document.querySelectorAll('[data-shortcut-save="true"]').length > 0,
      hasMap:
        document.querySelectorAll('[data-shortcut-map="true"]').length > 0,
    };
  }, [open]);

  if (!open) return null;

  const generalItems: ShortcutItemSpec[] = [
    { id: 'quick-jump', keys: [modKey, 'K'], labelKey: 'shortcuts.quickJump' },
    ...(contextFlags.hasSearch
      ? [{ id: 'focus-search', keys: ['/'], labelKey: 'shortcuts.focusSearch' }]
      : []),
    { id: 'escape-layer', keys: ['Esc'], labelKey: 'shortcuts.closeTopLayer' },
    { id: 'open-help', keys: ['?'], labelKey: 'shortcuts.openHelp' },
  ];

  const pageItems: ShortcutItemSpec[] = [
    ...(contextFlags.hasSave
      ? [{ id: 'save-form', keys: [modKey, 'S'], labelKey: 'shortcuts.saveForm' }]
      : []),
    ...(contextFlags.hasMap
      ? [
          {
            id: 'map-fullscreen',
            keys: ['F'],
            labelKey: 'shortcuts.mapFullscreen',
          },
          { id: 'map-style', keys: ['M'], labelKey: 'shortcuts.mapMode' },
        ]
      : []),
  ];

  const renderGroup = (titleKey: string, items: ShortcutItemSpec[]) => (
    <div className="space-y-2">
      <h3 className="text-[12px] font-bold tracking-wide text-ink-muted">
        {t(titleKey)}
      </h3>
      <ul className="divide-y divide-line-subtle rounded-[12px] border border-line-subtle bg-surface-subtle">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-[13.5px]"
          >
            <span className="font-semibold text-ink">{t(item.labelKey)}</span>
            <span dir="ltr" className="inline-flex shrink-0 items-center gap-1">
              {item.keys.map((keyCap) => (
                <kbd
                  key={keyCap}
                  className="inline-flex min-w-[26px] items-center justify-center rounded-[6px] border border-line bg-surface px-1.5 py-0.5 text-[11.5px] font-bold text-ink-secondary shadow-2xs"
                >
                  {keyCap}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('shortcuts.title')}
      onClick={onClose}
      className="admin-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="admin-modal-panel w-full max-w-lg rounded-[18px] border border-line-subtle bg-surface p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3">
          <h2 className="text-[16.5px] font-bold text-ink">
            {t('shortcuts.title')}
          </h2>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label={t('actions.close')}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <AppIcon name="close" size="xs" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {renderGroup('shortcuts.groupGeneral', generalItems)}
          {pageItems.length > 0 &&
            renderGroup('shortcuts.groupPageContext', pageItems)}
        </div>
      </div>
    </div>
  );
}
