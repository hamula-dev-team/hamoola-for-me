const DEVICE_ID_STORAGE_KEY = 'hamoola_shipperweb_device_id';

export function getOrCreateShipperDeviceId(): string {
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
  if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) return 'Chrome';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
  return 'Web Browser';
}

function detectOsName(ua: string, platform: string): string {
  const combined = `${ua} ${platform}`;
  if (/Windows/i.test(combined)) return 'Windows';
  if (/Mac OS X|Macintosh|MacIntel/i.test(combined)) return 'macOS';
  if (/Android/i.test(combined)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(combined)) return 'iOS';
  if (/Linux/i.test(combined)) return 'Linux';
  return 'Web';
}

export function getShipperDeviceMetadataHeaders(): Record<string, string> {
  const deviceId = getOrCreateShipperDeviceId();
  if (typeof navigator === 'undefined') {
    return {
      'X-Client-Platform': 'WEB',
      'X-Device-Id': deviceId,
      'X-Device-Name': 'Web Browser',
      'X-Device-Model': 'Web Browser',
      'X-Device-Os': 'Web',
    };
  }

  const ua = navigator.userAgent || '';
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
      ?.platform ||
    navigator.platform ||
    '';

  const browser = detectBrowserName(ua);
  const os = detectOsName(ua, platform);
  const deviceName = browser === 'Web Browser' ? `Web (${os})` : `${browser} on ${os}`;

  return {
    'X-Client-Platform': 'WEB',
    'X-Device-Id': deviceId,
    'X-Device-Name': deviceName,
    'X-Device-Model': browser,
    'X-Device-Os': os,
  };
}
