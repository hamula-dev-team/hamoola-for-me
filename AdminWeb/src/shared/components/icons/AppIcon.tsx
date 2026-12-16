import type { SVGAttributes } from 'react';
import {
  APP_ICON_SIZES,
  type AppIconName,
  type AppIconSize,
} from './iconNames.ts';

export interface AppIconProps
  extends Omit<SVGAttributes<SVGSVGElement>, 'name' | 'color'> {
  name: AppIconName;
  size?: AppIconSize;
  customSize?: number;
  color?: string;
  flipInRtl?: boolean;
}

/**
 * Local inline SVG icon registry for AdminWeb.
 * Monochrome icons inherit `currentColor` (or explicit `color`);
 * `hamoulaLogo` uses official #EF7800 and #0F172A brand fidelity.
 */
export function AppIcon({
  name,
  size = 'md',
  customSize,
  color = 'currentColor',
  flipInRtl = false,
  className = '',
  ...rest
}: AppIconProps) {
  const dimension = customSize ?? APP_ICON_SIZES[size];
  const combinedClassName = [
    'inline-block shrink-0',
    flipInRtl ? 'rtl:-scale-x-100' : '',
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
      aria-hidden="true"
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
          <rect
            x="2.2"
            y="5.2"
            width="12.2"
            height="10.6"
            rx="2.2"
            fill="var(--admin-text-primary, #0F172A)"
          />
          <rect
            x="4.2"
            y="8.6"
            width="8.2"
            height="2.0"
            rx="1.0"
            fill="#EF7800"
          />
          <path
            d="M14.8 8.2H18.6C19.3 8.2 19.8 8.5 20.1 9.1L21.6 12C21.8 12.4 21.9 12.8 21.9 13.3V15.8H14.8V8.2Z"
            stroke="var(--admin-text-primary, #0F172A)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16.2 9.6H18.6L19.9 12.1H16.2V9.6Z"
            fill="#EF7800"
          />
          <circle
            cx="6.8"
            cy="17.8"
            r="2.1"
            stroke="var(--admin-text-primary, #0F172A)"
            strokeWidth="1.75"
          />
          <circle cx="6.8" cy="17.8" r="0.7" fill="#EF7800" />
          <circle
            cx="18.0"
            cy="17.8"
            r="2.1"
            stroke="var(--admin-text-primary, #0F172A)"
            strokeWidth="1.75"
          />
          <circle cx="18.0" cy="17.8" r="0.7" fill="#EF7800" />
        </>
      );

    case 'mail':
      return (
        <>
          <rect
            x="3"
            y="5.2"
            width="18"
            height="13.6"
            rx="2.4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4.2 6.8L10.9 12.1C11.55 12.6 12.45 12.6 13.1 12.1L19.8 6.8"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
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

    case 'eye':
      return (
        <>
          <path
            d="M2.2 12C4.8 7.4 8.2 5.5 12 5.5C15.8 5.5 19.2 7.4 21.8 12C19.2 16.6 15.8 18.5 12 18.5C8.2 18.5 4.8 16.6 2.2 12Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx="12"
            cy="12"
            r="2.8"
            stroke="currentColor"
            strokeWidth="1.75"
          />
        </>
      );

    case 'eyeOff':
      return (
        <>
          <path
            d="M2.4 11.4C5 7.2 8.4 5.5 12 5.5C15.4 5.5 18.6 7 21.6 12"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M2.4 12.2C5.2 16.8 8.5 18.5 12 18.5C13.8 18.5 15.4 18 17 17"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10.1 14C10.6 14.5 11.3 14.8 12 14.8C13.5 14.8 14.8 13.5 14.8 12"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M3.5 3.5L20.5 20.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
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
          <path
            d="M12 8.2V12.8"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="12" cy="15.9" r="1.05" fill="currentColor" />
        </>
      );

    case 'sun':
      return (
        <>
          <circle
            cx="12"
            cy="12"
            r="4"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M12 2.5V4.7M12 19.3V21.5M4.9 4.9L6.5 6.5M17.5 17.5L19.1 19.1M2.5 12H4.7M19.3 12H21.5M4.9 19.1L6.5 17.5M17.5 6.5L19.1 4.9"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'moon':
      return (
        <path
          d="M20.2 14.4A8.2 8.2 0 0 1 9.6 3.8A8.4 8.4 0 1 0 20.2 14.4Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'settings':
      return (
        <>
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'save':
      return (
        <>
          <path
            d="M17 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7 3v5h8V3M7 21v-7h10v7"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'rotateCcw':
      return (
        <>
          <path
            d="M3 12a9 9 0 1 0 3-6.7L3 8"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M3 3v5h5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'checkCircle':
      return (
        <>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="m9 12 2 2 4-4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'refreshCw':
      return (
        <>
          <path
            d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M3 3v5h5M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16 16h5v5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'dashboard':
      return (
        <>
          <rect x="3" y="3" width="7" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'clipboardCheck':
      return (
        <>
          <rect x="8" y="2" width="8" height="4" rx="1" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="m9 14 2 2 4-4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'package':
      return (
        <>
          <path
            d="M12 2.5 20 7v10l-8 4.5L4 17V7l8-4.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M12 12 20 7.5M12 12v9.5M12 12 4 7.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'userCheck':
      return (
        <>
          <circle cx="9" cy="7" r="3.5" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="m16 11 2 2 4-4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'building':
      return (
        <>
          <path
            d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 10h2a2 2 0 0 1 2 2v9M2 21h20"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 7h4M8 11h4M8 15h4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'car':
      return (
        <>
          <path
            d="M5 17h14v-5l-2-5H7l-2 5v5Zm0 0v2m14-2v2M3 12h18"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="7.5" cy="14.5" r="1" fill="currentColor" />
          <circle cx="16.5" cy="14.5" r="1" fill="currentColor" />
        </>
      );

    case 'truck':
      return (
        <>
          <path
            d="M3 6h11v10H3V6Zm11 3h4l3 3v4h-7V9Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="7" cy="18" r="2" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="17.5" cy="18" r="2" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'users':
      return (
        <>
          <circle cx="9" cy="7" r="3.5" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M16 4.5a3 3 0 0 1 0 5.5M18.5 14.5A4.5 4.5 0 0 1 21 19v1"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'key':
      return (
        <>
          <circle cx="7.5" cy="15.5" r="4.5" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="m10.8 12.2 8.7-8.7M17 6l2.5 2.5M14.5 8.5l2 2"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'fileSearch':
      return (
        <>
          <path
            d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="11.5" cy="14.5" r="2.5" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="m13.5 16.5 2 2"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'logOut':
      return (
        <path
          d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'menu':
      return (
        <path
          d="M4 6h16M4 12h16M4 18h16"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      );

    case 'x':
      return (
        <path
          d="M6 6l12 12M18 6 6 18"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      );

    case 'messageSquare':
      return (
        <path
          d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'shield':
      return (
        <path
          d="M12 2.8 19.2 5.8v5.6c0 4.6-3.1 8.2-7.2 9.8-4.1-1.6-7.2-5.2-7.2-9.8V5.8L12 2.8Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="m20 20-3.5-3.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'plus':
      return (
        <path
          d="M12 5v14M5 12h14"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      );

    case 'arrowLeft':
      return (
        <path
          d="M19 12H5M11 6l-6 6 6 6"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'chevronDown':
      return (
        <path
          d="m6 9 6 6 6-6"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'unlock':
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
            d="M8 10.5V7.6C8 4.4 15.2 4.2 15.8 6.8"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="15.4" r="1.2" fill="currentColor" />
        </>
      );
  }
}
