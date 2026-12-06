import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_add_balance_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_wallet_screen.dart';

Widget _wrap(Widget child) => MaterialApp(home: child);

void main() {
  setUpAll(TestWidgetsFlutterBinding.ensureInitialized);

  testWidgets('top-up screen shows unavailable state without payment details', (
    tester,
  ) async {
    var submitted = false;
    await tester.pumpWidget(
      _wrap(
        MerchantAddBalanceScreen(
          userRole: AuthUserRole.merchant,
          onSubmitDeposit: (_) => submitted = true,
        ),
      ),
    );

    expect(find.text('إضافة رصيد'), findsOneWidget);
    expect(
      find.text('شحن الرصيد غير متاح حالياً. لا تحوّل أي مبلغ عبر التطبيق.'),
      findsOneWidget,
    );
    expect(find.byType(TextFormField), findsNothing);
    expect(find.text('محفظة جيب'), findsNothing);
    expect(find.text('905027'), findsNothing);
    expect(submitted, isFalse);
  });

  testWidgets('wallet shows no fabricated balance or transactions', (
    tester,
  ) async {
    await tester.pumpWidget(
      _wrap(const MerchantWalletScreen(userRole: AuthUserRole.merchant)),
    );

    expect(
      find.text(
        'الإيداع والسحب غير متاحين حالياً؛ لا توجد أرصدة مؤكدة لعرضها.',
      ),
      findsOneWidget,
    );
    expect(find.text('سجل العمليات'), findsOneWidget);
    expect(find.text('لا توجد عمليات لعرضها'), findsOneWidget);
    expect(find.text('25000'), findsNothing);
    expect(find.textContaining('HM-1042'), findsNothing);
  });
}
