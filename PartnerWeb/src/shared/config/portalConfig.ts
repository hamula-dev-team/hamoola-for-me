function normalizeUrl(raw: string | undefined): string | null {
  const clean = raw?.trim();
  if (!clean) return null;
  return clean.replace(/\/+$/, '');
}

export function getMainWebUrl(): string | null {
  return normalizeUrl(import.meta.env.VITE_MAIN_WEB_URL);
}

export function getApiBaseUrl(): string {
  return normalizeUrl(import.meta.env.VITE_API_BASE_URL) ?? 'http://localhost:5000/api';
}
