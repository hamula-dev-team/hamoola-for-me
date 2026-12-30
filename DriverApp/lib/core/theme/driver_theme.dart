import 'package:material_ui/material_ui.dart';

/// Design system color palette for DriverApp (High-Visibility Freight Copper + Midnight Obsidian).
abstract final class DriverColors {
  static const Color primary = Color(0xFFEF7800);
  static const Color navy = Color(0xFF11172D);
  static const Color sovereignIndigo = Color(0xFF3B2878);
  static const Color background = Color(0xFFF4F4F7);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color borderDefault = Color(0xFFCBD5E1);
  static const Color borderSubtle = Color(0xFFE2E2E8);
  static const Color borderFocused = Color(0xFFEF7800);
  static const Color error = Color(0xFFDC2626);
  static const Color textPrimary = Color(0xFF11131C);
  static const Color textSecondary = Color(0xFF64748B);
  static const Color placeholder = Color(0xFF94A3B8);
  static const Color tollFreeBadgeBg = Color(0xFFEFEFF4);
  static const Color readOnlyPillBg = Color(0xFFEFEFF4);
  static const Color orangeBadgeBg = Color(0xFFFFF7ED);
  static const Color orangeBadgeTint = Color(0xFFFFEDD5);
  static const Color softBlueBadgeBg = Color(0xFFEFF6FF);
  static const Color blueCardBorder = Color(0xFFBFDBFE);
  static const Color whatsappBadgeBg = Color(0xFFDCFCE7);
  static const Color whatsappGreen = Color(0xFF16A34A);
  static const Color success = Color(0xFF15803D);
  static const Color successPillBorder = Color(0xFFBBF7D0);
  static const Color dangerSurfaceBg = Color(0xFFFFF5F5);
  static const Color dangerSurfaceBorder = Color(0xFFFEE2E2);
}

/// Design system corner radius tokens for DriverApp.
abstract final class DriverRadii {
  static const double badge = 8.0;
  static const double input = 12.0;
  static const double button = 12.0;
  static const double supportCard = 16.0;
  static const double modal = 20.0;
  static const double pill = 999.0;
}

/// Design system spacing and touch-target dimensions for DriverApp.
abstract final class DriverSizes {
  static const double inputMinHeight = 52.0;
  static const double ctaHeight = 52.0;
  static const double maxContentWidth = 480.0;
}

/// Semantic dual-theme extension for Light (default) and Dark cab modes in DriverApp.
class HamoulaDriverSemanticTheme
    extends ThemeExtension<HamoulaDriverSemanticTheme> {
  const HamoulaDriverSemanticTheme({
    required this.canvas,
    required this.surface,
    required this.surfaceSubtle,
    required this.borderDefault,
    required this.borderSubtle,
    required this.primary,
    required this.primarySoft,
    required this.authorityIndigo,
    required this.authoritySoft,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
    required this.success,
    required this.successBg,
    required this.warning,
    required this.warningBg,
    required this.danger,
    required this.dangerBg,
    required this.info,
    required this.infoBg,
  });

  final Color canvas;
  final Color surface;
  final Color surfaceSubtle;
  final Color borderDefault;
  final Color borderSubtle;
  final Color primary;
  final Color primarySoft;
  final Color authorityIndigo;
  final Color authoritySoft;
  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;
  final Color success;
  final Color successBg;
  final Color warning;
  final Color warningBg;
  final Color danger;
  final Color dangerBg;
  final Color info;
  final Color infoBg;

  static const light = HamoulaDriverSemanticTheme(
    canvas: Color(0xFFF4F4F7),
    surface: Color(0xFFFFFFFF),
    surfaceSubtle: Color(0xFFF8F8FA),
    borderDefault: Color(0xFFCBD5E1),
    borderSubtle: Color(0xFFE2E2E8),
    primary: Color(0xFFEF7800),
    primarySoft: Color(0xFFFFF7ED),
    authorityIndigo: Color(0xFF3B2878),
    authoritySoft: Color(0xFFF2EFFB),
    textPrimary: Color(0xFF11131C),
    textSecondary: Color(0xFF475569),
    textMuted: Color(0xFF64748B),
    success: Color(0xFF15803D),
    successBg: Color(0xFFDCFCE7),
    warning: Color(0xFF92400E),
    warningBg: Color(0xFFFEF3C7),
    danger: Color(0xFFB91C1C),
    dangerBg: Color(0xFFFEE2E2),
    info: Color(0xFF1E40AF),
    infoBg: Color(0xFFEFF6FF),
  );

  static const dark = HamoulaDriverSemanticTheme(
    canvas: Color(0xFF090B12),
    surface: Color(0xFF131722),
    surfaceSubtle: Color(0xFF0E121B),
    borderDefault: Color(0xFF2D364C),
    borderSubtle: Color(0x17FFFFFF),
    primary: Color(0xFFEF7800),
    primarySoft: Color(0x29EF7800),
    authorityIndigo: Color(0xFF8B7CF6),
    authoritySoft: Color(0x298B7CF6),
    textPrimary: Color(0xFFF8FAFC),
    textSecondary: Color(0xFFCBD5E1),
    textMuted: Color(0xFF94A3B8),
    success: Color(0xFF4ADE80),
    successBg: Color(0x2E16A34A),
    warning: Color(0xFFFCD34D),
    warningBg: Color(0x2ED97706),
    danger: Color(0xFFFCA5A5),
    dangerBg: Color(0x33DC2626),
    info: Color(0xFF93C5FD),
    infoBg: Color(0x293B82F6),
  );

  @override
  HamoulaDriverSemanticTheme copyWith({
    Color? canvas,
    Color? surface,
    Color? surfaceSubtle,
    Color? borderDefault,
    Color? borderSubtle,
    Color? primary,
    Color? primarySoft,
    Color? authorityIndigo,
    Color? authoritySoft,
    Color? textPrimary,
    Color? textSecondary,
    Color? textMuted,
    Color? success,
    Color? successBg,
    Color? warning,
    Color? warningBg,
    Color? danger,
    Color? dangerBg,
    Color? info,
    Color? infoBg,
  }) {
    return HamoulaDriverSemanticTheme(
      canvas: canvas ?? this.canvas,
      surface: surface ?? this.surface,
      surfaceSubtle: surfaceSubtle ?? this.surfaceSubtle,
      borderDefault: borderDefault ?? this.borderDefault,
      borderSubtle: borderSubtle ?? this.borderSubtle,
      primary: primary ?? this.primary,
      primarySoft: primarySoft ?? this.primarySoft,
      authorityIndigo: authorityIndigo ?? this.authorityIndigo,
      authoritySoft: authoritySoft ?? this.authoritySoft,
      textPrimary: textPrimary ?? this.textPrimary,
      textSecondary: textSecondary ?? this.textSecondary,
      textMuted: textMuted ?? this.textMuted,
      success: success ?? this.success,
      successBg: successBg ?? this.successBg,
      warning: warning ?? this.warning,
      warningBg: warningBg ?? this.warningBg,
      danger: danger ?? this.danger,
      dangerBg: dangerBg ?? this.dangerBg,
      info: info ?? this.info,
      infoBg: infoBg ?? this.infoBg,
    );
  }

  @override
  HamoulaDriverSemanticTheme lerp(
    covariant ThemeExtension<HamoulaDriverSemanticTheme>? other,
    double t,
  ) {
    if (other is! HamoulaDriverSemanticTheme) return this;
    return HamoulaDriverSemanticTheme(
      canvas: Color.lerp(canvas, other.canvas, t) ?? canvas,
      surface: Color.lerp(surface, other.surface, t) ?? surface,
      surfaceSubtle:
          Color.lerp(surfaceSubtle, other.surfaceSubtle, t) ?? surfaceSubtle,
      borderDefault:
          Color.lerp(borderDefault, other.borderDefault, t) ?? borderDefault,
      borderSubtle:
          Color.lerp(borderSubtle, other.borderSubtle, t) ?? borderSubtle,
      primary: Color.lerp(primary, other.primary, t) ?? primary,
      primarySoft:
          Color.lerp(primarySoft, other.primarySoft, t) ?? primarySoft,
      authorityIndigo:
          Color.lerp(authorityIndigo, other.authorityIndigo, t) ??
              authorityIndigo,
      authoritySoft:
          Color.lerp(authoritySoft, other.authoritySoft, t) ?? authoritySoft,
      textPrimary:
          Color.lerp(textPrimary, other.textPrimary, t) ?? textPrimary,
      textSecondary:
          Color.lerp(textSecondary, other.textSecondary, t) ?? textSecondary,
      textMuted: Color.lerp(textMuted, other.textMuted, t) ?? textMuted,
      success: Color.lerp(success, other.success, t) ?? success,
      successBg: Color.lerp(successBg, other.successBg, t) ?? successBg,
      warning: Color.lerp(warning, other.warning, t) ?? warning,
      warningBg: Color.lerp(warningBg, other.warningBg, t) ?? warningBg,
      danger: Color.lerp(danger, other.danger, t) ?? danger,
      dangerBg: Color.lerp(dangerBg, other.dangerBg, t) ?? dangerBg,
      info: Color.lerp(info, other.info, t) ?? info,
      infoBg: Color.lerp(infoBg, other.infoBg, t) ?? infoBg,
    );
  }
}

/// Theme configuration enforcing Hamoula DriverApp colors, Cairo font, and #EF7800 cab contrast.
abstract final class DriverTheme {
  static const String fontFamily = 'Cairo';

  static OutlineInputBorder buildInputBorder(Color color, double width) {
    return OutlineInputBorder(
      borderRadius: BorderRadius.circular(DriverRadii.input),
      borderSide: BorderSide(color: color, width: width),
    );
  }

  static ThemeData _buildTheme(
    Brightness brightness,
    HamoulaDriverSemanticTheme semantic,
  ) {
    final isDark = brightness == Brightness.dark;
    final errorColor =
        isDark ? const Color(0xFFEF4444) : const Color(0xFFDC2626);
    final baseScheme = ColorScheme.fromSeed(
      seedColor: semantic.primary,
      brightness: brightness,
      primary: semantic.primary,
      secondary: semantic.authorityIndigo,
      surface: semantic.surface,
      error: errorColor,
    );

    final baseTextTheme = TextTheme(
      headlineSmall: TextStyle(
        fontFamily: fontFamily,
        fontSize: 24,
        fontWeight: FontWeight.w700,
        color: semantic.textPrimary,
        height: 1.3,
      ),
      titleMedium: TextStyle(
        fontFamily: fontFamily,
        fontSize: 16,
        fontWeight: FontWeight.w700,
        color: semantic.textPrimary,
      ),
      bodyLarge: TextStyle(
        fontFamily: fontFamily,
        fontSize: 15,
        fontWeight: FontWeight.w500,
        color: semantic.textPrimary,
      ),
      bodyMedium: TextStyle(
        fontFamily: fontFamily,
        fontSize: 14,
        fontWeight: FontWeight.w400,
        color: semantic.textMuted,
        height: 1.45,
      ),
      bodySmall: TextStyle(
        fontFamily: fontFamily,
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: semantic.textPrimary,
      ),
    );

    final iconStateColor = WidgetStateColor.resolveWith((states) {
      if (states.contains(WidgetState.error)) {
        return errorColor;
      }
      if (states.contains(WidgetState.focused)) {
        return semantic.primary;
      }
      return semantic.textMuted;
    });

    final floatingLabelStateStyle = WidgetStateTextStyle.resolveWith((states) {
      final color = states.contains(WidgetState.error)
          ? errorColor
          : states.contains(WidgetState.focused)
              ? semantic.primary
              : semantic.textMuted;
      return TextStyle(
        fontFamily: fontFamily,
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: color,
      );
    });

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      fontFamily: fontFamily,
      extensions: [semantic],
      colorScheme: baseScheme.copyWith(
        onPrimary: Colors.white,
        onSurface: semantic.textPrimary,
        onSurfaceVariant: semantic.textSecondary,
        outline: semantic.borderDefault,
      ),
      scaffoldBackgroundColor: semantic.canvas,
      dividerColor: semantic.borderSubtle,
      textTheme: baseTextTheme,
      dialogTheme: DialogThemeData(
        backgroundColor: semantic.surface,
        titleTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 18,
          fontWeight: FontWeight.w700,
          color: semantic.textPrimary,
        ),
        contentTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w400,
          color: semantic.textSecondary,
          height: 1.5,
        ),
      ),
      snackBarTheme: const SnackBarThemeData(
        contentTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 13.5,
          fontWeight: FontWeight.w600,
          color: Colors.white,
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: semantic.surface,
        floatingLabelBehavior: FloatingLabelBehavior.auto,
        contentPadding: const EdgeInsetsDirectional.symmetric(
          horizontal: 14,
          vertical: 15,
        ),
        constraints: const BoxConstraints(
          minHeight: DriverSizes.inputMinHeight,
        ),
        prefixIconColor: iconStateColor,
        suffixIconColor: iconStateColor,
        labelStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w500,
          color: semantic.textMuted,
        ),
        floatingLabelStyle: floatingLabelStateStyle,
        hintStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w400,
          color: semantic.textMuted,
        ),
        errorStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 12,
          fontWeight: FontWeight.w500,
          color: semantic.danger,
          height: 1.3,
        ),
        errorMaxLines: 2,
        border: buildInputBorder(semantic.borderDefault, 1.2),
        enabledBorder: buildInputBorder(semantic.borderDefault, 1.2),
        focusedBorder: buildInputBorder(semantic.primary, 1.8),
        errorBorder: buildInputBorder(errorColor, 1.5),
        focusedErrorBorder: buildInputBorder(semantic.primary, 1.8),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: semantic.primary,
          foregroundColor: Colors.white,
          minimumSize: const Size(double.infinity, DriverSizes.ctaHeight),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(DriverRadii.button),
          ),
          elevation: 0,
          textStyle: const TextStyle(
            fontFamily: fontFamily,
            fontSize: 16,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          textStyle: const TextStyle(
            fontFamily: fontFamily,
            fontSize: 14,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }

  /// Default Light theme for DriverApp.
  static ThemeData light() =>
      _buildTheme(Brightness.light, HamoulaDriverSemanticTheme.light);

  /// Night-driving Obsidian Dark theme for DriverApp.
  static ThemeData dark() =>
      _buildTheme(Brightness.dark, HamoulaDriverSemanticTheme.dark);
}
