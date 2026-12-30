import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/features/home/presentation/widgets/account_verification_banner.dart';
import 'package:shipper_app/features/home/presentation/widgets/unverified_shipment_dialog.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';
import 'package:shipper_app/shared/widgets/approval_toast_overlay.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

Widget _wrapWithApp(Widget child) {
  return MaterialApp(
    locale: const Locale('ar'),
    localizationsDelegates: const [
      AppLocalizations.delegate,
      ...GlobalMaterialLocalizations.delegates,
    ],
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(body: child),
  );
}

void main() {
  testWidgets('Rule 17 Offline and DataFetchError dialogs show exact Arabic copy and retry button', (tester) async {
    await tester.pumpWidget(
      _wrapWithApp(
        Builder(
          builder: (context) => Column(
            children: [
              ElevatedButton(
                onPressed: () => showShipperOfflineDialog(context),
                child: const Text('offline'),
              ),
              ElevatedButton(
                onPressed: () => showShipperDataFetchErrorDialog(context),
                child: const Text('fetch'),
              ),
            ],
          ),
        ),
      ),
    );

    await tester.tap(find.text('offline'));
    await tester.pumpAndSettle();
    expect(find.text('انت غير متصل بالانترنت'), findsOneWidget);
    expect(find.text('حاول مرة أخرى'), findsOneWidget);
    await tester.tap(find.text('حاول مرة أخرى'));
    await tester.pumpAndSettle();
    expect(find.text('انت غير متصل بالانترنت'), findsNothing);

    await tester.tap(find.text('fetch'));
    await tester.pumpAndSettle();
    expect(find.text('تعذر جلب البيانات'), findsOneWidget);
    expect(find.text('حاول مرة أخرى'), findsOneWidget);
    await tester.tap(find.text('حاول مرة أخرى'));
    await tester.pumpAndSettle();
    expect(find.text('تعذر جلب البيانات'), findsNothing);
  });

  testWidgets('AccountVerificationBanner hides on rejected and post-approval underReview', (tester) async {
    await tester.pumpWidget(
      _wrapWithApp(
        Column(
          children: [
            AccountVerificationBanner(
              status: ShipperAccountStatus.rejected,
              rejectionReason: 'البطاقة منتهية',
              onVerifyTap: () {},
            ),
            AccountVerificationBanner(
              status: ShipperAccountStatus.underReview,
              sections: const [
                VerificationSectionStatus(
                  sectionType: 'PERSONAL_ID',
                  status: 'APPROVED',
                ),
                VerificationSectionStatus(
                  sectionType: 'COMPANY_DOCS',
                  status: 'SUBMITTED',
                ),
              ],
              onVerifyTap: () {},
            ),
          ],
        ),
      ),
    );

    expect(find.text('تم رفض طلب توثيق الحساب'), findsNothing);
    expect(find.text('طلب التوثيق قيد المراجعة'), findsNothing);
  });

  testWidgets('ShipperApprovalToastTrigger shows general rejection toast once when rejected', (tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    await tester.pumpWidget(
      _wrapWithApp(
        const ShipperApprovalToastTrigger(
          isActive: false,
          accountStatus: ShipperAccountStatus.rejected,
          accountKey: '+967771234567',
          message: 'أهلاً، تم توثيق حسابك بنجاح',
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.text('تم رفض طلب التوثيق — راجع الإشعارات'), findsOneWidget);

    // Advance past 4s auto-hide timer so no pending timer remains.
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
  });

  testWidgets('Unverified shipment dialog uses acknowledge button without verify redirect', (tester) async {
    await tester.pumpWidget(
      _wrapWithApp(
        Builder(
          builder: (context) => ElevatedButton(
            onPressed: () => showUnverifiedShipmentGuardDialog(
              context: context,
              status: ShipperAccountStatus.unverified,
            ),
            child: const Text('open'),
          ),
        ),
      ),
    );

    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    expect(find.text('حسنا'), findsOneWidget);
    expect(find.text('لاحقاً'), findsNothing);
    await tester.tap(find.text('حسنا'));
    await tester.pumpAndSettle();
  });
}
