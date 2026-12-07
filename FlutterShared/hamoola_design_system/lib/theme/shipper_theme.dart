import 'package:material_ui/material_ui.dart';

import 'app_theme_factory.dart';
import 'shipper_colors.dart';

/// Material theme for ShipperApp only.
abstract final class ShipperTheme {
  static final ThemeData lightTheme = AppThemeFactory.light(
    primary: ShipperColors.primaryBlue,
    onPrimary: ShipperColors.white,
    secondary: ShipperColors.sharedGold,
    onSecondary: ShipperColors.onSharedGold,
    tertiary: ShipperColors.softBlueSurface,
    onTertiary: ShipperColors.textPrimary,
    background: ShipperColors.background,
    surface: ShipperColors.white,
    onSurface: ShipperColors.textPrimary,
    onSurfaceVariant: ShipperColors.textSecondary,
    outline: ShipperColors.inputBorder,
    outlineVariant: ShipperColors.border,
  );
}
