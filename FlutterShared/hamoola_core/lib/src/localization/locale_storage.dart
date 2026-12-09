import 'dart:ui';

import 'package:shared_preferences/shared_preferences.dart';

import 'supported_locales.dart';

/// Abstraction for persisting and restoring the selected app language.
abstract interface class LocaleStorage {
  Future<String?> readLanguageCode();
  Future<void> writeLanguageCode(String languageCode);
}

/// SharedPreferences-backed locale storage.
/// Never reads device/system locale as a fallback.
class SharedPreferencesLocaleStorage implements LocaleStorage {
  SharedPreferencesLocaleStorage({
    this.storageKey = defaultStorageKey,
    Future<SharedPreferences> Function()? preferencesProvider,
  }) : _preferencesProvider = preferencesProvider ?? SharedPreferences.getInstance;

  static const String defaultStorageKey = 'hamoola_locale';

  final String storageKey;
  final Future<SharedPreferences> Function() _preferencesProvider;

  @override
  Future<String?> readLanguageCode() async {
    try {
      final prefs = await _preferencesProvider();
      final raw = prefs.getString(storageKey);
      return HamoolaLocaleCodes.isSupported(raw) ? raw : null;
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> writeLanguageCode(String languageCode) async {
    final normalized = HamoolaLocaleCodes.normalize(languageCode);
    try {
      final prefs = await _preferencesProvider();
      await prefs.setString(storageKey, normalized);
    } catch (_) {
      // Ignore storage write failures so UI remains responsive.
    }
  }

  Future<Locale> loadSavedLocale() async {
    final code = await readLanguageCode();
    return HamoolaLocaleCodes.resolveLocale(code);
  }
}
