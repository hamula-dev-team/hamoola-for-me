import type { SVGProps } from 'react';

export type AppIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export type AppIconName =
  | 'shipperCubeBrand'
  | 'flagYe'
  | 'flagSa'
  | 'flagAe'
  | 'flagOm'
  | 'globe'
  | 'lock'
  | 'eye'
  | 'eyeOff'
  | 'phone'
  | 'chevronDown'
  | 'arrowForward'
  | 'check'
  | 'checkCircle'
  | 'pencil'
  | 'upload'
  | 'shieldAlert'
  | 'shieldCheck'
  | 'sparkleUpgrade'
  | 'home'
  | 'packageBox'
  | 'fileText'
  | 'building'
  | 'plusCircle'
  | 'clock'
  | 'logout'
  | 'close'
  | 'menu'
  | 'helpCircle'
  | 'userCircle'
  | 'sun'
  | 'moon'
  | 'idCard'
  | 'documentLines'
  | 'photoGallery'
  | 'camera'
  | 'alertCircle'
  | 'idFrontPlaceholder'
  | 'idBackPlaceholder'
  | 'selfieWithIdPlaceholder';

const SIZE_MAP: Record<AppIconSize, number> = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  '2xl': 48,
};

export interface AppIconProps
  extends Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> {
  name: AppIconName;
  size?: AppIconSize;
  customSize?: number;
  color?: string;
  strokeWidth?: number;
}

export function AppIcon({
  name,
  size = 'md',
  customSize,
  color = 'currentColor',
  strokeWidth = 1.85,
  className = '',
  ...rest
}: AppIconProps) {
  const px = customSize ?? SIZE_MAP[size];

  if (name === 'idFrontPlaceholder') {
    return (
      <svg
        width={px}
        height={Math.round(px * 0.64)}
        viewBox="0 0 120 76"
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
        {...rest}
      >
        <rect x="6" y="6" width="108" height="64" rx="8" />
        <rect x="74" y="18" width="28" height="32" rx="4" />
        <circle cx="88" cy="30" r="6" />
        <path d="M79 47c2-5 5.5-7.5 9-7.5s7 2.5 9 7.5" />
        <path d="M18 22h42M18 33h34M18 44h42M18 55h26" />
      </svg>
    );
  }

  if (name === 'idBackPlaceholder') {
    return (
      <svg
        width={px}
        height={Math.round(px * 0.64)}
        viewBox="0 0 120 76"
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
        {...rest}
      >
        <rect x="6" y="6" width="108" height="64" rx="8" />
        <path d="M6 21h108" />
        <rect x="76" y="34" width="26" height="22" rx="3" />
        <path d="M18 36h44M18 46h36M18 56h28" />
      </svg>
    );
  }

  if (name === 'selfieWithIdPlaceholder') {
    return (
      <svg
        width={px}
        height={Math.round(px * 0.64)}
        viewBox="0 0 120 76"
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
        {...rest}
      >
        <circle cx="44" cy="24" r="12" />
        <path d="M20 66c3-13 12-20 24-20s21 7 24 20" />
        <rect x="64" y="34" width="44" height="28" rx="4" />
        <circle cx="76" cy="46" r="4" />
        <path d="M70 57c1.4-3.2 3.5-4.8 6-4.8s4.6 1.6 6 4.8" />
        <path d="M87 43h14M87 50h14M87 57h9" />
      </svg>
    );
  }

  if (name === 'shipperCubeBrand') {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 36 36"
        fill="none"
        stroke={color}
        strokeWidth="2.1"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden="true"
        className={className}
        {...rest}
      >
        <path d="M18 3.5L30.5 10.5V25.5L18 32.5L5.5 25.5V10.5L18 3.5Z" />
        <path d="M5.5 10.5L18 17.5L30.5 10.5" />
        <path d="M18 17.5V32.5" />
        <path d="M12 7L24 14" />
      </svg>
    );
  }

  if (name === 'flagYe') {
    return (
      <svg
        width={px}
        height={Math.round(px * 0.72)}
        viewBox="0 0 28 20"
        aria-hidden="true"
        className={`rounded-[3px] ring-1 ring-black/10 ${className}`}
        {...rest}
      >
        <rect width="28" height="6.67" fill="#CE1126" />
        <rect y="6.67" width="28" height="6.66" fill="#FFFFFF" />
        <rect y="13.33" width="28" height="6.67" fill="#0F172A" />
      </svg>
    );
  }

  if (name === 'flagSa') {
    return (
      <svg
        width={px}
        height={Math.round(px * 0.72)}
        viewBox="0 0 28 20"
        aria-hidden="true"
        className={`rounded-[3px] ring-1 ring-black/10 ${className}`}
        {...rest}
      >
        <rect width="28" height="20" fill="#15803D" />
        <path
          d="M7 7.5h14M9 10.5h10M7 14h14"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (name === 'flagAe') {
    return (
      <svg
        width={px}
        height={Math.round(px * 0.72)}
        viewBox="0 0 28 20"
        aria-hidden="true"
        className={`rounded-[3px] ring-1 ring-black/10 ${className}`}
        {...rest}
      >
        <rect width="7" height="20" fill="#DC2626" />
        <rect x="7" width="21" height="6.67" fill="#15803D" />
        <rect x="7" y="6.67" width="21" height="6.66" fill="#FFFFFF" />
        <rect x="7" y="13.33" width="21" height="6.67" fill="#0F172A" />
      </svg>
    );
  }

  if (name === 'flagOm') {
    return (
      <svg
        width={px}
        height={Math.round(px * 0.72)}
        viewBox="0 0 28 20"
        aria-hidden="true"
        className={`rounded-[3px] ring-1 ring-black/10 ${className}`}
        {...rest}
      >
        <rect width="28" height="6.67" fill="#FFFFFF" />
        <rect y="6.67" width="28" height="6.66" fill="#DC2626" />
        <rect y="13.33" width="28" height="6.67" fill="#15803D" />
        <rect width="8" height="20" fill="#DC2626" />
      </svg>
    );
  }

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...rest}
    >
      {name === 'globe' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8" />
          <path d="M3.6 15h16.8" />
          <path d="M12 3a13.5 13.5 0 0 1 0 18" />
          <path d="M12 3a13.5 13.5 0 0 0 0 18" />
        </>
      )}

      {name === 'lock' && (
        <>
          <rect x="5" y="11" width="14" height="10" rx="2.5" />
          <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
        </>
      )}

      {name === 'eye' && (
        <>
          <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" />
          <circle cx="12" cy="12" r="2.8" />
        </>
      )}

      {name === 'eyeOff' && (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2.5 2.5 0 0 0 3.4 3.4" />
          <path d="M6.4 6.7C3.9 8.4 2 12 2 12s3.8 6.5 10 6.5c2 0 3.7-.5 5.2-1.3" />
          <path d="M14.3 5.8C13.6 5.6 12.8 5.5 12 5.5 5.8 5.5 2 12 2 12" />
          <path d="M18.9 14.9C20.8 13.4 22 12 22 12s-1.5-2.6-4-4.5" />
        </>
      )}

      {name === 'phone' && (
        <path d="M21 16.9v2.6a2 2 0 0 1-2.2 2 19.6 19.6 0 0 1-8.5-3 19.3 19.3 0 0 1-6-6 19.6 19.6 0 0 1-3-8.6A2 2 0 0 1 3.3 1.7h2.6a2 2 0 0 1 2 1.7 12.6 12.6 0 0 0 .7 2.8 2 2 0 0 1-.4 2.1L7 9.5a15.8 15.8 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.4 12.6 12.6 0 0 0 2.8.7 2 2 0 0 1 1.9 2.3Z" />
      )}

      {name === 'chevronDown' && <path d="M6 9l6 6 6-6" />}

      {name === 'arrowForward' && (
        <>
          <path d="M5 12h14" />
          <path d="M13 6l6 6-6 6" />
        </>
      )}

      {name === 'check' && <path d="M5 12.5l4.2 4.2L19 7" />}

      {name === 'checkCircle' && (
        <>
          <circle cx="12" cy="12" r="9.5" />
          <path d="M8.5 12.3l2.3 2.3 4.8-4.8" />
        </>
      )}

      {name === 'pencil' && (
        <>
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" />
          <path d="M14 6l4 4" />
        </>
      )}

      {name === 'upload' && (
        <>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <path d="M17 8l-5-5-5 5" />
          <path d="M12 3v12" />
        </>
      )}

      {name === 'shieldAlert' && (
        <>
          <path d="M12 3l7 3v5.5c0 4.5-3 8.2-7 9.5-4-1.3-7-5-7-9.5V6l7-3Z" />
          <path d="M12 8.5v4.2" />
          <path d="M12 16h.01" />
        </>
      )}

      {name === 'shieldCheck' && (
        <>
          <path d="M12 3l7 3v5.5c0 4.5-3 8.2-7 9.5-4-1.3-7-5-7-9.5V6l7-3Z" />
          <path d="M9.2 12.2l1.9 1.9 3.8-4" />
        </>
      )}

      {name === 'sparkleUpgrade' && (
        <>
          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
          <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
        </>
      )}

      {name === 'home' && (
        <>
          <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5Z" />
        </>
      )}

      {name === 'packageBox' && (
        <>
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
          <path d="M12 12l8-4.5" />
          <path d="M12 12v9" />
          <path d="M12 12L4 7.5" />
          <path d="M16 5.25l-8 4.5" />
        </>
      )}

      {name === 'fileText' && (
        <>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8" />
          <path d="M8 17h5" />
        </>
      )}

      {name === 'building' && (
        <>
          <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
          <path d="M16 10h4v11" />
          <path d="M2 21h20" />
          <path d="M8 7h4M8 11h4M8 15h4" />
        </>
      )}

      {name === 'plusCircle' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8" />
          <path d="M8 12h8" />
        </>
      )}

      {name === 'clock' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )}

      {name === 'logout' && (
        <>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="M16 17l5-5-5-5" />
          <path d="M21 12H9" />
        </>
      )}

      {name === 'close' && (
        <>
          <path d="M6 6l12 12" />
          <path d="M18 6L6 18" />
        </>
      )}

      {name === 'menu' && (
        <>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </>
      )}

      {name === 'helpCircle' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.2a2.5 2.5 0 0 1 4.9.8c0 1.6-2.4 2-2.4 3.5" />
          <path d="M12 17h.01" />
        </>
      )}

      {name === 'userCircle' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="9.5" r="2.8" />
          <path d="M7.5 18.2c1-2.1 2.7-3.2 4.5-3.2s3.5 1.1 4.5 3.2" />
        </>
      )}

      {name === 'sun' && (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
        </>
      )}

      {name === 'moon' && (
        <path d="M20.2 14.4A8.2 8.2 0 0 1 9.6 3.8a8.4 8.4 0 1 0 10.6 10.6Z" />
      )}

      {name === 'idCard' && (
        <>
          <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
          <circle cx="8.5" cy="11.5" r="2.1" />
          <path d="M5.5 16.5c.8-1.7 1.8-2.4 3-2.4s2.2.7 3 2.4" />
          <path d="M14 10h4.5M14 13.5h4.5" />
        </>
      )}

      {name === 'documentLines' && (
        <>
          <path d="M6.5 3.5h8L18.5 7.5v13a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 20.5V5a1.5 1.5 0 0 1 1.5-1.5Z" />
          <path d="M14 3.5V8h4.5" />
          <path d="M8.5 12h7M8.5 15.5h7M8.5 19h4.5" />
        </>
      )}

      {name === 'photoGallery' && (
        <>
          <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path d="M21 15l-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18" />
        </>
      )}

      {name === 'camera' && (
        <>
          <path d="M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9Z" />
          <circle cx="12" cy="13" r="3.2" />
        </>
      )}

      {name === 'alertCircle' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4.5" />
          <path d="M12 16h.01" />
        </>
      )}
    </svg>
  );
}
