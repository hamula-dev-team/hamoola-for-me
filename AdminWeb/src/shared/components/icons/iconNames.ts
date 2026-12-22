export type AppIconName =
  | 'hamoulaLogo'
  | 'mail'
  | 'lock'
  | 'eye'
  | 'eyeOff'
  | 'shieldWarning'
  | 'sun'
  | 'moon'
  | 'settings'
  | 'save'
  | 'rotateCcw'
  | 'rotateCw'
  | 'checkCircle'
  | 'check'
  | 'refreshCw'
  | 'dashboard'
  | 'clipboardCheck'
  | 'package'
  | 'user'
  | 'userCheck'
  | 'building'
  | 'car'
  | 'truck'
  | 'users'
  | 'key'
  | 'fileSearch'
  | 'fileText'
  | 'logOut'
  | 'menu'
  | 'x'
  | 'xCircle'
  | 'messageSquare'
  | 'shield'
  | 'search'
  | 'plus'
  | 'arrowLeft'
  | 'chevronDown'
  | 'unlock'
  | 'clock'
  | 'zoomIn'
  | 'zoomOut'
  | 'maximize'
  | 'externalLink'
  | 'pencil'
  | 'ban'
  | 'playCircle'
  | 'pauseCircle';

export type AppIconSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export const APP_ICON_SIZES: Record<AppIconSize, number> = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  '2xl': 48,
};
