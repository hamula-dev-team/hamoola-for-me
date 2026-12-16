export type AppIconName =
  | 'hamoulaLogo'
  | 'mail'
  | 'lock'
  | 'eye'
  | 'eyeOff'
  | 'shieldWarning'
  | 'search'
  | 'plus'
  | 'edit'
  | 'close'
  | 'check'
  | 'chevronRight'
  | 'chevronDown'
  | 'gripVertical'
  | 'menu'
  | 'refresh'
  | 'alertTriangle'
  | 'info'
  | 'sliders'
  | 'mapPin'
  | 'truck'
  | 'packageBox'
  | 'scale'
  | 'fileText'
  | 'coins'
  | 'wallet'
  | 'shieldCheck'
  | 'layers'
  | 'utensils'
  | 'bricks'
  | 'flask'
  | 'sofa'
  | 'wheat'
  | 'barrel'
  | 'pallet'
  | 'bag'
  | 'crate'
  | 'sun'
  | 'moon'
  | 'moreDots'
  | 'copy'
  | 'clock';

export type AppIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export const APP_ICON_SIZES: Record<AppIconSize, number> = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  '2xl': 48,
};
