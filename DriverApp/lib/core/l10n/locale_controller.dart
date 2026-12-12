import 'package:material_ui/material_ui.dart';

/// Controls the active app locale for DriverApp, defaulting to Arabic (RTL).
class LocaleController extends ChangeNotifier {
  LocaleController({Locale initialLocale = const Locale('ar')})
      : _locale = initialLocale;

  Locale _locale;

  Locale get locale => _locale;

  bool get isArabic => _locale.languageCode == 'ar';

  void toggleLocale() {
    _locale = isArabic ? const Locale('en') : const Locale('ar');
    notifyListeners();
  }

  void setLocale(Locale nextLocale) {
    if (_locale == nextLocale) return;
    _locale = nextLocale;
    notifyListeners();
  }
}
