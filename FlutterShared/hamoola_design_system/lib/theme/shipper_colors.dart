import 'package:material_ui/material_ui.dart';

/// ShipperApp brand palette, independent from DriverApp.
abstract final class ShipperColors {
  static const Color primaryBlue = Color(0xFF0B5ED7);
  static const Color sharedGold = Color(0xFFFFC107);
  static const Color softBlueSurface = Color(0xFFE7F1FF);
  static const Color white = Color(0xFFFFFFFF);

  // The documented primary background remains white.
  static const Color background = white;

  // Provisional neutral tokens retained for theme wiring until the owner
  // approves the neutral palette in shipper-app-design-system.md.
  static const Color provisionalSurfaceSubtle = Color(0xFFF8FAFC);
  static const Color textPrimary = Color(0xFF0F172A);
  static const Color textSecondary = Color(0xFF64748B);
  static const Color border = Color(0xFFE2E8F0);
  static const Color inputBorder = Color(0xFFCBD5E1);
  static const Color onSharedGold = Color(0xFF0F172A);
}
