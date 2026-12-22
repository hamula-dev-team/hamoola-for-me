export type AppIconName =
  | 'hamoulaLogo'
  | 'search'
  | 'plus'
  | 'edit'
  | 'close'
  | 'check'
  | 'chevronRight'
  | 'chevronDown'
  | 'menu'
  | 'refresh'
  | 'alertTriangle'
  | 'info'
  | 'shieldWarning'
  | 'sliders'
  | 'mapPin'
  | 'truck'
  | 'packageBox'
  | 'fileText'
  | 'coins'
  | 'wallet'
  | 'sun'
  | 'moon'
  | 'clock'
  | 'lock'
  | 'scale'
  | 'calendar'
  | 'crosshair'
  | 'pinLocked'
  | 'pinUnlocked'
  | 'user';

export type AppIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export const APP_ICON_SIZES: Record<AppIconSize, number> = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  '2xl': 48,
};
