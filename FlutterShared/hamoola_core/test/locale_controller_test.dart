import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:hamoola_core/hamoola_core.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _FailingLocaleStorage implements LocaleStorage {
  @override
  Future<String?> readLanguageCode() async => throw StateError('read error');

  @override
  Future<void> writeLanguageCode(String languageCode) async =>
      throw StateError('write error');
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  group('SharedPreferencesLocaleStorage', () {
    test('returns null when no language is stored', () async {
      final storage = SharedPreferencesLocaleStorage();
      expect(await storage.readLanguageCode(), isNull);
      expect(await storage.loadSavedLocale(), const Locale('ar'));
    });

    test('restores saved en and ar values', () async {
      SharedPreferences.setMockInitialValues(<String, Object>{
        SharedPreferencesLocaleStorage.defaultStorageKey: 'en',
      });
      final storage = SharedPreferencesLocaleStorage();
      expect(await storage.readLanguageCode(), 'en');
      expect(await storage.loadSavedLocale(), const Locale('en'));

      await storage.writeLanguageCode('ar');
      expect(await storage.readLanguageCode(), 'ar');
      expect(await storage.loadSavedLocale(), const Locale('ar'));
    });

    test('ignores invalid stored language and falls back to ar', () async {
      SharedPreferences.setMockInitialValues(<String, Object>{
        SharedPreferencesLocaleStorage.defaultStorageKey: 'fr',
      });
      final storage = SharedPreferencesLocaleStorage();
      expect(await storage.readLanguageCode(), isNull);
      expect(await storage.loadSavedLocale(), const Locale('ar'));
    });

    test('handles storage errors safely without throwing', () async {
      final controller = LocaleController(storage: _FailingLocaleStorage());
      await controller.initialize();
      expect(controller.locale, const Locale('ar'));
    });
  });

  group('LocaleController', () {
    test('defaults to Arabic and ignores platform/device locale', () async {
      TestWidgetsFlutterBinding.instance.platformDispatcher.localeTestValue =
          const Locale('en', 'US');
      addTearDown(
        TestWidgetsFlutterBinding
            .instance
            .platformDispatcher
            .clearLocaleTestValue,
      );

      final controller = LocaleController();
      await controller.initialize();

      expect(controller.locale, const Locale('ar'));
      expect(controller.textDirection, TextDirection.rtl);
      expect(controller.isArabic, isTrue);
    });

    test('restores saved English locale on initialize', () async {
      SharedPreferences.setMockInitialValues(<String, Object>{
        SharedPreferencesLocaleStorage.defaultStorageKey: 'en',
      });

      final controller = LocaleController();
      await controller.initialize();

      expect(controller.locale, const Locale('en'));
      expect(controller.textDirection, TextDirection.ltr);
      expect(controller.isEnglish, isTrue);
    });

    test('persists language change and notifies listeners', () async {
      final storage = SharedPreferencesLocaleStorage();
      final controller = LocaleController(storage: storage);
      var notifyCount = 0;
      controller.addListener(() => notifyCount++);

      await controller.setLocale(const Locale('en'));

      expect(controller.locale, const Locale('en'));
      expect(notifyCount, 1);
      expect(await storage.readLanguageCode(), 'en');

      await controller.setLocale(const Locale('ar'));
      expect(controller.locale, const Locale('ar'));
      expect(notifyCount, 2);
      expect(await storage.readLanguageCode(), 'ar');
    });

    test('does not notify listeners when selecting current locale', () async {
      final controller = LocaleController();
      var notifyCount = 0;
      controller.addListener(() => notifyCount++);

      await controller.setLocale(const Locale('ar'));
      expect(notifyCount, 0);

      await controller.setLocale(const Locale('en'));
      expect(notifyCount, 1);

      await controller.setLocale(const Locale('en'));
      expect(notifyCount, 1);
    });
  });
}
