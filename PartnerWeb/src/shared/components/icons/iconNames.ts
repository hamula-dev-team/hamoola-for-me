export type AppIconName =
  | 'shield-check'
  | 'shield-alert'
  | 'lock'
  | 'key-round'
  | 'eye'
  | 'eye-off'
  | 'phone'
  | 'truck'
  | 'building'
  | 'user'
  | 'globe'
  | 'sun'
  | 'moon'
  | 'arrow-back'
  | 'arrow-forward'
  | 'check-circle'
  | 'alert-triangle'
  | 'x'
  | 'log-out'
  | 'laptop'
  | 'smartphone'
  | 'refresh'
  | 'layout-dashboard'
  | 'file-text'
  | 'wifi-off';

export type AppIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export const APP_ICON_SIZE_PX: Record<AppIconSize, number> = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  '2xl': 48,
};
