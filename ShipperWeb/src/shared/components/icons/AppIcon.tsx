import { LegacyShipperAppIcon } from './legacyShipperIcons.tsx';
import type { SVGAttributes } from 'react';
import {
  APP_ICON_SIZES,
  type AppIconName,
  type AppIconSize,
} from './iconNames.ts';
export type { AppIconName, AppIconSize };

export interface AppIconProps
  extends Omit<SVGAttributes<SVGSVGElement>, 'name' | 'color'> {
  name: AppIconName;
  size?: AppIconSize;
  customSize?: number;
  color?: string;
  flipInRtl?: boolean;
  strokeWidth?: number;
}

/**
 * Local inline SVG icon registry for ShipperWeb.
 * Monochrome icons inherit `currentColor` (or explicit `color`);
 * `hamoulaLogo` uses official #EF7800 and #0F172A brand fidelity.
 */
const LEGACY_ONLY_ICONS = new Set<AppIconName>(['shipperCubeBrand', 'flagYe', 'flagSa', 'flagAe', 'flagOm', 'phone', 'arrowForward', 'checkCircle', 'pencil', 'upload', 'shieldAlert', 'sparkleUpgrade', 'home', 'building', 'plusCircle', 'logout', 'helpCircle', 'userCircle', 'idCard', 'documentLines', 'photoGallery', 'camera', 'alertCircle', 'idFrontPlaceholder', 'idBackPlaceholder', 'selfieWithIdPlaceholder', 'height']);

export function AppIcon({
  name,
  size = 'md',
  customSize,
  color = 'currentColor',
  flipInRtl = false,
  className = '',
  ...rest
}: AppIconProps) {
  if (LEGACY_ONLY_ICONS.has(name)) {
    return <LegacyShipperAppIcon name={name} size={size} customSize={customSize} color={color} className={className} {...rest} />;
  }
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
    case 'bell':
      return (
        <path
          d="M18 8A6 6 0 0 0 6 8C6 15 3 17 3 17H21C21 17 18 15 18 8ZM13.73 21A2 2 0 0 1 10.27 21"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case 'messageCircle':
      return (
        <path
          d="M21 11.5A8.38 8.38 0 0 1 12.5 20A8.5 8.5 0 0 1 8.7 19.1L3 21L4.9 15.3A8.5 8.5 0 0 1 4 11.5A8.38 8.38 0 0 1 12.5 3H13A8.48 8.48 0 0 1 21 11V11.5Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case 'truckDyna':
      return (
        <>
          <path
            d="M2.5 14.5H15.5V17H2.5V14.5ZM15.5 9H19.2L21.5 12V17H15.5V9Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17.5 11.2H20.3"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="6.5" cy="17.8" r="1.9" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="18.2" cy="17.8" r="1.9" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'truckLorry':
      return (
        <>
          <rect
            x="2.5"
            y="7.5"
            width="12.5"
            height="9"
            rx="1.3"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M15 9.8H19.2L21.5 12.6V16.5H15V9.8Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <circle cx="6.4" cy="18.2" r="1.8" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="18.2" cy="18.2" r="1.8" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'truckSixWheeler':
      return (
        <>
          <path
            d="M2.2 8.2H15.6V16H2.2V8.2ZM15.6 9.5H19.4L21.8 12.3V16H15.6V9.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <circle cx="5.2" cy="17.9" r="1.75" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="9.6" cy="17.9" r="1.75" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="18.4" cy="17.9" r="1.75" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'truckTractorHead':
      return (
        <>
          <path
            d="M3.5 15.2H10.5M10.5 7.5H17.2L21 11.4V16.5H10.5V7.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13 10.2H18.4M5 13.4H8.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <circle cx="6.2" cy="17.8" r="1.9" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="17.6" cy="17.8" r="1.9" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'bodyFlatbed':
      return (
        <>
          <path
            d="M2.5 14H21.5M3.5 14V10.5M20.5 14V16.5H3.5V14"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="7" cy="18.2" r="1.75" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="17" cy="18.2" r="1.75" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'bodyDryBox':
      return (
        <>
          <rect
            x="3"
            y="6.2"
            width="18"
            height="10.2"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M7.5 6.2V16.4M12 6.2V16.4M16.5 6.2V16.4"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="7" cy="18.3" r="1.7" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="17" cy="18.3" r="1.7" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'bodyReefer':
      return (
        <>
          <rect
            x="3"
            y="6.2"
            width="18"
            height="10.2"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M12 8.6V14M9.5 10L14.5 12.6M14.5 10L9.5 12.6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="7" cy="18.3" r="1.7" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="17" cy="18.3" r="1.7" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'bodyDropside':
      return (
        <>
          <path
            d="M3 9.5H21V16H3V9.5ZM7.5 9.5V16M12 9.5V16M16.5 9.5V16"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <circle cx="7" cy="18.1" r="1.7" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="17" cy="18.1" r="1.7" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'bodyTipper':
      return (
        <>
          <path
            d="M3.5 10.5L16.5 6.8L18.2 13.8L5.2 15.8L3.5 10.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M4 16.5H20.5M12.5 14.8L11.2 16.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="7" cy="18.3" r="1.7" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="17" cy="18.3" r="1.7" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'bodyTanker':
      return (
        <>
          <rect
            x="3.2"
            y="7.2"
            width="17.6"
            height="7.6"
            rx="3.8"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M8.5 7.2V14.8M15.5 7.2V14.8M3.5 16.3H20.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <circle cx="7" cy="18.3" r="1.7" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="17" cy="18.3" r="1.7" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'trailerLowbed':
      return (
        <>
          <path
            d="M2.5 11.2H6.8L8.4 15.2H18.5L21.5 13.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="6.2" cy="17.9" r="1.7" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="10.4" cy="17.9" r="1.7" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="16.8" cy="17.9" r="1.7" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'trailerContainer':
      return (
        <>
          <rect
            x="2.8"
            y="6.4"
            width="18.4"
            height="9.2"
            rx="1.2"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M6.5 8.2V13.8M10.2 8.2V13.8M13.8 8.2V13.8M17.5 8.2V13.8M2.8 16.6H21.2"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="6.5" cy="18.4" r="1.6" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="17.5" cy="18.4" r="1.6" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'handlingTarp':
      return (
        <>
          <path
            d="M4 10.5C4 8.5 7 6.5 12 6.5C17 6.5 20 8.5 20 10.5V16.5H4V10.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M4 13.2H20M8 16.5V18.5M16 16.5V18.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </>
      );

    case 'handlingChains':
      return (
        <>
          <rect
            x="3.5"
            y="9"
            width="7.5"
            height="6"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <rect
            x="13"
            y="9"
            width="7.5"
            height="6"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M8.8 12H15.2"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
          />
        </>
      );

    case 'handlingLiftgate':
      return (
        <>
          <path
            d="M3.5 6.5H13.5V16H3.5V6.5ZM13.5 16L20.5 19"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16.5 10.5V15M14.5 13L16.5 15L18.5 13"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'handlingCrane':
      return (
        <>
          <path
            d="M4.5 18.5H11.5M7 18.5V9.5L16.5 5.2L19.5 10.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19.5 10.5V13.8C19.5 14.9 18.5 15.6 17.5 15.2"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'hamoulaLogo':
      return (
        <>
          <path
            d="M12 2.2L20.5 7.1V16.9L12 21.8L3.5 16.9V7.1L12 2.2Z"
            stroke="var(--shipper-primary)"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M7.2 10.6L11.4 8.2H16.8L14.9 6.6M16.8 8.2L14.9 9.8"
            stroke="var(--shipper-text-primary)"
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

    case 'gripVertical':
      return (
        <>
          <circle cx="9" cy="6.5" r="1.2" fill="currentColor" />
          <circle cx="15" cy="6.5" r="1.2" fill="currentColor" />
          <circle cx="9" cy="12" r="1.2" fill="currentColor" />
          <circle cx="15" cy="12" r="1.2" fill="currentColor" />
          <circle cx="9" cy="17.5" r="1.2" fill="currentColor" />
          <circle cx="15" cy="17.5" r="1.2" fill="currentColor" />
        </>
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

    case 'sliders':
      return (
        <>
          <path d="M4 7H20M4 17H20" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="9" cy="7" r="2.2" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="15" cy="17" r="2.2" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.75" />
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

    case 'scale':
      return (
        <>
          <path d="M12 4.5V19.5M6 19.5H18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M5 8H19" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M5.5 8L3.5 13.5H8.5L6.5 8" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M17.5 8L15.5 13.5H20.5L18.5 8" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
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

    case 'shieldCheck':
      return (
        <>
          <path
            d="M12 2.8L19.2 5.8V11.4C19.2 16 16.1 19.6 12 21.2C7.9 19.6 4.8 16 4.8 11.4V5.8L12 2.8Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M9 12.2L11.2 14.4L15.4 10.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case 'layers':
      return (
        <>
          <path d="M12 3.8L20 8L12 12.2L4 8L12 3.8Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M4 12.2L12 16.4L20 12.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 16.2L12 20.4L20 16.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case 'utensils':
      return (
        <>
          <path d="M6.5 4V10.5M9.5 4V10.5M8 4V20" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M16 4C17.8 4 19 6 19 8.5C19 10.4 18 11.8 16.5 12V20" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'bricks':
      return (
        <>
          <rect x="3.5" y="5" width="17" height="14" rx="1.8" stroke="currentColor" strokeWidth="1.75" />
          <path d="M3.5 12H20.5M10 5V12M15 12V19" stroke="currentColor" strokeWidth="1.75" />
        </>
      );

    case 'flask':
      return (
        <>
          <path
            d="M9.5 4.2H14.5M10.2 4.2V9.2L5.5 17.4C4.9 18.4 5.6 19.6 6.8 19.6H17.2C18.4 19.6 19.1 18.4 18.5 17.4L13.8 9.2V4.2"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M7.8 14.5H16.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    case 'sofa':
      return (
        <>
          <path
            d="M5.5 10.5V7.5C5.5 6.4 6.4 5.5 7.5 5.5H16.5C17.6 5.5 18.5 6.4 18.5 7.5V10.5"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <path
            d="M4 11.5C4 10.7 4.7 10 5.5 10C6.3 10 7 10.7 7 11.5V13.5H17V11.5C17 10.7 17.7 10 18.5 10C19.3 10 20 10.7 20 11.5V16.8H4V11.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path d="M6 17V19M18 17V19" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'wheat':
      return (
        <>
          <path d="M12 4.5V20" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M12 9C9.2 9 7.8 7.5 7.8 5.2C10.1 5.2 12 6.8 12 9Z" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 9C14.8 9 16.2 7.5 16.2 5.2C13.9 5.2 12 6.8 12 9Z" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 14C9.2 14 7.8 12.5 7.8 10.2C10.1 10.2 12 11.8 12 14Z" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 14C14.8 14 16.2 12.5 16.2 10.2C13.9 10.2 12 11.8 12 14Z" stroke="currentColor" strokeWidth="1.6" />
        </>
      );

    case 'barrel':
      return (
        <>
          <ellipse cx="12" cy="5.5" rx="6" ry="2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M6 5.5V18.5C6 19.6 8.7 20.5 12 20.5C15.3 20.5 18 19.6 18 18.5V5.5" stroke="currentColor" strokeWidth="1.75" />
          <path d="M6 10.2C8 11.1 16 11.1 18 10.2M6 14.8C8 15.7 16 15.7 18 14.8" stroke="currentColor" strokeWidth="1.6" />
        </>
      );

    case 'pallet':
      return (
        <>
          <rect x="4" y="6" width="16" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.75" />
          <path d="M3.5 16H20.5M5.5 16V19M12 16V19M18.5 16V19" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'bag':
      return (
        <>
          <path d="M9 5.5H15L14 8.2H10L9 5.5Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
          <path
            d="M10 8.2C7 10 5.5 13 6 16.8C6.3 18.6 7.9 19.6 12 19.6C16.1 19.6 17.7 18.6 18 16.8C18.5 13 17 10 14 8.2"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </>
      );

    case 'crate':
      return (
        <>
          <rect x="4" y="5" width="16" height="14" rx="1.6" stroke="currentColor" strokeWidth="1.75" />
          <path d="M4 9.8H20M4 14.2H20M9.5 5V19M14.5 5V19" stroke="currentColor" strokeWidth="1.5" />
        </>
      );

    case 'sun':
      return (
        <>
          <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M12 2.5V5M12 19V21.5M4.9 4.9L6.7 6.7M17.3 17.3L19.1 19.1M2.5 12H5M19 12H21.5M4.9 19.1L6.7 17.3M17.3 6.7L19.1 4.9"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'moon':
      return (
        <path
          d="M20.2 14.2A8.5 8.5 0 0 1 9.8 3.8A8.5 8.5 0 1 0 20.2 14.2Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );

    case 'moreDots':
      return (
        <>
          <circle cx="12" cy="12" r="8.8" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="8.8" cy="12" r="1.05" fill="currentColor" />
          <circle cx="12" cy="12" r="1.05" fill="currentColor" />
          <circle cx="15.2" cy="12" r="1.05" fill="currentColor" />
        </>
      );

    case 'copy':
      return (
        <>
          <rect
            x="9"
            y="9"
            width="11"
            height="11"
            rx="2.2"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M5 15H4.8A2.2 2.2 0 0 1 2.6 12.8V4.8A2.2 2.2 0 0 1 4.8 2.6H12.8A2.2 2.2 0 0 1 15 4.8V5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="8.8" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M12 7.5V12.2L15.1 14"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'globe':
      return (
        <>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.75" />
          <ellipse cx="12" cy="12" rx="4.2" ry="9" stroke="currentColor" strokeWidth="1.6" />
          <path d="M3.5 9.5H20.5M3.5 14.5H20.5" stroke="currentColor" strokeWidth="1.6" />
        </>
      );

    case 'maximize':
      return (
        <>
          <path
            d="M15 3H21V9M9 21H3V15M21 3L14 10M3 21L10 14"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'minimize':
      return (
        <>
          <path
            d="M4 14H10V20M20 10H14V4M10 14L3 21M14 10L21 3"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'calendar':
      return (
        <>
          <rect x="3.5" y="5" width="17" height="15" rx="2.4" stroke="currentColor" strokeWidth="1.75" />
          <path d="M8 3.2V6.6M16 3.2V6.6M3.5 9.8H20.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      );

    case 'crosshair':
      return (
        <>
          <circle cx="12" cy="12" r="5.5" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
          <path
            d="M12 2.5V5.5M12 18.5V21.5M2.5 12H5.5M18.5 12H21.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'ruler':
      return (
        <>
          <path
            d="M3.5 16.5L16.5 3.5L20.5 7.5L7.5 20.5L3.5 16.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 12.5L9.5 14.5M10.5 9.5L12.5 11.5M13.5 6.5L15.5 8.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'play':
      return (
        <>
          <path
            d="M7.5 5.5L18.5 12L7.5 18.5V5.5Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </>
      );

    case 'pause':
      return (
        <>
          <path
            d="M8.5 5.5V18.5M15.5 5.5V18.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      );

    case 'pinLocked':
      return (
        <>
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="12" cy="12" r="3.4" fill="currentColor" />
        </>
      );

    case 'pinUnlocked':
      return <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.75" />;

    case 'user':
      return (
        <>
          <circle cx="12" cy="8.2" r="3.6" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M5 19.5C5.7 15.9 8.5 14 12 14C15.5 14 18.3 15.9 19 19.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </>
      );

    case 'logOut':
      return (
        <>
          <path
            d="M15 4.5H18.2C19.5 4.5 20.5 5.5 20.5 6.8V17.2C20.5 18.5 19.5 19.5 18.2 19.5H15"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M10.5 8L14.5 12L10.5 16M14.5 12H3.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'bell':
      return (
        <>
          <path
            d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13.73 21a2 2 0 0 1-3.46 0"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case 'checkDouble':
      return (
        <>
          <path
            d="M18 6 7 17l-5-5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="m22 10-7.5 7.5L13 16"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    default:
      return null;
  }
}
