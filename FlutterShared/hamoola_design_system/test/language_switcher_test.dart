import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hamoola_core/hamoola_core.dart';
import 'package:hamoola_design_system/hamoola_design_system.dart';

class _InMemoryLocaleStorage implements LocaleStorage {
  String? _code;

  @override
  Future<String?> readLanguageCode() async => _code;

  @override
  Future<void> writeLanguageCode(String languageCode) async {
    _code = languageCode;
  }
}

void main() {
  testWidgets('LanguageSwitcher displays both options and updates LocaleController', (
    WidgetTester tester,
  ) async {
    final controller = LocaleController(storage: _InMemoryLocaleStorage());
    await controller.initialize();

    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.rtl,
        child: LanguageSwitcher(controller: controller),
      ),
    );

    expect(find.text('العربية'), findsOneWidget);
    expect(find.text('English'), findsOneWidget);
    expect(controller.isArabic, isTrue);

    await tester.tap(find.text('English'));
    await tester.pumpAndSettle();

    expect(controller.isEnglish, isTrue);
    expect(controller.textDirection, TextDirection.ltr);

    await tester.tap(find.text('العربية'));
    await tester.pumpAndSettle();

    expect(controller.isArabic, isTrue);
    expect(controller.textDirection, TextDirection.rtl);
  });
}
