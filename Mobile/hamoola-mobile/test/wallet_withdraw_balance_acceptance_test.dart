import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/core/constants/app_strings.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/merchant/presentation/screens/wallet_withdraw_balance_screen.dart';

Widget wrapTestWidget(Widget child) {
  return MaterialApp(
    home: Directionality(textDirection: TextDirection.rtl, child: child),
  );
}

void main() {
  testWidgets(
    'driver withdrawal is unavailable with no fake balance or success',
    (tester) async {
      var submitted = false;
      await tester.pumpWidget(
        wrapTestWidget(
          WalletWithdrawBalanceScreen(
            userRole: AuthUserRole.driver,
            onSubmitWithdrawal: (_) => submitted = true,
          ),
        ),
      );

      expect(find.text(AppStrings.withdrawBalanceTitle), findsOneWidget);
      expect(find.text('السحب غير متاح حالياً.'), findsOneWidget);
      expect(find.textContaining('25,000'), findsNothing);
      expect(find.byType(TextFormField), findsNothing);
      expect(find.textContaining('تم إرسال طلب السحب'), findsNothing);
      expect(submitted, isFalse);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('non-driver roles retain the withdrawal restriction', (
    tester,
  ) async {
    await tester.pumpWidget(
      wrapTestWidget(
        const WalletWithdrawBalanceScreen(userRole: AuthUserRole.merchant),
      ),
    );

    expect(find.text('سحب الرصيد مخصص للسائقين فقط.'), findsOneWidget);
    expect(find.text('السحب غير متاح حالياً.'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('unavailable screen fits a compact viewport', (tester) async {
    tester.view.physicalSize = const Size(360, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      wrapTestWidget(
        const WalletWithdrawBalanceScreen(userRole: AuthUserRole.driver),
      ),
    );

    expect(find.text('السحب غير متاح حالياً.'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
