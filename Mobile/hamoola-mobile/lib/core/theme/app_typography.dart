import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';

/// Hamoola Design System Typography Tokens
/// Unified typography scale using Cairo for every application text style.
abstract final class AppTypography {
  // ---------------------------------------------------------------------------
  // 1. Font Families
  // ---------------------------------------------------------------------------
  static const String primaryFontFamily = 'Cairo';
  static const String dataFontFamily = primaryFontFamily;

  /// Creates a Cairo TextStyle while retaining the same styling parameters
  /// accepted by the former dynamic font-style calls.
  static TextStyle cairo({
    TextStyle? textStyle,
    Color? color,
    Color? backgroundColor,
    double? fontSize,
    FontWeight? fontWeight,
    ui.FontStyle? fontStyle,
    double? letterSpacing,
    double? wordSpacing,
    ui.TextBaseline? textBaseline,
    double? height,
    ui.Locale? locale,
    ui.Paint? foreground,
    ui.Paint? background,
    List<ui.Shadow>? shadows,
    List<ui.FontFeature>? fontFeatures,
    ui.TextDecoration? decoration,
    Color? decorationColor,
    ui.TextDecorationStyle? decorationStyle,
    double? decorationThickness,
  }) {
    return (textStyle ?? const TextStyle()).copyWith(
      fontFamily: primaryFontFamily,
      color: color,
      backgroundColor: backgroundColor,
      fontSize: fontSize,
      fontWeight: fontWeight,
      fontStyle: fontStyle,
      letterSpacing: letterSpacing,
      wordSpacing: wordSpacing,
      textBaseline: textBaseline,
      height: height,
      locale: locale,
      foreground: foreground,
      background: background,
      shadows: shadows,
      fontFeatures: fontFeatures,
      decoration: decoration,
      decorationColor: decorationColor,
      decorationStyle: decorationStyle,
      decorationThickness: decorationThickness,
    );
  }

  // ---------------------------------------------------------------------------
  // 2. Text Styles (Light Theme Defaults)
  // ---------------------------------------------------------------------------

  /// العناوين الرئيسية للشاشات (19px, Bold 700)
  static TextStyle get pageTitle =>
      cairo(fontSize: 19.0, fontWeight: FontWeight.w700, height: 1.35);

  /// عناوين الأقسام الرئيسية (15.5px, SemiBold 600)
  static TextStyle get sectionTitle =>
      cairo(fontSize: 15.5, fontWeight: FontWeight.w600, height: 1.35);

  /// عناوين الكروت والبطاقات (13.5px, SemiBold 600)
  static TextStyle get cardTitle =>
      cairo(fontSize: 13.5, fontWeight: FontWeight.w600, height: 1.35);

  /// النصوص الأساسية والبيانات (12.5px, Medium 500)
  static TextStyle get bodyMedium =>
      cairo(fontSize: 12.5, fontWeight: FontWeight.w500, height: 1.45);

  /// النصوص الأساسية (12.5px, Regular 400)
  static TextStyle get bodyRegular =>
      cairo(fontSize: 12.5, fontWeight: FontWeight.w400, height: 1.45);

  /// النصوص الوصفية والتصنيفات (11px, Regular 400)
  static TextStyle get secondary =>
      cairo(fontSize: 11.0, fontWeight: FontWeight.w400, height: 1.4);

  /// التواريخ والملاحظات الدقيقة (10px, Regular 400)
  static TextStyle get caption =>
      cairo(fontSize: 10.0, fontWeight: FontWeight.w400, height: 1.3);

  /// نصوص الأزرار الرئيسية (13px, SemiBold 600)
  static TextStyle get buttonText =>
      cairo(fontSize: 13.0, fontWeight: FontWeight.w600, height: 1.2);

  /// الشارات وحالات الطلب (9.5px, SemiBold 600)
  static TextStyle get badgeText =>
      cairo(fontSize: 9.5, fontWeight: FontWeight.w600, height: 1.2);

  // ---------------------------------------------------------------------------
  // 3. Metrics / Data Styles (Cairo)
  // ---------------------------------------------------------------------------

  /// أرقام العدادات والإحصائيات الكبيرة (22px, Bold 700)
  static TextStyle get metricLarge =>
      cairo(fontSize: 22.0, fontWeight: FontWeight.w700);

  /// أرقام الأوزان والحمولات والأسعار (14px, SemiBold 600)
  static TextStyle get metricMedium =>
      cairo(fontSize: 14.0, fontWeight: FontWeight.w600);

  // ---------------------------------------------------------------------------
  // 4. Material TextTheme Bridge
  // ---------------------------------------------------------------------------
  static TextTheme createTextTheme(Color textColor, Color mutedColor) {
    return TextTheme(
      headlineSmall: pageTitle.copyWith(color: textColor),
      titleMedium: sectionTitle.copyWith(color: textColor),
      titleSmall: cardTitle.copyWith(color: textColor),
      bodyMedium: bodyMedium.copyWith(color: textColor),
      bodySmall: secondary.copyWith(color: mutedColor),
      labelLarge: buttonText,
      labelSmall: caption.copyWith(color: mutedColor),
    );
  }
}
