import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';

import 'locale_storage.dart';
import 'supported_locales.dart';

/// Manages active [Locale] and notifies listeners immediately on change.
class LocaleController extends ChangeNotifier {
  LocaleController({
    LocaleStorage? storage,
    Locale initialLocale = HamoolaLocaleCodes.defaultLocale,
  })  : _storage = storage ?? SharedPreferencesLocaleStorage(),
        _locale = HamoolaLocaleCodes.resolveLocale(initialLocale.languageCode);

  final LocaleStorage _storage;
  Locale _locale;

  Locale get locale => _locale;

  TextDirection get textDirection => HamoolaLocaleCodes.textDirectionFor(_locale);

  bool get isArabic => _locale.languageCode == HamoolaLocaleCodes.arabic;

  bool get isEnglish => _locale.languageCode == HamoolaLocaleCodes.english;

  /// Loads persisted locale from storage. Falls back to Arabic ('ar') when
  /// absent or invalid; never reads system/device locale.
  Future<void> initialize() async {
    String? savedCode;
    try {
      savedCode = await _storage.readLanguageCode();
    } catch (_) {
      savedCode = null;
    }
    final resolved = HamoolaLocaleCodes.resolveLocale(savedCode);
    if (resolved.languageCode == _locale.languageCode) {
      return;
    }
    _locale = resolved;
    notifyListeners();
  }

  /// Updates active locale and persists it. No-op if already active.
  Future<void> setLocale(Locale nextLocale) async {
    final resolved = HamoolaLocaleCodes.resolveLocale(nextLocale.languageCode);
    if (resolved.languageCode == _locale.languageCode) {
      return;
    }
    _locale = resolved;
    notifyListeners();
    try {
      await _storage.writeLanguageCode(resolved.languageCode);
    } catch (_) {
      // Keep in-memory locale active even if persistence fails.
    }
  }

  Future<void> setLanguageCode(String languageCode) {
    return setLocale(HamoolaLocaleCodes.resolveLocale(languageCode));
  }
}
