import type { SVGProps } from 'react';

export type AppIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export type AppIconName =
  | 'hamoolaBrand'
  | 'globe'
  | 'chevronDown'
  | 'arrowDown'
  | 'arrowForward'
  | 'exchangeArrows'
  | 'desktopScreen'
  | 'transparencyNodes'
  | 'packageBox'
  | 'smartphone'
  | 'menu'
  | 'close'
  | 'shieldCheck'
  | 'truck'
  | 'sun'
  | 'moon';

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

  if (name === 'hamoolaBrand') {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className={className}
        {...rest}
      >
        <path
          d="M20 3L35 11.5V28.5L20 37L5 28.5V11.5L20 3Z"
          fill="#2563EB"
        />
        <path
          d="M20 3L35 11.5L20 20L5 11.5L20 3Z"
          fill="#3B82F6"
        />
        <path
          d="M20 20L35 11.5V28.5L20 37V20Z"
          fill="#1D4ED8"
        />
        <path
          d="M12.5 16.5L20 12.2L27.5 16.5V24.5L20 28.8L12.5 24.5V16.5Z"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 16.5L20 20.8L27.5 16.5M20 20.8V28.8"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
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
      strokeWidth={1.85}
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

      {name === 'chevronDown' && <path d="M6 9l6 6 6-6" />}

      {name === 'arrowDown' && (
        <>
          <path d="M12 5v14" />
          <path d="M7 14l5 5 5-5" />
        </>
      )}

      {name === 'arrowForward' && (
        <>
          <path d="M5 12h14" />
          <path d="M13 6l6 6-6 6" />
        </>
      )}

      {name === 'exchangeArrows' && (
        <>
          <path d="M16 4l4 4-4 4" />
          <path d="M4 8h16" />
          <path d="M8 20l-4-4 4-4" />
          <path d="M20 16H4" />
        </>
      )}

      {name === 'desktopScreen' && (
        <>
          <rect x="3" y="4" width="18" height="12" rx="2.5" />
          <path d="M8 20h8" />
          <path d="M12 16v4" />
        </>
      )}

      {name === 'transparencyNodes' && (
        <>
          <circle cx="9.5" cy="9.5" r="4.5" />
          <circle cx="14.5" cy="14.5" r="4.5" />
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

      {name === 'smartphone' && (
        <>
          <rect x="7" y="2.5" width="10" height="19" rx="2.2" />
          <path d="M11 18.5h2" />
        </>
      )}

      {name === 'menu' && (
        <>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </>
      )}

      {name === 'close' && (
        <>
          <path d="M6 6l12 12" />
          <path d="M18 6L6 18" />
        </>
      )}

      {name === 'shieldCheck' && (
        <>
          <path d="M12 3l7 3v5.5c0 4.5-3 8.2-7 9.5-4-1.3-7-5-7-9.5V6l7-3Z" />
          <path d="M9.2 12.2l1.9 1.9 3.8-4" />
        </>
      )}

      {name === 'truck' && (
        <>
          <path d="M3 6h11v9H3V6Z" />
          <path d="M14 9h4l3 3v3h-7V9Z" />
          <circle cx="7.5" cy="17.5" r="2" />
          <circle cx="17.5" cy="17.5" r="2" />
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
    </svg>
  );
}
