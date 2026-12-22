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
  wifiOff,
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
  chevronEnd,
  chevronUp,
  copy,
  mapPin,
  archive,
  keyRound,
  fingerprint,
  fileText,
  headphones,
  messageSquare,
  share,
  phoneCall,
  palette,
  logOut,
  calendar,
  camera,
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
