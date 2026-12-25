import { type MouseEvent as ReactMouseEvent, useRef } from 'react';
import type { TableSortState } from '../../hooks/useTablePreferences.ts';

export interface ResizableSortableThProps {
  columnKey: string;
  label: string;
  sortState?: TableSortState;
  onToggleSort?: (key: string) => void;
  width?: number;
  onResize?: (key: string, widthPx: number) => void;
  className?: string;
  align?: 'center' | 'start';
}

/** Standard AdminWeb table header cell supporting smart centering, sorting arrows, and RTL-safe drag resizing. */
export function ResizableSortableTh({
  columnKey,
  label,
  sortState,
  onToggleSort,
  width,
  onResize,
  className = '',
  align = 'center',
}: ResizableSortableThProps) {
  const thRef = useRef<HTMLTableCellElement | null>(null);
  const isSorted = sortState?.key === columnKey && Boolean(sortState.direction);
  const sortDir = isSorted ? sortState?.direction : null;

  const handleResizeStart = (e: ReactMouseEvent<HTMLSpanElement>) => {
    if (!onResize || !thRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const startWidth = thRef.current.getBoundingClientRect().width;
    const isRtl =
      typeof document !== 'undefined' &&
      (document.documentElement.dir === 'rtl' || document.dir === 'rtl');

    const onMove = (moveEvent: MouseEvent) => {
      const delta = isRtl ? startX - moveEvent.clientX : moveEvent.clientX - startX;
      onResize(columnKey, startWidth + delta);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <th
      ref={thRef}
      scope="col"
      aria-sort={
        sortDir === 'asc'
          ? 'ascending'
          : sortDir === 'desc'
            ? 'descending'
            : undefined
      }
      style={width ? { width: `${width}px`, minWidth: `${width}px` } : undefined}
      className={`relative select-none whitespace-nowrap ${
        align === 'start' ? 'col-start' : 'text-center'
      } ${className}`}
    >
      {onToggleSort ? (
        <button
          type="button"
          onClick={() => onToggleSort(columnKey)}
          className={`inline-flex w-full cursor-pointer items-center gap-1 font-bold transition hover:text-primary-text ${
            align === 'start' ? 'justify-start' : 'justify-center'
          }`}
        >
          <span>{label}</span>
          <span
            aria-hidden="true"
            className={`text-[10px] leading-none transition ${
              sortDir ? 'text-primary-text opacity-100' : 'text-ink-faint opacity-60'
            }`}
          >
            {sortDir === 'asc' ? '▲' : sortDir === 'desc' ? '▼' : '↕'}
          </span>
        </button>
      ) : (
        <span>{label}</span>
      )}

      {onResize && (
        <span
          role="separator"
          aria-orientation="vertical"
          onMouseDown={handleResizeStart}
          className="admin-col-resizer"
        />
      )}
    </th>
  );
}
