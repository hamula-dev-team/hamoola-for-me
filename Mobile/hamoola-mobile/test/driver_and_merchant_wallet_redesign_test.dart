import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/core/theme/app_colors.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_wallet_screen.dart';

Widget _wrap(Widget child) => MaterialApp(
  home: child,
  theme: ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(seedColor: AppColors.primaryGold),
    textTheme: ThemeData().textTheme.apply(fontFamily: 'Cairo'),
  ),
);

void main() {
  setUpAll(TestWidgetsFlutterBinding.ensureInitialized);

  for (final role in [
    AuthUserRole.driver,
    AuthUserRole.merchant,
    AuthUserRole.client,
  ]) {
    testWidgets(
      'wallet for $role shows no fabricated balance or transactions',
      (tester) async {
        await tester.pumpWidget(_wrap(MerchantWalletScreen(userRole: role)));
        await tester.pumpAndSettle();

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
        expect(find.textContaining('WD-204'), findsNothing);
      },
    );
  }
}
