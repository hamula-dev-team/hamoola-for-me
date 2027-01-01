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
  | 'user'
  | 'sm'
  | 'md'
  | 'lg'
  | 'xl'
  | '2xl'
  | 'shield-check'
  | 'shield-alert'
  | 'key-round'
  | 'eye'
  | 'eye-off'
  | 'phone'
  | 'building'
  | 'globe'
  | 'arrow-back'
  | 'arrow-forward'
  | 'check-circle'
  | 'alert-triangle'
  | 'x'
  | 'log-out'
  | 'laptop'
  | 'smartphone'
  | 'layout-dashboard'
  | 'file-text'
  | 'wifi-off'
  | 'more-vertical'
  | 'bell'
  | 'copy'
  | 'download'
  | 'external-link'
  | 'message-circle'
  | 'arrow-left-right'
  | 'upload'
  | 'checkDouble';

export type AppIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export const APP_ICON_SIZES: Record<AppIconSize, number> = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  '2xl': 48,
};

export const APP_ICON_SIZE_PX = APP_ICON_SIZES;
