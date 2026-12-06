import 'package:material_ui/material_ui.dart';

/// Hamoola Design System Color Tokens
/// Direct 1-to-1 extraction from CSS design tokens and prototype specifications.
abstract final class AppColors {
  // ---------------------------------------------------------------------------
  // 1. Brand orange and supporting gold
  // ---------------------------------------------------------------------------
  static const Color brandOrange = Color(0xFFFF6B00);
  static const Color brandOrangePressed = Color(0xFFE85D04);
  static const Color brandOrangeLight = Color(0xFFFFF0E6);
  static const Color brandOrangeBorder = Color(0xFFFDBA74);
  static const Color brandOrangeText = Color(0xFF9A3412);
  static const Color brandOrangeTint = Color(0x1AFF6B00);
  static const Color brandOrangeSoftFill = Color(0x2EFF6B00);
  static const Color brandOrangeWash = Color(0x26FF6B00);
  static const Color brandOrangeDarkBg = Color(0xFF2D1E16);
  static const Color brandOrangeSoftShadow = Color(0x33FF6B00);
  static const Color brandOrangeHalo = Color(0x40FF6B00);
  static const Color brandOrangeButtonShadow = Color(0x55FF6B00);

  // Keep the established gold shades for supporting accents and status fills.
  static const Color primaryGold = brandOrange;
  static const Color goldAccent = Color(0xFFF59E0B);
  static const Color goldDark = Color(0xFFD97706);
  static const Color goldLight = Color(0xFFFEF3C7);
  static const Color goldLighter = Color(0xFFFFFBEB);
  static const Color goldBorder = Color(0xFFFDE68A);
  static const Color goldText = Color(0xFF92400E);

  // ---------------------------------------------------------------------------
  // 2. Navy & Slate Palette (الأساس الكحلي والليلي)
  // ---------------------------------------------------------------------------
  static const Color navyDark = Color(0xFF0F172A);
  static const Color navyMedium = Color(0xFF1E293B);
  static const Color navyLight = Color(0xFF1E3A5F);
  static const Color navyCorporate = Color(0xFF163A5F);
  static const Color royalBlue = Color(0xFF0755B8);
  static const Color slateMedium = Color(0xFF334155);

  // ---------------------------------------------------------------------------
  // 3. Neutral & Surface Palette (الخلفيات والأسطح والنصوص)
  // ---------------------------------------------------------------------------
  static const Color backgroundLight = Color(0xFFF8FAFC);
  static const Color surfaceLight = Color(0xFFFFFFFF);
  static const Color backgroundDark = Color(0xFF0F172A);
  static const Color surfaceDark = Color(0xFF1E293B);

  static const Color textWhite = Color(0xFFFFFFFF);
  static const Color textMainLight = Color(0xFF0F172A);
  static const Color textMutedLight = Color(0xFF64748B);
  static const Color textSubtle = Color(0xFF94A3B8);

  static const Color borderLight = Color(0xFFE2E8F0);
  static const Color borderLightInput = Color(0xFFCBD5E1);
  static const Color borderDark = Color(
    0x3394A3B8,
  ); // rgba(148, 163, 184, 0.20)

  // ---------------------------------------------------------------------------
  // 4. Semantic / Status Colors
  // ---------------------------------------------------------------------------
  // Success (مكتمل / متاح / موثق)
  static const Color success = Color(0xFF10B981);
  static const Color successDark = Color(0xFF16A34A);
  static const Color successBg = Color(0xFFECFDF5);
  static const Color successBorder = Color(0xFFBBF7D0);
  static const Color successText = Color(0xFF065F46);
  static const Color successDarkBg = Color(0xFF064E3B);
  static const Color successDarkSurface = Color(0xFF132A24);
  static const Color successDarkBorder = Color(0xFF065F46);
  static const Color successDarkText = Color(0xFFA7F3D0);
  static const Color successSoftFill = Color(0x2E10B981);
  static const Color successTint = Color(0x1F10B981);
  static const Color successWash = Color(0x1A10B981);

  // Warning / Pending (معلق / قيد المراجعة)
  static const Color warning = Color(0xFFD97706);
  static const Color warningAccent = Color(0xFFF59E0B);
  static const Color warningBg = Color(0xFFFEF3C7);
  static const Color warningText = Color(0xFF92400E);
  static const Color warningDarkBg = Color(0xFF451A03);
  static const Color warningDarkBorder = Color(0xFF92400E);
  static const Color warningDarkText = Color(0xFFFCD34D);

  // Error / Danger (technical failures, urgent danger, destructive actions)
  static const Color error = Color(0xFFEF4444);
  static const Color errorDark = Color(0xFFDC2626);
  static const Color errorBg = Color(0xFFFEF2F2);
  static const Color errorText = Color(0xFF991B1B);
  static const Color errorBorder = Color(0xFFFECACA);
  static const Color errorDarkBg = Color(0xFF450A0A);
  static const Color errorDarkBorder = Color(0xFF7F1D1D);
  static const Color errorDarkText = Color(0xFFFCA5A5);

  // Non-danger terminal states such as cancelled/rejected remain neutral.
  static const Color statusNeutralBg = Color(0xFFF1F5F9);
  static const Color statusNeutralText = Color(0xFF475569);
  static const Color statusNeutralBorder = Color(0xFFE2E8F0);
  static const Color statusNeutralDarkBg = Color(0xFF334155);
  static const Color statusNeutralDarkText = Color(0xFFE2E8F0);
  static const Color statusNeutralDarkBorder = Color(0xFF475569);

  // Info (معلومات / تتبع / إرشادات)
  static const Color info = Color(0xFF3B82F6);
  static const Color infoBg = Color(0xFFEFF6FF);
  static const Color infoText = Color(0xFF1D4ED8);
  static const Color infoBorder = Color(0xFFBFDBFE);
  static const Color infoDarkBg = Color(0xFF172554);
  static const Color infoDarkSurface = Color(0xFF132238);
  static const Color infoDarkBorder = Color(0xFF1E40AF);
  static const Color infoDarkText = Color(0xFFBFDBFE);
  static const Color infoSoftFill = Color(0x2E3B82F6);
  static const Color infoTint = Color(0x1A3B82F6);

  // ---------------------------------------------------------------------------
  // 5. Gradients
  // ---------------------------------------------------------------------------
  static const LinearGradient goldBrandGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [brandOrange, brandOrangePressed],
  );

  static const LinearGradient navyHeroGradient = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [Color(0xFF0F172A), Color(0xFF1E293B)],
  );
}
