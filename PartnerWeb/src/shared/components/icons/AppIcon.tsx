import type { SVGAttributes } from 'react';
import {
  APP_ICON_SIZES,
  type AppIconName,
  type AppIconSize,
} from './iconNames.ts';
export type { AppIconName, AppIconSize };

const ICON_PATHS: Partial<Record<AppIconName, readonly string[]>> = {
  'shield-check': [
    'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
    'M9 12l2 2 4-4',
  ],
  'shield-alert': [
    'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
    'M12 8v4',
    'M12 16h.01',
  ],
  lock: [
    'M7 11V7a5 5 0 0 1 10 0v4',
    'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z',
  ],
  'key-round': [
    'M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l1.4-1.4a6.5 6.5 0 1 0-4-4Z',
    'M16.5 7.5h.01',
  ],
  eye: [
    'M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z',
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  ],
  'eye-off': [
    'M9.88 9.88a3 3 0 1 0 4.24 4.24',
    'M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68',
    'M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61',
    'M2 2l20 20',
  ],
  phone: [
    'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z',
  ],
  truck: [
    'M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2',
    'M15 18H9',
    'M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14',
    'M17 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    'M7 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  ],
  building: [
    'M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z',
    'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2',
    'M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2',
    'M10 6h4',
    'M10 10h4',
    'M10 14h4',
    'M10 18h4',
  ],
  user: [
    'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2',
    'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  ],
  globe: [
    'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
    'M2 12h20',
    'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z',
  ],
  sun: [
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
    'M12 2v2',
    'M12 20v2',
    'M4.93 4.93l1.41 1.41',
    'M17.66 17.66l1.41 1.41',
    'M2 12h2',
    'M20 12h2',
    'M6.34 17.66l-1.41 1.41',
    'M19.07 4.93l-1.41 1.41',
  ],
  moon: ['M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z'],
  'arrow-back': ['M19 12H5', 'M12 19l-7-7 7-7'],
  'arrow-forward': ['M5 12h14', 'M12 5l7 7-7 7'],
  'check-circle': [
    'M22 11.08V12a10 10 0 1 1-5.93-9.14',
    'M22 4L12 14.01l-3-3',
  ],
  'alert-triangle': [
    'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
    'M12 9v4',
    'M12 17h.01',
  ],
  x: ['M18 6L6 18', 'M6 6l12 12'],
  'log-out': [
    'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4',
    'M16 17l5-5-5-5',
    'M21 12H9',
  ],
  laptop: [
    'M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0l1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16',
  ],
  smartphone: [
    'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z',
    'M12 18h.01',
  ],
  refresh: [
    'M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8',
    'M3 3v5h5',
    'M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16',
    'M16 16h5v5',
  ],
  'layout-dashboard': [
    'M3 3h7v9H3z',
    'M14 3h7v5h-7z',
    'M14 12h7v9h-7z',
    'M3 16h7v5H3z',
  ],
  'file-text': [
    'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z',
    'M14 2v6h6',
    'M16 13H8',
    'M16 17H8',
    'M10 9H8',
  ],
  'wifi-off': [
    'M2 2l20 20',
    'M8.5 16.5a5 5 0 0 1 7 0',
    'M5 12.859a10 10 0 0 1 5.17-2.69',
    'M19 12.859a10 10 0 0 0-2.007-1.523',
    'M2 8.82a15 15 0 0 1 4.177-2.643',
    'M22 8.82a15 15 0 0 0-11.288-3.764',
    'M12 20h.01',
  ],
  'more-vertical': [
    'M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0',
    'M12 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0',
    'M12 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0',
  ],
  bell: [
    'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9',
    'M10.3 21a1.94 1.94 0 0 0 3.4 0',
  ],
  checkDouble: [
    'M18 6 7 17l-5-5',
    'm22 10-7.5 7.5L13 16',
  ],
  copy: [
    'M8 8m0 2a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2z',
    'M16 8v-2a2 2 0 0 0 -2 -2h-8a2 2 0 0 0 -2 2v8a2 2 0 0 0 2 2h2',
  ],
  download: [
    'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4',
    'M7 10l5 5 5-5',
    'M12 15V3',
  ],
  'external-link': [
    'M15 3h6v6',
    'M10 14L21 3',
    'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
  ],
  'message-circle': [
    'M7.9 20A9 9 0 1 0 4 16.1L2 22Z',
  ],
  'arrow-left-right': [
    'M8 3L4 7l4 4',
    'M4 7h16',
    'M16 21l4-4-4-4',
    'M20 17H4',
  ],
  upload: [
    'M12 16V4',
    'M12 4L7.5 8.5',
    'M12 4L16.5 8.5',
    'M4 17V19C4 20.1 4.9 21 6 21H18C19.1 21 20 20.1 20 19V17',
  ],
};


export interface AppIconProps
  extends Omit<SVGAttributes<SVGSVGElement>, 'name' | 'color'> {
  name: AppIconName;
  size?: AppIconSize;
  customSize?: number;
  color?: string;
  flipInRtl?: boolean;
  directional?: boolean;
  ariaLabel?: string;
}

/**
 * Local inline SVG icon registry for PartnerWeb.
 * Monochrome icons inherit `currentColor`; `hamoulaLogo` uses Sovereign Indigo-Plum & Copper brand tokens.
 */
export function AppIcon({
  name,
  size = 'md',
  customSize,
  color = 'currentColor',
  flipInRtl = false,
  directional = false,
  ariaLabel,
  className = '',
  ...rest
}: AppIconProps) {
  const dimension = customSize ?? APP_ICON_SIZES[size];
  const combinedClassName = [
    'inline-block shrink-0',
    (flipInRtl || directional) ? 'rtl:-scale-x-100' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      width={dimension}
      height={dimension}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
      role={ariaLabel ? 'img' : undefined}
      className={combinedClassName}
      style={{ color: name === 'hamoulaLogo' ? undefined : color }}
      {...rest}
    >
      {renderIconPaths(name)}
    </svg>
  );
}

function renderIconPaths(name: AppIconName) {
  switch (name) {
    case 'hamoulaLogo':
      return (
        <>
          <path
            d="M12 2.2L20.5 7.1V16.9L12 21.8L3.5 16.9V7.1L12 2.2Z"
            stroke="var(--partner-primary)"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M7.2 10.6L11.4 8.2H16.8L14.9 6.6M16.8 8.2L14.9 9.8"
            stroke="var(--partner-text-primary)"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6.8 15.8L11.4 13.1H17.2M17.2 13.1L14.9 11.4M17.2 13.1L14.9 14.8"
            stroke="#EF7800"
            strokeWidth="2.0"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="6.8" stroke="currentColor" strokeWidth="1.75" />
          <path d="M16.2 16.2L20.5 20.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'plus':
      return (
        <path
          d="M12 5V19M5 12H19"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      );

    case 'edit':
      return (
        <>
          <path
            d="M14.6 4.4L19.6 9.4L9.2 19.8H4.2V14.8L14.6 4.4Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12.4 6.6L17.4 11.6" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'close':
      return (
        <path
          d="M6 6L18 18M18 6L6 18"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
        />
      );

    case 'check':
      return (
        <path
          d="M5 12.5L9.5 17L19 7.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'chevronRight':
      return (
        <path
          d="M9.5 6L15.5 12L9.5 18"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'chevronDown':
      return (
        <path
          d="M6 9.5L12 15.5L18 9.5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'menu':
      return (
        <path
          d="M4 7H20M4 12H20M4 17H20"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      );

    case 'refresh':
      return (
        <>
          <path
            d="M20 6V11H15"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19.3 14.5A7.8 7.8 0 1 1 18.8 8.3L20 11"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'alertTriangle':
      return (
        <>
          <path
            d="M10.4 4.2L3.2 17.2C2.6 18.3 3.4 19.6 4.6 19.6H19.4C20.6 19.6 21.4 18.3 20.8 17.2L13.6 4.2C12.9 3 11.1 3 10.4 4.2Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M12 9.4V13.4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="12" cy="16.4" r="1" fill="currentColor" />
        </>
      );

    case 'info':
      return (
        <>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" />
          <path d="M12 11V16.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="12" cy="8" r="1" fill="currentColor" />
        </>
      );

    case 'shieldWarning':
      return (
        <>
          <path
            d="M12 2.8L19.2 5.8V11.4C19.2 16 16.1 19.6 12 21.2C7.9 19.6 4.8 16 4.8 11.4V5.8L12 2.8Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M12 8.2V12.8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="12" cy="15.9" r="1.05" fill="currentColor" />
        </>
      );

    case 'sliders':
      return (
        <>
          <path d="M4 7H20M4 17H20" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="9" cy="7" r="2.2" fill="var(--partner-surface)" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="15" cy="17" r="2.2" fill="var(--partner-surface)" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'mapPin':
      return (
        <>
          <path
            d="M12 20.5C12 20.5 18.2 14.9 18.2 10.2C18.2 6.8 15.4 4 12 4C8.6 4 5.8 6.8 5.8 10.2C5.8 14.9 12 20.5 12 20.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="10.2" r="2.3" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'truck':
      return (
        <>
          <rect x="2.5" y="6" width="12.5" height="9.5" rx="1.6" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M15 8.8H18.4L21.5 12.2V15.5H15V8.8Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <circle cx="7" cy="17.5" r="2" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="17.5" cy="17.5" r="2" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'packageBox':
      return (
        <>
          <path
            d="M12 3.2L20 7.6V16.4L12 20.8L4 16.4V7.6L12 3.2Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M4.2 7.8L12 12.2L19.8 7.8M12 12.2V20.6" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'fileText':
      return (
        <>
          <path
            d="M6.5 3.5H14.2L18.5 7.8V19.2C18.5 20 17.8 20.6 17 20.6H6.5C5.7 20.6 5 20 5 19.2V4.9C5 4.1 5.7 3.5 6.5 3.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M14 3.5V8H18.5M8.5 12H15.5M8.5 15.6H13.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'coins':
      return (
        <>
          <ellipse cx="9.5" cy="7.5" rx="5.5" ry="2.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M4 7.5V12.2C4 13.6 6.5 14.7 9.5 14.7C12.5 14.7 15 13.6 15 12.2V7.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M11 16.8C12 18 14 18.8 16.2 18.8C18.6 18.8 20.5 17.8 20.5 16.5V11.8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'wallet':
      return (
        <>
          <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M15 10.5H20.5V14.5H15C13.9 14.5 13 13.6 13 12.5C13 11.4 13.9 10.5 15 10.5Z" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="15.4" cy="12.5" r="0.9" fill="currentColor" />
        </>
      );

    case 'sun':
      return (
        <>
          <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M12 2.8V5.2M12 18.8V21.2M4.8 4.8L6.5 6.5M17.5 17.5L19.2 19.2M2.8 12H5.2M18.8 12H21.2M4.8 19.2L6.5 17.5M17.5 6.5L19.2 4.8"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'moon':
      return (
        <path
          d="M20.2 14.6A8.2 8.2 0 0 1 9.4 3.8A8.4 8.4 0 1 0 20.2 14.6Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      );

    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M12 7.5V12.2L15.2 14" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'lock':
      return (
        <>
          <rect
            x="4.5"
            y="10.5"
            width="15"
            height="10"
            rx="2.6"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 10.5V7.6C8 4.4 16 4.4 16 7.6V10.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="15" r="1.1" fill="currentColor" />
          <path
            d="M12 15.8V17.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'scale':
      return (
        <>
          <path d="M12 4.5V19.5M6 19.5H18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M5 8H19" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M5.5 8L3.5 13.5H8.5L6.5 8" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M17.5 8L15.5 13.5H20.5L18.5 8" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </>
      );

    case 'calendar':
      return (
        <>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M3.5 9.8H20.5M8 3.2V6.6M16 3.2V6.6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'crosshair':
      return (
        <>
          <circle cx="12" cy="12" r="6.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M12 2.8V6M12 18V21.2M2.8 12H6M18 12H21.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'pinLocked':
      return (
        <>
          <path
            d="M8.5 4.5H15.5L14.5 9.5L17.5 12.5V14H6.5V12.5L9.5 9.5L8.5 4.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M12 14V20" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'pinUnlocked':
      return (
        <>
          <path
            d="M8.5 4.5H15.5L14.5 9.5L17.5 12.5V14H6.5V12.5L9.5 9.5L8.5 4.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M12 14V18.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeDasharray="1.8 2" />
          <path d="M5 5L19 19" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'user':
      return (
        <>
          <circle cx="12" cy="8.2" r="3.4" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M5.5 19.2C5.9 15.8 8.6 14 12 14C15.4 14 18.1 15.8 18.5 19.2"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    default: {
      const paths = ICON_PATHS[name];
      if (!paths) return null;
      return (
        <>
          {paths.map((d) => (
            <path key={d} d={d} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </>
      );
    }
  }
}
