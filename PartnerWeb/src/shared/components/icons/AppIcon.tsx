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
 * Local inline SVG icon registry for PartnerWeb.
 * Monochrome icons inherit `currentColor`; `hamoulaLogo` uses Sovereign Indigo-Plum & Copper brand tokens.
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
  }
}
