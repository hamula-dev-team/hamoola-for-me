import 'dart:ui';

/// Supported language codes and locales for Hamoola Flutter applications.
abstract final class HamoolaLocaleCodes {
  static const String arabic = 'ar';
  static const String english = 'en';

  static const Locale defaultLocale = Locale(arabic);
  static const List<Locale> supportedLocales = <Locale>[
    Locale(arabic),
    Locale(english),
  ];

  static bool isSupported(String? languageCode) {
    return languageCode == arabic || languageCode == english;
  }

  static String normalize(String? languageCode) {
    return isSupported(languageCode) ? languageCode! : arabic;
  }

  static Locale resolveLocale(String? languageCode) {
    return Locale(normalize(languageCode));
  }

  static TextDirection textDirectionFor(Locale locale) {
    return locale.languageCode == arabic ? TextDirection.rtl : TextDirection.ltr;
  }
}
