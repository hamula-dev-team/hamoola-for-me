import { useCallback, useEffect, useState } from 'react';

export type TableDensity = 'compact' | 'normal' | 'spacious';
export type SortDirection = 'asc' | 'desc' | null;

export interface TableSortState {
  key: string;
  direction: SortDirection;
}

const DENSITY_STORAGE_KEY = 'hamoola.admin.tableDensity';
const DENSITY_EVENT = 'hamoola:table-density-change';

export function readStoredTableDensity(): TableDensity {
  try {
    const raw = window.localStorage.getItem(DENSITY_STORAGE_KEY);
    if (raw === 'compact' || raw === 'normal' || raw === 'spacious') return raw;
  } catch {
    // Ignore storage read errors cleanly.
  }
  return 'normal';
}

export function applyGlobalTableDensity(density: TableDensity): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.tableDensity = density;
  }
}

export function setGlobalTableDensity(density: TableDensity): void {
  try {
    window.localStorage.setItem(DENSITY_STORAGE_KEY, density);
  } catch {
    // Ignore storage write errors cleanly.
  }
  applyGlobalTableDensity(density);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<TableDensity>(DENSITY_EVENT, { detail: density }));
  }
}

function readJsonRecord<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    return parsed !== null && typeof parsed === 'object' ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonRecord(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

/** Shared hook managing global table density plus per-table sorting, column visibility, and resized widths. */
export function useTablePreferences(tableId: string) {
  const widthsKey = `hamoola.admin.tableWidths.${tableId}`;
  const hiddenKey = `hamoola.admin.tableHidden.${tableId}`;

  const [density, setDensityState] = useState<TableDensity>(() => {
    const initial = readStoredTableDensity();
    applyGlobalTableDensity(initial);
    return initial;
  });
  const [sortState, setSortState] = useState<TableSortState>({ key: '', direction: null });
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>(() =>
    readJsonRecord<Record<string, number>>(widthsKey, {}),
  );
  const [hiddenColumns, setHiddenColumns] = useState<string[]>(() => {
    const raw = readJsonRecord<unknown>(hiddenKey, []);
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  });

  useEffect(() => {
    const handler = (ev: Event) => {
      const next = (ev as CustomEvent<TableDensity>).detail;
      if (next === 'compact' || next === 'normal' || next === 'spacious') {
        setDensityState(next);
      }
    };
    window.addEventListener(DENSITY_EVENT, handler);
    return () => window.removeEventListener(DENSITY_EVENT, handler);
  }, []);

  const setDensity = useCallback((next: TableDensity) => {
    setDensityState(next);
    setGlobalTableDensity(next);
  }, []);

  const toggleSort = useCallback((key: string) => {
    setSortState((prev) => {
      if (prev.key !== key) return { key, direction: 'asc' };
      if (prev.direction === 'asc') return { key, direction: 'desc' };
      return { key: '', direction: null };
    });
  }, []);

  const setColumnWidth = useCallback(
    (key: string, widthPx: number) => {
      const clamped = Math.max(76, Math.min(640, Math.round(widthPx)));
      setColumnWidths((prev) => {
        const next = { ...prev, [key]: clamped };
        writeJsonRecord(widthsKey, next);
        return next;
      });
    },
    [widthsKey],
  );

  const resetColumnWidths = useCallback(() => {
    setColumnWidths({});
    try {
      window.localStorage.removeItem(widthsKey);
    } catch {
      // Ignore storage errors cleanly.
    }
  }, [widthsKey]);

  const toggleColumnVisibility = useCallback(
    (key: string) => {
      setHiddenColumns((prev) => {
        const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
        writeJsonRecord(hiddenKey, next);
        return next;
      });
    },
    [hiddenKey],
  );

  const showAllColumns = useCallback(() => {
    setHiddenColumns([]);
    try {
      window.localStorage.removeItem(hiddenKey);
    } catch {
      // Ignore storage errors cleanly.
    }
  }, [hiddenKey]);

  const isColumnVisible = useCallback(
    (key: string) => !hiddenColumns.includes(key),
    [hiddenColumns],
  );

  const hasCustomWidths = Object.keys(columnWidths).length > 0;

  return {
    density,
    setDensity,
    sortState,
    toggleSort,
    columnWidths,
    setColumnWidth,
    resetColumnWidths,
    hasCustomWidths,
    hiddenColumns,
    isColumnVisible,
    toggleColumnVisibility,
    showAllColumns,
  };
}

/** Deterministic client-side sorter supporting numbers, dates, booleans, and Arabic/Latin strings. */
export function sortTableRows<T>(
  rows: readonly T[],
  sortState: TableSortState,
  accessors: Record<string, (row: T) => string | number | boolean | null | undefined>,
  locale = 'ar',
): T[] {
  if (!sortState.key || !sortState.direction) return [...rows];
  const getter = accessors[sortState.key];
  if (!getter) return [...rows];

  const dir = sortState.direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = getter(a);
    const vb = getter(b);
    if (va === vb) return 0;
    if (va === null || va === undefined || va === '') return 1;
    if (vb === null || vb === undefined || vb === '') return -1;
    if (typeof va === 'number' && typeof vb === 'number') {
      return (va - vb) * dir;
    }
    if (typeof va === 'boolean' && typeof vb === 'boolean') {
      return (Number(va) - Number(vb)) * dir;
    }
    return String(va).localeCompare(String(vb), locale, { numeric: true, sensitivity: 'base' }) * dir;
  });
}
