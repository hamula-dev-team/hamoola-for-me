import { getActiveWebTheme } from '../theme/useTheme.ts';

export type TargetPortalKey = 'shipper' | 'partner';
export type PortalIntent = 'login' | 'register';

function normalizeBaseUrl(rawValue: string | undefined): string | null {
  const clean = rawValue?.trim();
  if (!clean) return null;
  return clean.replace(/\/+$/, '');
}

export function getPortalUrl(
  portal: TargetPortalKey,
  intent?: PortalIntent,
): string | null {
  const baseUrl =
    portal === 'shipper'
      ? normalizeBaseUrl(import.meta.env.VITE_SHIPPER_WEB_URL)
      : normalizeBaseUrl(import.meta.env.VITE_PARTNER_WEB_URL);

  if (!baseUrl) return null;
  const target = intent ? `${baseUrl}/${intent}` : baseUrl;
  const theme = getActiveWebTheme();
  return `${target}?theme=${theme}`;
}
