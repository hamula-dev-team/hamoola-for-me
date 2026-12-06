import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flutter_application/core/database/profile_draft_store.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/core/network/api_constants.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/auth/data/repositories/profile_repository.dart';
import 'package:flutter_application/features/client/presentation/screens/client_account_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_account_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_account_screen.dart';

class _InMemoryProfileDraftStore extends ProfileDraftStore {
  _InMemoryProfileDraftStore();

  final Map<String, LocalProfileDraft> _items = {};

  @override
  Future<void> save({
    required String userId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    String syncState = 'pending',
  }) async {
    _items[userId] = LocalProfileDraft(
      userId: userId,
      payload: Map<String, dynamic>.from(payload),
      serverRevision: serverRevision,
      syncState: syncState,
      updatedAt: DateTime.now().toUtc(),
    );
  }

  @override
  Future<LocalProfileDraft?> read(String userId) async => _items[userId];

  @override
  Future<void> updateSyncState(String userId, String syncState) async {
    final existing = _items[userId];
    if (existing != null) {
      _items[userId] = LocalProfileDraft(
        userId: existing.userId,
        payload: existing.payload,
        serverRevision: existing.serverRevision,
        syncState: syncState,
        updatedAt: DateTime.now().toUtc(),
      );
    }
  }

  @override
  Future<void> delete(String userId) async {
    _items.remove(userId);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late SecureTokenStorage tokenStorage;
  late List<String> mutatingCalls;

  setUp(() async {
    mutatingCalls = [];
    tokenStorage = SecureTokenStorage.forTesting(
      read: (key) async => null,
      write: (key, value) async {},
    )..enableMemoryFallbackForTesting();
    await tokenStorage.saveAuthTokens(
      accessToken: 'jwt-test-token',
      refreshToken: 'jwt-refresh-token',
      userId: 'user-test-1',
    );
  });

  Widget wrapScreen(Widget child) => MaterialApp(
        theme: AppTheme.lightTheme,
        locale: const Locale('ar'),
        home: child,
      );

  void configureViewport(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });
  }

  ProfileRepository createStubbedRepo({
    required String accountType,
    required String fullName,
    String? businessName,
  }) {
    final mockClient = MockClient((request) async {
      if (request.method != 'GET') {
        mutatingCalls.add('${request.method} ${request.url.path}');
      }
      if (request.url.path == ApiConstants.myProfile) {
        return http.Response(
          jsonEncode({
            'succeeded': true,
            'data': {
              'profileId': 'prof-$accountType-1',
              'userId': 'user-test-1',
              'fullName': fullName,
              'accountType': accountType,
              'profileType': accountType,
              'documents': <dynamic>[],
              'verification': {
                'status': 'Submitted',
                'submissionNumber': 1,
                'canEdit': false,
              },
              'createdAtUtc': '2026-11-29T00:00:00Z',
              'updatedAtUtc': '2026-11-29T00:00:00Z',
            },
          }),
          200,
          headers: {'content-type': 'application/json; charset=utf-8'},
        );
      }
      if (request.url.path == ApiConstants.myProfileDraft) {
        return http.Response(
          jsonEncode({
            'succeeded': true,
            'data': {
              'draftId': 'draft-$accountType-1',
              'draftStatus': 'Submitted',
              'accountType': accountType,
              'fullName': fullName,
              'editVersion': 2,
              'lastActivityAtUtc': '2026-11-29T00:00:00Z',
              'commonIdentity': {
                'documentType': 'NationalIdCard',
                'documentNumber': '01010202030',
                'issuingAuthority': 'صنعاء',
                'issueDate': '2022-01-01',
                'expiryDate': '2032-01-01',
              },
              if (businessName != null)
                'commercialRegistryData': {
                  'businessName': businessName,
                  'registrationNumber': 'CR-5511',
                  'legalForm': 'مؤسسة فردية',
                  'businessActivity': 'تجارة عامة',
                  'issuingOffice': 'صنعاء',
                  'registrationDate': '2021-01-01',
                  'renewalOrExpiryDate': '2027-01-01',
                  'registeredAddress': 'شارع الزبيري',
                },
              'documents': <dynamic>[],
            },
          }),
          200,
          headers: {'content-type': 'application/json; charset=utf-8'},
        );
      }
      if (request.url.path == ApiConstants.myVerificationStatus) {
        return http.Response(
          jsonEncode({
            'succeeded': true,
            'data': {
              'verificationId': 'ver-1',
              'status': 'Submitted',
              'submissionNumber': 1,
              'canEdit': false,
            },
          }),
          200,
          headers: {'content-type': 'application/json; charset=utf-8'},
        );
      }
      return http.Response('{}', 404);
    });
    addTearDown(mockClient.close);

    return ProfileRepository.forTesting(
      apiClient: ApiClient.forTesting(
        client: mockClient,
        tokenStorage: tokenStorage,
      ),
      tokenStorage: tokenStorage,
      draftStore: _InMemoryProfileDraftStore(),
    );
  }

  group('Edit Name Feature Removed for Customer, IndividualMerchant, and Driver', () {
    testWidgets(
      'Customer (ClientAccountScreen): displays current fullName read-only, removes edit-name UI, keeps all account actions',
      (tester) async {
        configureViewport(tester);
        final repo = createStubbedRepo(
          accountType: 'Customer',
          fullName: 'شهاب معاذ حسين صلاح',
        );

        var identityTapped = false;
        var ordersTapped = false;
        var mapTapped = false;
        var walletTapped = false;
        var settingsTapped = false;
        var supportTapped = false;
        var termsTapped = false;
        var logoutTapped = false;
        var homeTapped = false;
        var backTapped = false;

        await tester.pumpWidget(
          wrapScreen(
            ClientAccountScreen(
              profileRepository: repo,
              onBack: () => backTapped = true,
              onHome: () => homeTapped = true,
              onIdentityUpdate: () => identityTapped = true,
              onOrders: () => ordersTapped = true,
              onMap: () => mapTapped = true,
              onWallet: () => walletTapped = true,
              onSettings: () => settingsTapped = true,
              onSupport: () => supportTapped = true,
              onTerms: () => termsTapped = true,
              onLogout: () => logoutTapped = true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Name displayed read-only; edit-name entry completely removed
        expect(find.text('شهاب معاذ حسين صلاح'), findsOneWidget);
        expect(find.text('تعديل الاسم'), findsNothing);
        expect(find.byIcon(Icons.edit_outlined), findsNothing);
        expect(find.text('قيد المراجعة'), findsOneWidget);
        expect(find.text('01010202030'), findsOneWidget);

        // Remaining functions remain operational
        await tester.tap(find.text('إدارة بيانات الهوية'));
        expect(identityTapped, isTrue);

        await tester.tap(find.widgetWithText(ListTile, 'طلباتي'));
        expect(ordersTapped, isTrue);

        await tester.tap(find.widgetWithText(ListTile, 'الخريطة'));
        expect(mapTapped, isTrue);

        await tester.tap(find.widgetWithText(ListTile, 'المحفظة'));
        expect(walletTapped, isTrue);

        await tester.tap(find.text('الإعدادات'));
        expect(settingsTapped, isTrue);

        await tester.tap(find.text('الدعم والمساعدة'));
        expect(supportTapped, isTrue);

        await tester.tap(find.text('الشروط والأحكام'));
        expect(termsTapped, isTrue);

        await tester.ensureVisible(find.text('تسجيل الخروج'));
        await tester.tap(find.text('تسجيل الخروج'));
        expect(logoutTapped, isTrue);

        await tester.tap(find.byIcon(Icons.arrow_forward_rounded));
        expect(backTapped, isTrue);

        await tester.tap(find.text('الرئيسية'));
        expect(homeTapped, isTrue);

        expect(mutatingCalls, isEmpty);
      },
    );

    testWidgets(
      'IndividualMerchant (MerchantAccountScreen): displays enterprise & owner fullName read-only, removes edit modal/button, keeps all actions',
      (tester) async {
        configureViewport(tester);
        final repo = createStubbedRepo(
          accountType: 'IndividualMerchant',
          fullName: 'عبدالله صالح التاجر',
          businessName: 'مؤسسة اليمن للتجارة',
        );

        var verificationTapped = false;
        var ordersTapped = false;
        var cargosTapped = false;
        var mapTapped = false;
        var walletTapped = false;
        var settingsTapped = false;
        var supportTapped = false;
        var termsTapped = false;
        var logoutTapped = false;
        var homeTapped = false;
        var backTapped = false;

        await tester.pumpWidget(
          wrapScreen(
            MerchantAccountScreen(
              profileRepository: repo,
              onBack: () => backTapped = true,
              onHome: () => homeTapped = true,
              onVerification: () => verificationTapped = true,
              onOrders: () => ordersTapped = true,
              onCargos: () => cargosTapped = true,
              onMap: () => mapTapped = true,
              onWallet: () => walletTapped = true,
              onSettings: () => settingsTapped = true,
              onSupport: () => supportTapped = true,
              onTerms: () => termsTapped = true,
              onLogout: () => logoutTapped = true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Names displayed read-only; edit-name / edit-profile modal & button removed
        expect(find.text('مؤسسة اليمن للتجارة'), findsOneWidget);
        expect(find.text('صاحب الحساب: عبدالله صالح التاجر'), findsOneWidget);
        expect(find.text('تعديل الاسم'), findsNothing);
        expect(find.text('تعديل بيانات المنشأة'), findsNothing);
        expect(find.text('اسم صاحب الحساب أو المفوض'), findsNothing);
        expect(find.byIcon(Icons.edit_outlined), findsNothing);
        expect(find.text('CR-5511'), findsOneWidget);

        // Remaining functions remain operational
        await tester.tap(find.text('إدارة التوثيق التجاري'));
        expect(verificationTapped, isTrue);

        await tester.tap(find.widgetWithText(ListTile, 'طلباتي'));
        expect(ordersTapped, isTrue);

        await tester.tap(find.widgetWithText(ListTile, 'حمولاتي'));
        expect(cargosTapped, isTrue);

        await tester.tap(find.widgetWithText(ListTile, 'الخريطة'));
        expect(mapTapped, isTrue);

        await tester.tap(find.widgetWithText(ListTile, 'المحفظة'));
        expect(walletTapped, isTrue);

        await tester.tap(find.text('الإعدادات'));
        expect(settingsTapped, isTrue);

        await tester.tap(find.text('الدعم والمساعدة'));
        expect(supportTapped, isTrue);

        await tester.tap(find.text('الشروط والأحكام'));
        expect(termsTapped, isTrue);

        await tester.ensureVisible(find.text('تسجيل الخروج'));
        await tester.tap(find.text('تسجيل الخروج'));
        expect(logoutTapped, isTrue);

        await tester.tap(find.byIcon(Icons.arrow_forward_rounded));
        expect(backTapped, isTrue);

        await tester.tap(find.text('الرئيسية'));
        expect(homeTapped, isTrue);

        expect(mutatingCalls, isEmpty);
      },
    );

    testWidgets(
      'Driver (DriverAccountScreen): displays current fullName read-only, removes edit-name UI, keeps all driver actions',
      (tester) async {
        configureViewport(tester);
        final repo = createStubbedRepo(
          accountType: 'Driver',
          fullName: 'محمد قائد السائق',
        );

        var licenseTapped = false;
        var vehicleTapped = false;
        var supportTapped = false;
        var notificationsTapped = false;
        var logoutTapped = false;
        var homeTapped = false;
        var ordersTapped = false;
        var mapTapped = false;
        var walletTapped = false;
        var backTapped = false;

        await tester.pumpWidget(
          wrapScreen(
            DriverAccountScreen(
              profileRepository: repo,
              onBack: () => backTapped = true,
              onHome: () => homeTapped = true,
              onOrders: () => ordersTapped = true,
              onMap: () => mapTapped = true,
              onWallet: () => walletTapped = true,
              onVerifyLicense: () => licenseTapped = true,
              onVerifyVehicle: () => vehicleTapped = true,
              onSupport: () => supportTapped = true,
              onNotifications: () => notificationsTapped = true,
              onLogout: () => logoutTapped = true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Name displayed read-only; edit-name entry completely removed
        expect(find.text('محمد قائد السائق'), findsOneWidget);
        expect(find.text('تعديل الاسم'), findsNothing);
        expect(find.byIcon(Icons.edit_outlined), findsNothing);
        expect(find.text('قيد المراجعة'), findsOneWidget);

        // Remaining functions remain operational
        await tester.tap(find.text('إدارة رخصة القيادة'));
        expect(licenseTapped, isTrue);

        await tester.tap(find.text('إدارة بيانات المركبة'));
        expect(vehicleTapped, isTrue);

        await tester.tap(find.text('الدعم والمساعدة'));
        expect(supportTapped, isTrue);

        await tester.ensureVisible(find.text('تسجيل الخروج'));
        await tester.tap(find.text('تسجيل الخروج'));
        expect(logoutTapped, isTrue);

        await tester.tap(find.byIcon(Icons.notifications_none_rounded));
        expect(notificationsTapped, isTrue);

        await tester.tap(find.byIcon(Icons.arrow_forward_rounded));
        expect(backTapped, isTrue);

        await tester.tap(find.text('الرئيسية'));
        expect(homeTapped, isTrue);

        await tester.tap(find.text('الطلبات'));
        expect(ordersTapped, isTrue);

        await tester.tap(find.text('الخريطة'));
        expect(mapTapped, isTrue);

        await tester.tap(find.text('المحفظة'));
        expect(walletTapped, isTrue);

        expect(mutatingCalls, isEmpty);
      },
    );
  });
}
