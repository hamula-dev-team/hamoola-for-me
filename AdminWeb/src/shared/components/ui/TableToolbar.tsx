import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableDensity } from '../../hooks/useTablePreferences.ts';
import { AppIcon } from '../icons/AppIcon.tsx';

export interface TableColumnOption {
  key: string;
  label: string;
  locked?: boolean;
}

export interface TableToolbarProps {
  density: TableDensity;
  onChangeDensity: (next: TableDensity) => void;
  columns?: readonly TableColumnOption[];
  hiddenColumns?: readonly string[];
  onToggleColumn?: (key: string) => void;
  onShowAllColumns?: () => void;
  hasCustomWidths?: boolean;
  onResetWidths?: () => void;
  totalCount?: number;
}

const DENSITIES: readonly TableDensity[] = ['compact', 'normal', 'spacious'] as const;

/** Compact toolbar offering global table density, column visibility toggles, and column-width reset. */
export function TableToolbar({
  density,
  onChangeDensity,
  columns,
  hiddenColumns = [],
  onToggleColumn,
  onShowAllColumns,
  hasCustomWidths = false,
  onResetWidths,
  totalCount,
}: TableToolbarProps) {
  const { t } = useTranslation('common');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle bg-surface-subtle/50 px-3.5 py-2">
      <div className="flex items-center gap-2 text-[12px] font-semibold text-ink-muted">
        {typeof totalCount === 'number' && (
          <span className="tabular-nums">
            {t('table.rowsCount', { count: totalCount })}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Global Density Switcher */}
        <div
          role="group"
          aria-label={t('table.density')}
          className="inline-flex h-8 items-center rounded-[9px] border border-line-subtle bg-surface p-0.5"
        >
          {DENSITIES.map((d) => {
            const active = density === d;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeDensity(d)}
                className={`cursor-pointer rounded-[6px] px-2.5 py-1 text-[11.5px] font-bold transition ${
                  active
                    ? 'bg-primary text-on-accent'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t(`table.${d}`)}
              </button>
            );
          })}
        </div>

        {/* Column Visibility Picker */}
        {columns && columns.length > 0 && onToggleColumn && (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="admin-btn-press inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] border border-line bg-surface px-2.5 text-[12px] font-semibold text-ink-body hover:bg-surface-subtle"
            >
              <AppIcon name="sliders" size="xs" />
              <span>{t('table.columns')}</span>
              {hiddenColumns.length > 0 && (
                <span
                  dir="ltr"
                  className="rounded-full bg-primary-soft px-1.5 font-mono text-[10px] font-bold text-primary-text tabular-nums"
                >
                  {columns.length - hiddenColumns.length}/{columns.length}
                </span>
              )}
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute end-0 z-30 mt-1.5 w-52 overflow-hidden rounded-[12px] border border-line bg-surface p-1.5 shadow-lg"
              >
                <div className="max-h-60 space-y-0.5 overflow-y-auto">
                  {columns.map((col) => {
                    const visible = !hiddenColumns.includes(col.key);
                    return (
                      <label
                        key={col.key}
                        className={`flex items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-[12.5px] font-semibold ${
                          col.locked
                            ? 'cursor-not-allowed opacity-60'
                            : 'cursor-pointer hover:bg-surface-subtle'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={visible}
                          disabled={col.locked}
                          onChange={() => onToggleColumn(col.key)}
                          className="h-3.5 w-3.5 rounded border-line text-primary focus:ring-primary"
                        />
                        <span className="truncate text-ink">{col.label}</span>
                      </label>
                    );
                  })}
                </div>

                {hiddenColumns.length > 0 && onShowAllColumns && (
                  <button
                    type="button"
                    onClick={onShowAllColumns}
                    className="mt-1 w-full cursor-pointer rounded-[8px] border-t border-line-subtle px-2.5 pt-2 pb-1 text-center text-[11.5px] font-bold text-primary-text hover:bg-primary-soft"
                  >
                    {t('table.showAll')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Reset Custom Column Widths */}
        {hasCustomWidths && onResetWidths && (
          <button
            type="button"
            onClick={onResetWidths}
            title={t('table.resetWidths')}
            className="admin-btn-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-line-subtle bg-surface px-2.5 text-[11.5px] font-semibold text-ink-muted hover:border-line hover:text-ink"
          >
            <AppIcon name="rotateCcw" size="xs" />
            <span>{t('table.resetWidths')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
