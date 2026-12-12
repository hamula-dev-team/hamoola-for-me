import 'package:material_ui/material_ui.dart';

/// Design system color palette for DriverApp.
abstract final class DriverColors {
  static const Color primary = Color(0xFFEF7800);
  static const Color navy = Color(0xFF11172D);
  static const Color background = Color(0xFFF8FAFC);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color borderDefault = Color(0xFFCBD5E1);
  static const Color borderSubtle = Color(0xFFE2E8F0);
  static const Color borderFocused = Color(0xFFEF7800);
  static const Color error = Color(0xFFDC2626);
  static const Color textPrimary = Color(0xFF11172D);
  static const Color textSecondary = Color(0xFF64748B);
  static const Color placeholder = Color(0xFF94A3B8);
  static const Color tollFreeBadgeBg = Color(0xFFF1F5F9);
  static const Color readOnlyPillBg = Color(0xFFF1F5F9);
  static const Color orangeBadgeBg = Color(0xFFFFF7ED);
  static const Color orangeBadgeTint = Color(0xFFFFEDD5);
  static const Color softBlueBadgeBg = Color(0xFFEFF6FF);
  static const Color blueCardBorder = Color(0xFFBFDBFE);
  static const Color whatsappBadgeBg = Color(0xFFDCFCE7);
  static const Color whatsappGreen = Color(0xFF16A34A);
  static const Color success = Color(0xFF15803D);
}

/// Design system corner radius tokens for DriverApp.
abstract final class DriverRadii {
  static const double input = 12.0;
  static const double button = 12.0;
  static const double supportCard = 14.0;
  static const double pill = 999.0;
  static const double badge = 12.0;
}

/// Design system spacing and touch-target dimensions for DriverApp.
abstract final class DriverSizes {
  static const double inputMinHeight = 52.0;
  static const double ctaHeight = 52.0;
  static const double maxContentWidth = 480.0;
}

/// Theme configuration enforcing DriverApp colors, Cairo font, and #EF7800 focus borders.
abstract final class DriverTheme {
  static const String fontFamily = 'Cairo';

  static OutlineInputBorder buildInputBorder(Color color, double width) {
    return OutlineInputBorder(
      borderRadius: BorderRadius.circular(DriverRadii.input),
      borderSide: BorderSide(color: color, width: width),
    );
  }

  static ThemeData light() {
    final baseScheme = ColorScheme.fromSeed(
      seedColor: DriverColors.primary,
      brightness: Brightness.light,
      primary: DriverColors.primary,
      secondary: DriverColors.navy,
      surface: DriverColors.surface,
      error: DriverColors.error,
    );

    const baseTextTheme = TextTheme(
      headlineSmall: TextStyle(
        fontFamily: fontFamily,
        fontSize: 24,
        fontWeight: FontWeight.w700,
        color: DriverColors.textPrimary,
        height: 1.3,
      ),
      titleMedium: TextStyle(
        fontFamily: fontFamily,
        fontSize: 16,
        fontWeight: FontWeight.w700,
        color: DriverColors.textPrimary,
      ),
      bodyLarge: TextStyle(
        fontFamily: fontFamily,
        fontSize: 15,
        fontWeight: FontWeight.w500,
        color: DriverColors.textPrimary,
      ),
      bodyMedium: TextStyle(
        fontFamily: fontFamily,
        fontSize: 14,
        fontWeight: FontWeight.w400,
        color: DriverColors.textSecondary,
        height: 1.45,
      ),
      bodySmall: TextStyle(
        fontFamily: fontFamily,
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: DriverColors.textPrimary,
      ),
    );

    final iconStateColor = WidgetStateColor.resolveWith((states) {
      if (states.contains(WidgetState.error)) {
        return DriverColors.error;
      }
      if (states.contains(WidgetState.focused)) {
        return DriverColors.primary;
      }
      return DriverColors.textSecondary;
    });

    final floatingLabelStateStyle = WidgetStateTextStyle.resolveWith((states) {
      final color = states.contains(WidgetState.error)
          ? DriverColors.error
          : states.contains(WidgetState.focused)
              ? DriverColors.primary
              : DriverColors.textSecondary;
      return TextStyle(
        fontFamily: fontFamily,
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: color,
      );
    });

    return ThemeData(
      useMaterial3: true,
      fontFamily: fontFamily,
      colorScheme: baseScheme.copyWith(
        onPrimary: Colors.white,
        onSurface: DriverColors.textPrimary,
        onSurfaceVariant: DriverColors.textSecondary,
        outline: DriverColors.borderDefault,
      ),
      scaffoldBackgroundColor: DriverColors.background,
      dividerColor: DriverColors.borderSubtle,
      textTheme: baseTextTheme,
      dialogTheme: const DialogThemeData(
        titleTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 18,
          fontWeight: FontWeight.w700,
          color: DriverColors.textPrimary,
        ),
        contentTextStyle: TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w400,
          color: DriverColors.textSecondary,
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
        fillColor: DriverColors.surface,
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
        labelStyle: const TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w500,
          color: DriverColors.textSecondary,
        ),
        floatingLabelStyle: floatingLabelStateStyle,
        hintStyle: const TextStyle(
          fontFamily: fontFamily,
          fontSize: 14,
          fontWeight: FontWeight.w400,
          color: DriverColors.placeholder,
        ),
        errorStyle: const TextStyle(
          fontFamily: fontFamily,
          fontSize: 12,
          fontWeight: FontWeight.w500,
          color: DriverColors.error,
          height: 1.3,
        ),
        errorMaxLines: 2,
        border: buildInputBorder(DriverColors.borderDefault, 1.2),
        enabledBorder: buildInputBorder(DriverColors.borderDefault, 1.2),
        focusedBorder: buildInputBorder(DriverColors.borderFocused, 1.8),
        errorBorder: buildInputBorder(DriverColors.error, 1.5),
        focusedErrorBorder: buildInputBorder(DriverColors.borderFocused, 1.8),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: DriverColors.primary,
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
}
