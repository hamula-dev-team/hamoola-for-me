import 'package:material_ui/material_ui.dart';

/// Design system color palette for ShipperApp.
abstract final class ShipperColors {
  static const Color primary = Color(0xFF0F4C81);
  static const Color secondary = Color(0xFFF59E0B);
  static const Color background = Color(0xFFF8FAFC);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color borderDefault = Color(0xFFCBD5E1);
  static const Color borderSubtle = Color(0xFFE2E8F0);
  static const Color borderFocused = Color(0xFF0F4C81);
  static const Color error = Color(0xFFDC2626);
  static const Color textPrimary = Color(0xFF0F172A);
  static const Color textSecondary = Color(0xFF64748B);
  static const Color placeholder = Color(0xFF94A3B8);
  static const Color tollFreeBadgeBg = Color(0xFFF1F5F9);
  static const Color softBlueBadgeBg = Color(0xFFEFF6FF);
  static const Color blueCardBorder = Color(0xFFBFDBFE);
  static const Color readOnlyPillBg = Color(0xFFF1F5F9);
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
  static const double input = 12.0;
  static const double button = 12.0;
  static const double supportCard = 14.0;
  static const double pill = 999.0;
  static const double badge = 12.0;
}

/// Design system spacing and touch-target dimensions for ShipperApp.
abstract final class ShipperSizes {
  static const double inputMinHeight = 52.0;
  static const double ctaHeight = 52.0;
  static const double maxContentWidth = 480.0;
  static const double termsCircle = 22.0;
}

/// Theme configuration matching ShipperApp visual tokens.
abstract final class ShipperTheme {
  static const String fontFamily = 'Cairo';

  static ThemeData light() {
    final baseScheme = ColorScheme.fromSeed(
      seedColor: ShipperColors.primary,
      brightness: Brightness.light,
      primary: ShipperColors.primary,
      secondary: ShipperColors.secondary,
      surface: ShipperColors.surface,
      error: ShipperColors.error,
    );

    OutlineInputBorder buildBorder(Color color, double width) {
      return OutlineInputBorder(
        borderRadius: BorderRadius.circular(ShipperRadii.input),
        borderSide: BorderSide(color: color, width: width),
      );
    }

    const baseTextTheme = TextTheme(
      headlineSmall: TextStyle(
        fontFamily: fontFamily,
        fontSize: 24,
        fontWeight: FontWeight.w700,
        color: ShipperColors.textPrimary,
        height: 1.3,
      ),
      titleMedium: TextStyle(
        fontFamily: fontFamily,
        fontSize: 16,
        fontWeight: FontWeight.w700,
        color: ShipperColors.textPrimary,
      ),
      bodyLarge: TextStyle(
        fontFamily: fontFamily,
        fontSize: 15,
        fontWeight: FontWeight.w500,
        color: ShipperColors.textPrimary,
      ),
      bodyMedium: TextStyle(
        fontFamily: fontFamily,
        fontSize: 14,
        fontWeight: FontWeight.w400,
        color: ShipperColors.textSecondary,
        height: 1.45,
      ),
      bodySmall: TextStyle(
        fontFamily: fontFamily,
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: ShipperColors.textPrimary,
      ),
    );

    return ThemeData(
      useMaterial3: true,
      fontFamily: fontFamily,
      colorScheme: baseScheme.copyWith(
        onPrimary: Colors.white,
        onSurface: ShipperColors.textPrimary,
        onSurfaceVariant: ShipperColors.textSecondary,
        outline: ShipperColors.borderDefault,
      ),
      scaffoldBackgroundColor: ShipperColors.background,
      dividerColor: ShipperColors.borderSubtle,
      textTheme: baseTextTheme,
      dialogTheme: const DialogThemeData(
        titleTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 18,
          fontWeight: FontWeight.w700,
          color: ShipperColors.textPrimary,
        ),
        contentTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w400,
          color: ShipperColors.textSecondary,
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
        fillColor: ShipperColors.surface,
        floatingLabelBehavior: FloatingLabelBehavior.auto,
        contentPadding: const EdgeInsetsDirectional.symmetric(
          horizontal: 14,
          vertical: 15,
        ),
        constraints: const BoxConstraints(
          minHeight: ShipperSizes.inputMinHeight,
        ),
        labelStyle: const TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w500,
          color: ShipperColors.textSecondary,
        ),
        floatingLabelStyle: const TextStyle(
          fontFamily: fontFamily,
          fontSize: 13,
          fontWeight: FontWeight.w600,
          color: ShipperColors.primary,
        ),
        hintStyle: const TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w400,
          color: ShipperColors.placeholder,
        ),
        errorStyle: const TextStyle(
          fontFamily: fontFamily,
          fontSize: 12,
          fontWeight: FontWeight.w500,
          color: ShipperColors.error,
          height: 1.3,
        ),
        errorMaxLines: 2,
        border: buildBorder(ShipperColors.borderDefault, 1.2),
        enabledBorder: buildBorder(ShipperColors.borderDefault, 1.2),
        focusedBorder: buildBorder(ShipperColors.borderFocused, 1.8),
        errorBorder: buildBorder(ShipperColors.error, 1.2),
        focusedErrorBorder: buildBorder(ShipperColors.error, 1.8),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: ShipperColors.primary,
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
}
