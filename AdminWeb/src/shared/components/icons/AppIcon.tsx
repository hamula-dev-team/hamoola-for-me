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
  }
}
