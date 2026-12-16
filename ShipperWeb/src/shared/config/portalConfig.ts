function cleanUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  return trimmed.replace(/\/+$/, '');
}

export function getMainWebUrl(): string | null {
  return cleanUrl(import.meta.env.VITE_MAIN_WEB_URL);
}

export function getApiBaseUrl(): string {
  const raw = cleanUrl(import.meta.env.VITE_API_BASE_URL);
  if (!raw) return '';
  return raw.endsWith('/api') ? raw.slice(0, -4) : raw;
}
