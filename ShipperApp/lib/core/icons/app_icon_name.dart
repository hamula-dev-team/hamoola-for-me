/// Semantic registry of all locally drawn vector icons in ShipperApp.
enum AppIconName {
  hamoulaLogo,
  idCard,
  chevronDown,
  check,
  phoneTollFree,
  whatsapp,
  lock,
  eye,
  eyeOff,
  shieldCheck,
  lockShield,
  bell,
  shieldAlert,
  packagePlus,
  emptyBox,
  homeNav,
  truckNav,
  walletNav,
  accountNav,
  flagYemen,
  flagSaudi,
  flagUae,
  flagOman,
  arrowBack,
  arrowForward,
  chevronEnd,
  search,
  sliders,
  folderDraft,
  plus,
  minus,
  edit,
  trash,
  mapPin,
  clock,
  calendar,
  camera,
  paperclip,
  crosshair,
  checkCircle,
  wifiOff,
  refresh,
  send,
  warningTriangle,
  cloudOff,
  cloudSystem,
}

/// Standardized icon dimension tokens.
enum AppIconSize {
  xs(14),
  sm(16),
  md(20),
  lg(24),
  xl(32),
  xxl(48);

  const AppIconSize(this.dimension);

  /// Logical pixel size for width and height.
  final double dimension;
}
