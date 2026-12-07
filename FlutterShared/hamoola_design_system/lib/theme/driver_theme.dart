import 'package:material_ui/material_ui.dart';

import 'app_theme_factory.dart';
import 'driver_colors.dart';

/// Material theme for DriverApp only.
abstract final class DriverTheme {
  static final ThemeData lightTheme = AppThemeFactory.light(
    primary: DriverColors.royalGold,
    onPrimary: DriverColors.white,
    secondary: DriverColors.brightGold,
    onSecondary: DriverColors.softCharcoal,
    tertiary: DriverColors.steelBlue,
    onTertiary: DriverColors.white,
    background: DriverColors.white,
    surface: DriverColors.white,
    onSurface: DriverColors.softCharcoal,
    onSurfaceVariant: DriverColors.softCharcoal,
    outline: DriverColors.metallicSilver,
    outlineVariant: DriverColors.metallicSilver,
  );
}
