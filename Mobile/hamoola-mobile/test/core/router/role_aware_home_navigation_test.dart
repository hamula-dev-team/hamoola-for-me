import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:flutter_application/core/constants/app_strings.dart';
import 'package:flutter_application/core/router/app_router.dart';
import 'package:flutter_application/core/storage/app_preferences.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/auth/domain/models/auth_simulation_store.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/auth/data/repositories/profile_repository.dart';
import 'package:flutter_application/features/client/presentation/screens/client_account_screen.dart';
import 'package:flutter_application/features/client/presentation/screens/client_home_screen.dart';
import 'package:flutter_application/features/common/presentation/screens/customer_support_screen.dart';
import 'package:flutter_application/features/common/presentation/screens/notifications_screen.dart';
import 'package:flutter_application/features/common/presentation/screens/service_points_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_account_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_home_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_account_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_cargos_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_home_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_map_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_orders_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_wallet_screen.dart';
import 'package:flutter_application/features/merchant/presentation/widgets/merchant_bottom_nav_bar.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    SecureTokenStorage.instance.enableMemoryFallbackForTesting();
    await SecureTokenStorage.instance.clearAll();
    ProfileRepository.instance.clearCache();
    AuthSimulationStore.instance.resetToInitialState();
    await AppPreferences.instance.init();
    await AppPreferences.instance.resetForTesting();
    await AppPreferences.instance.setOnboardingCompleted(true);
  });

  Widget wrapRouter(GoRouter router) => MaterialApp.router(
        theme: AppTheme.lightTheme,
        locale: const Locale('ar'),
        routerConfig: router,
      );

  Future<void> seedRole(
    AuthUserRole role, {
    AccountVerificationStatus verificationStatus =
        AccountVerificationStatus.unverified,
  }) async {
    AppPreferences.instance.setAuthenticatedRole(role);
    AuthSimulationStore.instance.setCurrentUserForTesting(
      AuthUser(
        id: 'user-${role.name}',
        name: switch (role) {
          AuthUserRole.client => 'عميل الاختبار',
          AuthUserRole.merchant => 'تاجر الاختبار',
          AuthUserRole.driver => 'سائق الاختبار',
        },
        phone: '+967771234567',
        password: '',
        role: role,
        verificationStatus: verificationStatus,
        createdAt: DateTime(2026, 11, 29),
      ),
    );
  }

  void configurePhoneViewport(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });
  }

  group('Role-aware Home & Back Navigation from Shared Screens', () {
    testWidgets(
      'Customer (Submitted) navigating Orders -> Home and Map -> Home always returns to ClientHomeScreen without Merchant banner',
      (tester) async {
        configurePhoneViewport(tester);
        await seedRole(
          AuthUserRole.client,
          verificationStatus: AccountVerificationStatus.pendingReview,
        );

        final router = createAppRouter(initialLocation: AppRoutes.clientHome);
        await tester.pumpWidget(wrapRouter(router));
        await tester.pumpAndSettle();

        expect(find.byType(ClientHomeScreen), findsOneWidget);
        expect(find.text('طلب التوثيق قيد المراجعة'), findsOneWidget);
        expect(find.text(AppStrings.accountNotVerifiedBannerTitle), findsNothing);
        expect(
          find.text(AppStrings.accountNotVerifiedBannerSubtitle),
          findsNothing,
        );

        // 1. Open Orders from bottom nav -> tap Home ("الرئيسية")
        await tester.tap(find.text(AppStrings.navOrders));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantOrdersScreen), findsOneWidget);

        await tester.tap(find.text(AppStrings.navHome));
        await tester.pumpAndSettle();
        expect(find.byType(ClientHomeScreen), findsOneWidget);
        expect(find.byType(MerchantHomeScreen), findsNothing);
        expect(find.text('طلب التوثيق قيد المراجعة'), findsOneWidget);
        expect(find.text(AppStrings.accountNotVerifiedBannerTitle), findsNothing);

        // 2. Open Map from bottom nav -> tap Home ("الرئيسية")
        await tester.tap(find.text('الخريطة'));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantMapScreen), findsOneWidget);

        await tester.tap(find.text(AppStrings.navHome));
        await tester.pumpAndSettle();
        expect(find.byType(ClientHomeScreen), findsOneWidget);
        expect(find.byType(MerchantHomeScreen), findsNothing);
        expect(find.text('طلب التوثيق قيد المراجعة'), findsOneWidget);
        expect(
          find.text(AppStrings.accountNotVerifiedBannerSubtitle),
          findsNothing,
        );
      },
    );

    testWidgets(
      'Customer on Orders or Map without pop stack returns to ClientHomeScreen on Back and ClientAccountScreen on Account',
      (tester) async {
        configurePhoneViewport(tester);
        await seedRole(
          AuthUserRole.client,
          verificationStatus: AccountVerificationStatus.pendingReview,
        );

        // Direct entry to Orders (no back stack) -> Back goes to ClientHomeScreen
        final ordersRouter =
            createAppRouter(initialLocation: AppRoutes.merchantOrders);
        await tester.pumpWidget(wrapRouter(ordersRouter));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantOrdersScreen), findsOneWidget);

        await tester.tap(find.byTooltip(AppStrings.back));
        await tester.pumpAndSettle();
        expect(find.byType(ClientHomeScreen), findsOneWidget);
        expect(find.byType(MerchantHomeScreen), findsNothing);

        // Orders -> Account opens ClientAccountScreen (not MerchantAccountScreen)
        ordersRouter.go(AppRoutes.merchantOrders);
        await tester.pumpAndSettle();
        await tester.tap(find.text(AppStrings.navAccount));
        await tester.pumpAndSettle();
        expect(find.byType(ClientAccountScreen), findsOneWidget);
        expect(find.byType(MerchantAccountScreen), findsNothing);

        // Direct entry to Map (no back stack) -> Back goes to ClientHomeScreen
        final mapRouter =
            createAppRouter(initialLocation: AppRoutes.merchantMap);
        await tester.pumpWidget(wrapRouter(mapRouter));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantMapScreen), findsOneWidget);

        await tester.tap(find.byTooltip(AppStrings.back));
        await tester.pumpAndSettle();
        expect(find.byType(ClientHomeScreen), findsOneWidget);
        expect(find.byType(MerchantHomeScreen), findsNothing);
      },
    );

    testWidgets(
      'Customer on other shared routes (Cargos, Wallet, Notifications, Support, ServicePoints) returns to ClientHomeScreen',
      (tester) async {
        configurePhoneViewport(tester);
        await seedRole(
          AuthUserRole.client,
          verificationStatus: AccountVerificationStatus.pendingReview,
        );

        // Cargos -> Home
        final cargosRouter =
            createAppRouter(initialLocation: AppRoutes.merchantCargos);
        await tester.pumpWidget(wrapRouter(cargosRouter));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantCargosScreen), findsOneWidget);
        await tester.tap(find.text(AppStrings.navHome));
        await tester.pumpAndSettle();
        expect(find.byType(ClientHomeScreen), findsOneWidget);
        expect(find.byType(MerchantHomeScreen), findsNothing);

        // Wallet (?role=client) -> Home/Back
        final walletRouter = createAppRouter(
          initialLocation: '${AppRoutes.merchantWallet}?role=client',
        );
        await tester.pumpWidget(wrapRouter(walletRouter));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantWalletScreen), findsOneWidget);
        await tester.tap(find.text(AppStrings.navHome));
        await tester.pumpAndSettle();
        expect(find.byType(ClientHomeScreen), findsOneWidget);
        expect(find.byType(MerchantHomeScreen), findsNothing);

        // Notifications -> Back
        final notifRouter =
            createAppRouter(initialLocation: AppRoutes.notifications);
        await tester.pumpWidget(wrapRouter(notifRouter));
        await tester.pumpAndSettle();
        expect(find.byType(NotificationsScreen), findsOneWidget);
        await tester.tap(find.byIcon(Icons.arrow_forward_ios_rounded));
        await tester.pumpAndSettle();
        expect(find.byType(ClientHomeScreen), findsOneWidget);

        // CustomerSupport -> Back
        final supportRouter =
            createAppRouter(initialLocation: AppRoutes.customerSupport);
        await tester.pumpWidget(wrapRouter(supportRouter));
        await tester.pumpAndSettle();
        expect(find.byType(CustomerSupportScreen), findsOneWidget);
        await tester.tap(find.byTooltip(AppStrings.back));
        await tester.pumpAndSettle();
        expect(find.byType(ClientHomeScreen), findsOneWidget);

        // ServicePoints -> Back
        final pointsRouter =
            createAppRouter(initialLocation: AppRoutes.servicePoints);
        await tester.pumpWidget(wrapRouter(pointsRouter));
        await tester.pumpAndSettle();
        expect(find.byType(ServicePointsScreen), findsOneWidget);
        await tester.tap(find.byTooltip(AppStrings.back));
        await tester.pumpAndSettle();
        expect(find.byType(ClientHomeScreen), findsOneWidget);
      },
    );

    testWidgets(
      'IndividualMerchant (AuthUserRole.merchant) navigating Orders, Map, Cargos, Wallet returns to MerchantHomeScreen with Merchant banner',
      (tester) async {
        configurePhoneViewport(tester);
        await seedRole(
          AuthUserRole.merchant,
          verificationStatus: AccountVerificationStatus.unverified,
        );

        final router = createAppRouter(initialLocation: AppRoutes.merchantHome);
        await tester.pumpWidget(wrapRouter(router));
        await tester.pumpAndSettle();

        expect(find.byType(MerchantHomeScreen), findsOneWidget);
        expect(find.text(AppStrings.accountNotVerifiedBannerTitle), findsOneWidget);
        expect(
          find.text(AppStrings.accountNotVerifiedBannerSubtitle),
          findsOneWidget,
        );
        expect(find.text('استكمال التوثيق'), findsOneWidget);

        // Orders -> Home -> MerchantHomeScreen
        await tester.tap(
          find.descendant(
            of: find.byType(MerchantBottomNavBar),
            matching: find.text(AppStrings.navOrders),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.byType(MerchantOrdersScreen), findsOneWidget);

        await tester.tap(find.text(AppStrings.navHome));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantHomeScreen), findsOneWidget);
        expect(find.byType(ClientHomeScreen), findsNothing);
        expect(
          find.text(AppStrings.accountNotVerifiedBannerSubtitle),
          findsOneWidget,
        );

        // Map -> Home -> MerchantHomeScreen
        await tester.tap(
          find.descendant(
            of: find.byType(MerchantBottomNavBar),
            matching: find.text('الخريطة'),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.byType(MerchantMapScreen), findsOneWidget);

        await tester.tap(find.text(AppStrings.navHome));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantHomeScreen), findsOneWidget);
        expect(find.byType(ClientHomeScreen), findsNothing);

        // Wallet -> Back -> MerchantHomeScreen
        router.go('${AppRoutes.merchantWallet}?role=merchant');
        await tester.pumpAndSettle();
        expect(find.byType(MerchantWalletScreen), findsOneWidget);
        await tester.tap(find.text(AppStrings.navHome));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantHomeScreen), findsOneWidget);

        // Map -> Account -> MerchantAccountScreen
        router.go(AppRoutes.merchantMap);
        await tester.pumpAndSettle();
        await tester.tap(find.text(AppStrings.navAccount));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantAccountScreen), findsOneWidget);
        expect(find.byType(ClientAccountScreen), findsNothing);
      },
    );

    testWidgets(
      'Driver navigating shared routes (Orders, Map, Wallet, Support, Notifications) always returns to DriverHomeScreen and DriverAccountScreen',
      (tester) async {
        configurePhoneViewport(tester);
        await seedRole(
          AuthUserRole.driver,
          verificationStatus: AccountVerificationStatus.pendingReview,
        );

        // Orders (no stack) -> Home -> DriverHomeScreen
        final ordersRouter =
            createAppRouter(initialLocation: AppRoutes.merchantOrders);
        await tester.pumpWidget(wrapRouter(ordersRouter));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantOrdersScreen), findsOneWidget);

        await tester.tap(find.text(AppStrings.navHome));
        await tester.pumpAndSettle();
        expect(find.byType(DriverHomeScreen), findsOneWidget);
        expect(find.byType(MerchantHomeScreen), findsNothing);
        expect(find.byType(ClientHomeScreen), findsNothing);

        // Orders -> Account -> DriverAccountScreen
        ordersRouter.go(AppRoutes.merchantOrders);
        await tester.pumpAndSettle();
        await tester.tap(find.text(AppStrings.navAccount));
        await tester.pumpAndSettle();
        expect(find.byType(DriverAccountScreen), findsOneWidget);
        expect(find.byType(MerchantAccountScreen), findsNothing);

        // Map -> Home -> DriverHomeScreen
        final mapRouter =
            createAppRouter(initialLocation: AppRoutes.merchantMap);
        await tester.pumpWidget(wrapRouter(mapRouter));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantMapScreen), findsOneWidget);
        await tester.tap(find.text(AppStrings.navHome));
        await tester.pumpAndSettle();
        expect(find.byType(DriverHomeScreen), findsOneWidget);
        expect(find.byType(MerchantHomeScreen), findsNothing);

        // Wallet (?role=driver) -> Home -> DriverHomeScreen
        final walletRouter = createAppRouter(
          initialLocation: '${AppRoutes.merchantWallet}?role=driver',
        );
        await tester.pumpWidget(wrapRouter(walletRouter));
        await tester.pumpAndSettle();
        expect(find.byType(MerchantWalletScreen), findsOneWidget);
        await tester.tap(find.text(AppStrings.navHome));
        await tester.pumpAndSettle();
        expect(find.byType(DriverHomeScreen), findsOneWidget);

        // Support -> Back -> DriverHomeScreen
        final supportRouter =
            createAppRouter(initialLocation: AppRoutes.customerSupport);
        await tester.pumpWidget(wrapRouter(supportRouter));
        await tester.pumpAndSettle();
        expect(find.byType(CustomerSupportScreen), findsOneWidget);
        await tester.tap(find.byTooltip(AppStrings.back));
        await tester.pumpAndSettle();
        expect(find.byType(DriverHomeScreen), findsOneWidget);
      },
    );
  });
}

