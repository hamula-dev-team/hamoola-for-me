import 'package:material_ui/material_ui.dart';

/// Design system color palette for ShipperApp (Sovereign Industrial Freight).
abstract final class ShipperColors {
  static const Color primary = Color(0xFF3B2878);
  static const Color primaryDark = Color(0xFF8B7CF6);
  static const Color secondary = Color(0xFFC2610C);
  static const Color copperAccent = Color(0xFFEF7800);
  static const Color background = Color(0xFFF4F4F7);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color borderDefault = Color(0xFFCBD5E1);
  static const Color borderSubtle = Color(0xFFE2E2E8);
  static const Color borderFocused = Color(0xFF3B2878);
  static const Color error = Color(0xFFDC2626);
  static const Color textPrimary = Color(0xFF11131C);
  static const Color textSecondary = Color(0xFF64748B);
  static const Color placeholder = Color(0xFF94A3B8);
  static const Color tollFreeBadgeBg = Color(0xFFEFEFF4);
  static const Color softBlueBadgeBg = Color(0xFFEFF6FF);
  static const Color blueCardBorder = Color(0xFFBFDBFE);
  static const Color readOnlyPillBg = Color(0xFFEFEFF4);
  static const Color amberCardBg = Color(0xFFFFFBEB);
  static const Color amberBadgeBg = Color(0xFFFEF3C7);
  static const Color amberDark = Color(0xFFB45309);
  static const Color whatsappBadgeBg = Color(0xFFDCFCE7);
  static const Color whatsappGreen = Color(0xFF16A34A);
  static const Color success = Color(0xFF15803D);
  static const Color softBlueIconBg = Color(0xFFDBEAFE);
  static const Color successPillBg = Color(0xFFE6F9EF);
  static const Color successPillBorder = Color(0xFFBBF7D0);
  static const Color dangerSurfaceBg = Color(0xFFFFF5F5);
  static const Color dangerSurfaceBorder = Color(0xFFFEE2E2);
  static const Color borderStrong = Color(0xFF94A3B8);
  static const Color accentOrange = Color(0xFFEA580C);
}

/// Design system corner radius tokens for ShipperApp.
abstract final class ShipperRadii {
  static const double badge = 8.0;
  static const double input = 12.0;
  static const double button = 12.0;
  static const double supportCard = 16.0;
  static const double modal = 20.0;
  static const double pill = 999.0;
}

/// Design system spacing and touch-target dimensions for ShipperApp.
abstract final class ShipperSizes {
  static const double inputMinHeight = 52.0;
  static const double ctaHeight = 52.0;
  static const double maxContentWidth = 480.0;
  static const double termsCircle = 22.0;
}

/// Semantic dual-theme extension for Light (default) and Dark modes in ShipperApp.
class HamoulaSemanticTheme extends ThemeExtension<HamoulaSemanticTheme> {
  const HamoulaSemanticTheme({
    required this.canvas,
    required this.surface,
    required this.surfaceSubtle,
    required this.borderDefault,
    required this.borderSubtle,
    required this.primary,
    required this.primarySoft,
    required this.copper,
    required this.copperSoft,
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
  final Color copper;
  final Color copperSoft;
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

  static const light = HamoulaSemanticTheme(
    canvas: Color(0xFFF4F4F7),
    surface: Color(0xFFFFFFFF),
    surfaceSubtle: Color(0xFFF8F8FA),
    borderDefault: Color(0xFFCBD5E1),
    borderSubtle: Color(0xFFE2E2E8),
    primary: Color(0xFF3B2878),
    primarySoft: Color(0xFFF2EFFB),
    copper: Color(0xFFC2610C),
    copperSoft: Color(0xFFFFF7ED),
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

  static const dark = HamoulaSemanticTheme(
    canvas: Color(0xFF090B12),
    surface: Color(0xFF131722),
    surfaceSubtle: Color(0xFF0E121B),
    borderDefault: Color(0xFF2D364C),
    borderSubtle: Color(0x17FFFFFF),
    primary: Color(0xFF8B7CF6),
    primarySoft: Color(0x298B7CF6),
    copper: Color(0xFFFB923C),
    copperSoft: Color(0x29EF7800),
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
  HamoulaSemanticTheme copyWith({
    Color? canvas,
    Color? surface,
    Color? surfaceSubtle,
    Color? borderDefault,
    Color? borderSubtle,
    Color? primary,
    Color? primarySoft,
    Color? copper,
    Color? copperSoft,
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
    return HamoulaSemanticTheme(
      canvas: canvas ?? this.canvas,
      surface: surface ?? this.surface,
      surfaceSubtle: surfaceSubtle ?? this.surfaceSubtle,
      borderDefault: borderDefault ?? this.borderDefault,
      borderSubtle: borderSubtle ?? this.borderSubtle,
      primary: primary ?? this.primary,
      primarySoft: primarySoft ?? this.primarySoft,
      copper: copper ?? this.copper,
      copperSoft: copperSoft ?? this.copperSoft,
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
  HamoulaSemanticTheme lerp(
    covariant ThemeExtension<HamoulaSemanticTheme>? other,
    double t,
  ) {
    if (other is! HamoulaSemanticTheme) return this;
    return HamoulaSemanticTheme(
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
      copper: Color.lerp(copper, other.copper, t) ?? copper,
      copperSoft: Color.lerp(copperSoft, other.copperSoft, t) ?? copperSoft,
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

/// Theme configuration matching Hamoula Sovereign Industrial Freight tokens.
abstract final class ShipperTheme {
  static const String fontFamily = 'Cairo';

  static OutlineInputBorder _buildBorder(Color color, double width) {
    return OutlineInputBorder(
      borderRadius: BorderRadius.circular(ShipperRadii.input),
      borderSide: BorderSide(color: color, width: width),
    );
  }

  static ThemeData _buildTheme(
    Brightness brightness,
    HamoulaSemanticTheme semantic,
  ) {
    final isDark = brightness == Brightness.dark;
    final errorColor =
        isDark ? const Color(0xFFEF4444) : const Color(0xFFDC2626);
    final baseScheme = ColorScheme.fromSeed(
      seedColor: semantic.primary,
      brightness: brightness,
      primary: semantic.primary,
      secondary: semantic.copper,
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
          minHeight: ShipperSizes.inputMinHeight,
        ),
        labelStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w500,
          color: semantic.textMuted,
        ),
        floatingLabelStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 13,
          fontWeight: FontWeight.w600,
          color: semantic.primary,
        ),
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
        border: _buildBorder(semantic.borderDefault, 1.2),
        enabledBorder: _buildBorder(semantic.borderDefault, 1.2),
        focusedBorder: _buildBorder(semantic.primary, 1.8),
        errorBorder: _buildBorder(errorColor, 1.2),
        focusedErrorBorder: _buildBorder(errorColor, 1.8),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: semantic.primary,
          foregroundColor: Colors.white,
          minimumSize: const Size(double.infinity, ShipperSizes.ctaHeight),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(ShipperRadii.button),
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

  /// Default Light theme for ShipperApp.
  static ThemeData light() =>
      _buildTheme(Brightness.light, HamoulaSemanticTheme.light);

  /// High-contrast Obsidian Dark theme for ShipperApp.
  static ThemeData dark() =>
      _buildTheme(Brightness.dark, HamoulaSemanticTheme.dark);
}
