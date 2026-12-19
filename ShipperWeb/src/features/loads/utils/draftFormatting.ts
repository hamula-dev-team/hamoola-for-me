import type { TFunction } from 'i18next';

const HUB_KIND_I18N_KEY: Record<string, string> = {
  Port: 'loads:editor.locations.hubKindPort',
  BorderCrossing: 'loads:editor.locations.hubKindBorder',
  IndustrialZone: 'loads:editor.locations.hubKindIndustrial',
  DryPort: 'loads:editor.locations.hubKindDryPort',
};

/** Maps internal hub enum values to clean single-language labels (`Rule 11`). */
export function formatHubKindLabel(hubKind: string, t: TFunction): string {
  const key = HUB_KIND_I18N_KEY[hubKind] ?? 'loads:editor.locations.hubKindDefault';
  return t(key);
}

/** Formats ISO timestamps into concise tabular date/time strings without raw OS English AM/PM leaks in Arabic. */
export function formatCompactDateTime(iso: string, lang: 'ar' | 'en'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';

  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
  const rawHour = d.getHours();
  const minute = pad(d.getMinutes());
  const hour12 = pad(rawHour % 12 === 0 ? 12 : rawHour % 12);
  const period =
    lang === 'ar' ? (rawHour >= 12 ? 'م' : 'ص') : rawHour >= 12 ? 'PM' : 'AM';

  return `${datePart} · ${hour12}:${minute} ${period}`;
}

export function formatDraftRouteSummary(
  originLabel: string | null,
  destLabel: string | null,
  t: TFunction,
): string {
  const cleanOrigin = originLabel && originLabel !== '—' ? originLabel : null;
  const cleanDest = destLabel && destLabel !== '—' ? destLabel : null;

  if (!cleanOrigin && !cleanDest) {
    return t('loads:table.notSpecified');
  }
  if (cleanOrigin && !cleanDest) {
    return `${cleanOrigin} · ${t('loads:localSection.missingDestination')}`;
  }
  if (!cleanOrigin && cleanDest) {
    return cleanDest;
  }
  return `${cleanOrigin} ← ${cleanDest}`;
}
