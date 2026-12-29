/// Semantic registry of all locally drawn vector icons in DriverApp.
enum AppIconName {
  hamoulaLogo,
  idCard,
  camera,
  documentUpload,
  calendar,
  chevronDown,
  check,
  lock,
  eye,
  eyeOff,
  shieldCheck,
  lockShield,
  bell,
  shieldAlert,
  wifiOff,
  packageSearch,
  truckNav,
  emptyBox,
  homeNav,
  walletNav,
  accountNav,
  phoneTollFree,
  whatsapp,
  flagYemen,
  flagSaudi,
  flagUae,
  flagOman,
  arrowBack,
  chevronUp,
  copy,
  keyRound,
  fingerprint,
  fileText,
  headphones,
  messageSquare,
  share,
  phoneCall,
  mapPin,
  palette,
  logOut,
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
