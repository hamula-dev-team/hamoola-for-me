import type { SVGProps } from 'react';

export type AppIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export type AppIconName =
  | 'partnerTruckBrand'
  | 'truck'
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
  | 'alertTriangle'
  | 'upload'
  | 'shieldAlert'
  | 'shieldCheck'
  | 'home'
  | 'users'
  | 'linkChain'
  | 'fileText'
  | 'building'
  | 'plusCircle'
  | 'clock'
  | 'logout'
  | 'close'
  | 'menu'
  | 'sun'
  | 'moon'
  | 'userCircle'
  | 'copy'
  | 'filter'
  | 'clipboardCheck'
  | 'packageBox';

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
}

export function AppIcon({
  name,
  size = 'md',
  customSize,
  color = 'currentColor',
  className = '',
  ...rest
}: AppIconProps) {
  const px = customSize ?? SIZE_MAP[size];

  if (name === 'partnerTruckBrand') {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className={className}
        {...rest}
      >
        <rect
          x="3"
          y="8.5"
          width="19"
          height="14.5"
          rx="3"
          fill="#0F766E"
        />
        <rect
          x="6.2"
          y="13.5"
          width="12.5"
          height="3"
          rx="1.5"
          fill="#EA580C"
        />
        <path
          d="M22.5 12.5H27.8C28.8 12.5 29.6 13 30.1 13.9L32.5 18.2C32.8 18.8 33 19.4 33 20.1V23H22.5V12.5Z"
          stroke={color === 'currentColor' ? '#0F766E' : color}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M24.8 14.8H28.3L30.2 18.4H24.8V14.8Z" fill="#EA580C" />
        <circle
          cx="10"
          cy="26.2"
          r="2.8"
          stroke={color === 'currentColor' ? '#0F766E' : color}
          strokeWidth="2.2"
        />
        <circle cx="10" cy="26.2" r="1" fill="#EA580C" />
        <circle
          cx="27.2"
          cy="26.2"
          r="2.8"
          stroke={color === 'currentColor' ? '#0F766E' : color}
          strokeWidth="2.2"
        />
        <circle cx="27.2" cy="26.2" r="1" fill="#EA580C" />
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
        className={`rounded-[3px] ring-1 ring-black/15 ${className}`}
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
        className={`rounded-[3px] ring-1 ring-black/15 ${className}`}
        {...rest}
      >
        <rect width="28" height="20" fill="#15803D" />
        <path
          d="M7 10.5H21M9 13.5H19"
          stroke="#FFFFFF"
          strokeWidth="1.6"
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
        className={`rounded-[3px] ring-1 ring-black/15 ${className}`}
        {...rest}
      >
        <rect x="7" width="21" height="6.67" fill="#00732F" />
        <rect x="7" y="6.67" width="21" height="6.66" fill="#FFFFFF" />
        <rect x="7" y="13.33" width="21" height="6.67" fill="#0F172A" />
        <rect width="7" height="20" fill="#CE1126" />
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
        className={`rounded-[3px] ring-1 ring-black/15 ${className}`}
        {...rest}
      >
        <rect x="8" width="20" height="6.67" fill="#FFFFFF" />
        <rect x="8" y="6.67" width="20" height="6.66" fill="#DB161B" />
        <rect x="8" y="13.33" width="20" height="6.67" fill="#008000" />
        <rect width="8" height="20" fill="#DB161B" />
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
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...rest}
    >
      {name === 'truck' && (
        <>
          <path d="M2 7h12v9H2V7Z" />
          <path d="M14 10h4.5L22 13.5V16h-8V10Z" />
          <circle cx="7" cy="18" r="2" />
          <circle cx="17.5" cy="18" r="2" />
        </>
      )}

      {name === 'globe' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8M3.6 15h16.8" />
          <path d="M12 3a13.5 13.5 0 0 0 0 18M12 3a13.5 13.5 0 0 1 0 18" />
        </>
      )}

      {name === 'lock' && (
        <>
          <rect x="4" y="11" width="16" height="10" rx="2.5" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      )}

      {name === 'eye' && (
        <>
          <path d="M2.5 12C5.2 7.5 8.5 5.5 12 5.5s6.8 2 9.5 6.5c-2.7 4.5-6 6.5-9.5 6.5S5.2 16.5 2.5 12Z" />
          <circle cx="12" cy="12" r="2.7" />
        </>
      )}

      {name === 'eyeOff' && (
        <>
          <path d="M2.5 12c2.5-4.1 5.6-6.2 9.5-6.2 1.8 0 3.5.5 5 1.4" />
          <path d="M21.5 12c-2.5 4.1-5.6 6.2-9.5 6.2-1.8 0-3.5-.5-5-1.4" />
          <path d="M4 4l16 16" />
        </>
      )}

      {name === 'phone' && (
        <path d="M21 16.9v2.8a2 2 0 0 1-2.2 2A19.6 19.6 0 0 1 10.2 18.6a19.3 19.3 0 0 1-6-6A19.6 19.6 0 0 1 1.2 4.1 2 2 0 0 1 3.2 2H6a2 2 0 0 1 2 1.7c.13 1 .37 1.96.72 2.9a2 2 0 0 1-.45 2.1L7.1 9.9a15.8 15.8 0 0 0 6 6l1.2-1.17a2 2 0 0 1 2.1-.45c.94.35 1.9.59 2.9.72A2 2 0 0 1 21 16.9Z" />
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
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 12.3l2.4 2.4 4.8-5" />
        </>
      )}

      {name === 'pencil' && (
        <>
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" />
          <path d="M14 6l4 4" />
        </>
      )}

      {name === 'alertTriangle' && (
        <>
          <path d="M10.3 4.1 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.1a2 2 0 0 0-3.4 0Z" />
          <path d="M12 9.5v4.5" />
          <path d="M12 17.2h.01" />
        </>
      )}

      {name === 'upload' && (
        <>
          <path d="M12 16V4" />
          <path d="M7.5 8.5L12 4l4.5 4.5" />
          <path d="M4 16.5v1.5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1.5" />
        </>
      )}

      {name === 'shieldAlert' && (
        <>
          <path d="M12 3l7 3v5.5c0 4.4-3 8.1-7 9.5-4-1.4-7-5.1-7-9.5V6l7-3Z" />
          <path d="M12 8.5v4.5" />
          <path d="M12 16.2h.01" />
        </>
      )}

      {name === 'shieldCheck' && (
        <>
          <path d="M12 3l7 3v5.5c0 4.4-3 8.1-7 9.5-4-1.4-7-5.1-7-9.5V6l7-3Z" />
          <path d="M9.2 12.2l2 2 3.8-4" />
        </>
      )}

      {name === 'home' && (
        <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5Z" />
      )}

      {name === 'users' && (
        <>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19c.7-2.6 2.8-4 5.5-4s4.8 1.4 5.5 4" />
          <circle cx="17" cy="9" r="2.2" />
          <path d="M17.5 15c1.8.4 3 1.6 3.5 3.5" />
        </>
      )}

      {name === 'linkChain' && (
        <>
          <path d="M10 13a5 5 0 0 0 7.1.2l2.1-2.1a5 5 0 0 0-7.1-7.1l-1.2 1.2" />
          <path d="M14 11a5 5 0 0 0-7.1-.2l-2.1 2.1a5 5 0 0 0 7.1 7.1l1.2-1.2" />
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

      {name === 'sun' && (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
        </>
      )}

      {name === 'moon' && (
        <path d="M20.2 14.4A8.2 8.2 0 0 1 9.6 3.8a8.4 8.4 0 1 0 10.6 10.6Z" />
      )}

      {name === 'userCircle' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="9.5" r="2.8" />
          <path d="M7.5 18.2c1-2.1 2.7-3.2 4.5-3.2s3.5 1.1 4.5 3.2" />
        </>
      )}

      {name === 'copy' && (
        <>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </>
      )}

      {name === 'filter' && (
        <path d="M4 5h16l-6.2 7.2v5.3l-3.6 1.8v-7.1L4 5Z" />
      )}

      {name === 'clipboardCheck' && (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 4V2.8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V4" />
          <path d="M9 12.5l2 2 4-4" />
        </>
      )}

      {name === 'packageBox' && (
        <>
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
          <path d="M12 12l8-4.5" />
          <path d="M12 12v9" />
          <path d="M12 12L4 7.5" />
        </>
      )}
    </svg>
  );
}
