import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flutter_application/core/constants/app_strings.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_account_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_add_balance_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_wallet_screen.dart';

void main() {
  setUpAll(() {
    TestWidgetsFlutterBinding.ensureInitialized();
  });

  Widget wrapWidget(Widget child) {
    return MaterialApp(
      theme: AppTheme.lightTheme,
      locale: const Locale('ar'),
      home: child,
    );
  }

  group('MerchantAccountScreen Tests', () {
    testWidgets(
      'renders account hub matching Image 4 with profile card, metrics, and menu groups',
      (tester) async {
        bool backTapped = false;
        bool walletTapped = false;
        bool supportTapped = false;
        bool logoutTapped = false;

        tester.view.physicalSize = const Size(800, 1600);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        await tester.pumpWidget(
          wrapWidget(
            MerchantAccountScreen(
              onBack: () => backTapped = true,
              onWallet: () => walletTapped = true,
              onSupport: () => supportTapped = true,
              onLogout: () => logoutTapped = true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Verify Header and Bottom Nav Account Label
        expect(find.text('حسابي'), findsWidgets);

        // Verify Profile Info & Verified / Commercial Badges
        expect(find.text('مؤسسة النور للتجارة العامة'), findsOneWidget);
        expect(find.text('موثق'), findsOneWidget);
        expect(find.text('حساب تجاري'), findsOneWidget);
        expect(find.text('+967 777 123 456'), findsOneWidget);
        expect(find.text('783707104'), findsOneWidget);

        // Verify 3 Activity Summary Indicators
        expect(find.text('حمولة مسجلة'), findsOneWidget);
        expect(find.text('طلبات نشطة'), findsOneWidget);
        expect(find.text('رحلة مكتملة'), findsOneWidget);

        // Verify Menu Groups & Items (Image 2)
        expect(find.text('بيانات المؤسسة'), findsOneWidget);
        expect(find.text('تعديل بيانات المؤسسة'), findsWidgets);
        expect(find.text('بيانات السجل التجاري'), findsOneWidget);
        expect(find.text('معلومات المؤسسة'), findsOneWidget);
        expect(find.text('بيانات التواصل'), findsOneWidget);
        expect(find.text('العنوان والموقع'), findsOneWidget);

        expect(find.text('عمليات حمولة'), findsOneWidget);
        expect(find.text('طلباتي'), findsWidgets);
        expect(find.text('حمولاتي'), findsOneWidget);
        expect(find.text('محفظتي'), findsOneWidget);
        expect(find.text('إدارة عروض الأسعار'), findsOneWidget);

        expect(find.text('الخصوصية والأمان'), findsOneWidget);
        expect(find.text('الدعم والمساعدة'), findsOneWidget);
        expect(find.text('تسجيل الخروج'), findsOneWidget);

        // Tap Wallet menu
        await tester.tap(find.text('محفظتي'));
        expect(walletTapped, isTrue);

        // Tap Support menu
        await tester.ensureVisible(find.text('خدمة العملاء'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('خدمة العملاء'));
        expect(supportTapped, isTrue);

        // Tap Logout
        await tester.ensureVisible(find.text('تسجيل الخروج'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('تسجيل الخروج'));
        expect(logoutTapped, isTrue);

        // Tap Back button
        await tester.tap(find.byTooltip(AppStrings.back));
        expect(backTapped, isTrue);
      },
    );
  });

  group('MerchantWalletScreen Tests', () {
    testWidgets(
      'shows an empty transaction history until financial data exists',
      (tester) async {
        await tester.pumpWidget(wrapWidget(const MerchantWalletScreen()));
        await tester.pumpAndSettle();

        expect(find.text(AppStrings.merchantWalletTitle), findsOneWidget);
        expect(
          find.text(
            'الإيداع والسحب غير متاحين حالياً؛ لا توجد أرصدة مؤكدة لعرضها.',
          ),
          findsOneWidget,
        );
        expect(find.text('سجل العمليات'), findsOneWidget);
        expect(find.text('لا توجد عمليات لعرضها'), findsOneWidget);
        expect(find.text('2000'), findsNothing);
        expect(find.text('شحن رصيد — محفظة جيب'), findsNothing);
      },
    );
  });

  group('MerchantAddBalanceScreen Tests', () {
    testWidgets('shows unavailable state without transfer fields or success', (
      tester,
    ) async {
      var closeTapped = false;
      var submitted = false;

      await tester.pumpWidget(
        wrapWidget(
          MerchantAddBalanceScreen(
            onClose: () => closeTapped = true,
            onSubmitDeposit: (_) => submitted = true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('إضافة رصيد'), findsOneWidget);
      expect(
        find.text('شحن الرصيد غير متاح حالياً. لا تحوّل أي مبلغ عبر التطبيق.'),
        findsOneWidget,
      );
      expect(find.byType(TextFormField), findsNothing);
      expect(find.text('905027'), findsNothing);
      expect(submitted, isFalse);

      await tester.tap(find.byTooltip('رجوع'));
      expect(closeTapped, isTrue);
    });
  });
}
