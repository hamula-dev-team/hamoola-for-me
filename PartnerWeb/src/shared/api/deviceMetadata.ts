const DEVICE_ID_STORAGE_KEY = 'hamoola_partnerweb_device_id';

export interface PartnerDeviceMetadataHeaders {
  'X-Client-Platform': 'WEB';
  'X-Device-Id': string;
  'X-Device-Name': string;
  'X-Device-Model': string;
  'X-Device-Os': string;
}

export function getOrCreatePartnerDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim()) {
      return existing.trim();
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'web-browser';
  }
}

function detectBrowserName(ua: string): string {
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\//i.test(ua) || /Opera/i.test(ua)) return 'Opera';
  if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) return 'Chrome';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
  return 'Web Browser';
}

function detectOsName(ua: string, platform: string): string {
  if (/Windows/i.test(ua) || /Win/i.test(platform)) return 'Windows';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Mac OS X|Macintosh/i.test(ua) || /Mac/i.test(platform)) return 'macOS';
  if (/Linux/i.test(ua) || /Linux/i.test(platform)) return 'Linux';
  return 'Web OS';
}

function detectDeviceModel(ua: string): string {
  if (/iPad|Tablet/i.test(ua)) return 'Tablet';
  if (/Mobile|iPhone|Android/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

export function getPartnerDeviceHeaders(): PartnerDeviceMetadataHeaders {
  if (typeof navigator === 'undefined') {
    return {
      'X-Client-Platform': 'WEB',
      'X-Device-Id': 'web-browser',
      'X-Device-Name': 'Web Browser',
      'X-Device-Model': 'Desktop',
      'X-Device-Os': 'Web OS',
    };
  }

  const ua = navigator.userAgent ?? '';
  const platform = navigator.platform ?? '';
  const browser = detectBrowserName(ua);
  const os = detectOsName(ua, platform);
  const model = detectDeviceModel(ua);

  return {
    'X-Client-Platform': 'WEB',
    'X-Device-Id': getOrCreatePartnerDeviceId(),
    'X-Device-Name': `${browser} on ${os}`,
    'X-Device-Model': model,
    'X-Device-Os': os,
  };
}
