import 'dart:convert';

import 'package:cupertino_ui/cupertino_ui.dart';
import 'package:flutter_application/core/database/app_database.dart';
import 'package:flutter_application/core/database/driver_draft_migrator.dart';
import 'package:flutter_application/core/database/driver_local_draft_cache.dart';
import 'package:flutter_application/core/database/profile_draft_store.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/core/network/api_constants.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/auth/data/repositories/profile_repository.dart';
import 'package:flutter_application/features/driver/data/models/driver_operational_eligibility_dto.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_license_repository.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_vehicle_repository.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_account_screen.dart';
import 'package:flutter_application/features/driver/presentation/widgets/driver_eligibility_panel.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

class _InMemoryDriverLocalDraftCache extends DriverLocalDraftCache {
  _InMemoryDriverLocalDraftCache({required super.secureStorage})
      : super(database: AppDatabase.instance);

  final Map<String, LocalDriverDraft> _store = {};

  @override
  Future<void> save({
    required String userId,
    required String sectionType,
    required String draftScopeId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    String syncState = 'synced',
    DateTime? updatedAtUtc,
  }) async {
    _store['$userId|$sectionType|$draftScopeId'] = LocalDriverDraft(
      userId: userId,
      sectionType: sectionType,
      draftScopeId: draftScopeId,
      payload: Map<String, dynamic>.from(payload),
      serverRevision: serverRevision,
      syncState: syncState,
      updatedAt: (updatedAtUtc ?? DateTime.now()).toUtc(),
    );
  }

  @override
  Future<LocalDriverDraft?> read({
    required String userId,
    required String sectionType,
    required String draftScopeId,
  }) async =>
      _store['$userId|$sectionType|$draftScopeId'];

  @override
  Future<List<LocalDriverDraft>> listSection({
    required String userId,
    required String sectionType,
  }) async =>
      _store.values
          .where((e) => e.userId == userId && e.sectionType == sectionType)
          .toList();

  @override
  Future<void> delete({
    required String userId,
    required String sectionType,
    required String draftScopeId,
  }) async {
    _store.remove('$userId|$sectionType|$draftScopeId');
  }
}

class _InMemoryProfileDraftStore extends ProfileDraftStore {
  _InMemoryProfileDraftStore({required super.secureStorage})
      : super(database: AppDatabase.instance);

  final Map<String, LocalProfileDraft> _store = {};

  @override
  Future<void> save({
    required String userId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    String syncState = 'pending',
  }) async {
    _store[userId] = LocalProfileDraft(
      userId: userId,
      payload: Map<String, dynamic>.from(payload),
      serverRevision: serverRevision,
      syncState: syncState,
      updatedAt: DateTime.now().toUtc(),
    );
  }

  @override
  Future<LocalProfileDraft?> read(String userId) async => _store[userId];

  @override
  Future<void> delete(String userId) async {
    _store.remove(userId);
  }
}

class _SpyMigrator extends DriverDraftMigrator {
  _SpyMigrator({
    required super.profileDraftStore,
    required super.driverLocalDraftCache,
  });

  bool called = false;
  String? lastUserId;

  @override
  Future<DriverDraftMigrationResult> migrateLegacySections(
    String userId,
  ) async {
    called = true;
    lastUserId = userId;
    return const DriverDraftMigrationResult(
      status: DriverMigrationStatus.nothingToMigrate,
      strippedSource: false,
      attempts: 1,
    );
  }
}

http.Response _utf8Json(Object body, [int statusCode = 200]) =>
    http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      statusCode,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

Widget _wrap(Widget child) => MaterialApp(
      theme: AppTheme.lightTheme,
      locale: const Locale('ar'),
      supportedLocales: const [Locale('ar'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: Directionality(textDirection: TextDirection.rtl, child: child),
    );

void main() {
  late SecureTokenStorage storage;

  setUp(() async {
    final mem = <String, String>{};
    storage = SecureTokenStorage.forTesting(
      read: (k) async => mem[k],
      write: (k, v) async => mem[k] = v,
    )..enableMemoryFallbackForTesting();
    await storage.saveAuthTokens(
      accessToken: 'test-jwt',
      refreshToken: 'test-refresh',
      userId: 'driver-user-1',
    );
  });

  group('Phase 4 DriverEligibilityPanel Widget Tests', () {
    testWidgets(
      'displays blockingReasons from Backend when ineligible and navigates to missing sections',
      (tester) async {
        var openedIdentity = false;
        var openedLicense = false;
        var openedVehicles = false;

        const eligibility = DriverOperationalEligibilityDto(
          isEligible: false,
          isDriverVerified: false,
          isIdentityApproved: false,
          isDriverLicenseValid: true,
          hasAtLeastOneValidVehicle: false,
          blockingReasons: [
            'IDENTITY_NOT_APPROVED',
            'NO_APPROVED_VALID_VEHICLE',
          ],
        );

        await tester.pumpWidget(
          _wrap(
            Scaffold(
              body: DriverEligibilityPanel(
                eligibility: eligibility,
                onOpenIdentity: () => openedIdentity = true,
                onOpenLicense: () => openedLicense = true,
                onOpenVehicles: () => openedVehicles = true,
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(
          find.text('التشغيل غير مفعل — استكمل المتطلبات التالية'),
          findsOneWidget,
        );
        expect(find.text('لم يتم اعتماد الهوية الشخصية بعد.'), findsOneWidget);
        expect(
          find.text(
            'لا توجد مركبة (أو توليفة قاطرة/مقطورة) معتمدة وفعالة للتشغيل.',
          ),
          findsOneWidget,
        );

        await tester.tap(find.text('لم يتم اعتماد الهوية الشخصية بعد.'));
        await tester.tap(
          find.text(
            'لا توجد مركبة (أو توليفة قاطرة/مقطورة) معتمدة وفعالة للتشغيل.',
          ),
        );
        await tester.tap(find.text('عرض'));
        await tester.pumpAndSettle();

        expect(openedIdentity, isTrue);
        expect(openedVehicles, isTrue);
        expect(openedLicense, isTrue);
      },
    );

    testWidgets('displays eligible status when Backend returns isEligible: true',
        (tester) async {
      const eligibility = DriverOperationalEligibilityDto(
        isEligible: true,
        isDriverVerified: true,
        isIdentityApproved: true,
        isDriverLicenseValid: true,
        hasAtLeastOneValidVehicle: true,
        blockingReasons: [],
      );

      await tester.pumpWidget(
        _wrap(
          const Scaffold(
            body: DriverEligibilityPanel(eligibility: eligibility),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(
        find.text('أهلية التشغيل مفعلة — يمكنك استقبال العروض'),
        findsOneWidget,
      );
    });
  });

  group('Phase 4 DriverAccountScreen Unified Dashboard & Migration', () {
    testWidgets(
      'runs DriverDraftMigrator and renders all 3 independent sections with Backend eligibility',
      (tester) async {
        final mockClient = MockClient((request) async {
          final path = request.url.path;
          if (request.method == 'GET' && path == ApiConstants.myProfile) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'profileId': 'prof-1',
                'userId': 'driver-user-1',
                'accountType': 'Driver',
                'profileType': 'Driver',
                'fullName': 'سعيد علي قحطان',
                'verificationStatus': 'Pending',
                'verification': {
                  'status': 'Submitted',
                  'isVerified': false,
                  'canEdit': false,
                },
              },
            });
          }
          if (request.method == 'GET' && path == ApiConstants.myProfileDraft) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'draftId': 'id-draft-1',
                'userProfileId': 'prof-1',
                'draftStatus': 'Submitted',
                'editVersion': 2,
                'lastActivityAtUtc': '2026-11-30T02:00:00Z',
                'fullName': 'سعيد علي قحطان',
                'documents': [],
                'pendingUploadOperations': [],
              },
            });
          }
          if (request.method == 'GET' &&
              path == '/api/user-management/verifications/me') {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'status': 'Submitted',
                'isVerified': false,
                'canEdit': false,
              },
            });
          }
          if (request.method == 'GET' &&
              path == ApiConstants.driverLicenseDraft) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'draftId': 'lic-draft-1',
                'userProfileId': 'prof-1',
                'draftStatus': 'Approved',
                'editVersion': 3,
                'lastActivityAtUtc': '2026-11-30T02:00:00Z',
                'officialLicense': {
                  'isDriverLicenseApproved': true,
                  'driverLicenseNumber': 'LIC-500',
                  'licenseType': 'HeavyTransport',
                  'issueDate': '2024-01-01',
                  'expiryDate': '2029-01-01',
                  'issuingAuthority': 'صنعاء',
                  'officialLicenseVersion': 1,
                },
                'documents': [],
                'pendingUploadOperations': [],
              },
            });
          }
          if (request.method == 'GET' &&
              path == ApiConstants.driverOperationalEligibility) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'isEligible': false,
                'isDriverVerified': false,
                'isIdentityApproved': false,
                'isDriverLicenseValid': true,
                'hasAtLeastOneValidVehicle': true,
                'blockingReasons': ['IDENTITY_NOT_APPROVED'],
              },
            });
          }
          if (request.method == 'GET' && path == ApiConstants.driverVehicles) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'vehicles': [
                  {
                    'id': 'veh-1',
                    'unitRole': 'Integrated',
                    'manufactureYear': 2023,
                    'plateNumber': 'DRV-111',
                    'chassisNumber': 'CHS-111',
                    'maxPayloadKg': 20000,
                    'volumeCapacityCubicMeters': 50,
                    'isApproved': true,
                    'isActive': true,
                    'officialVersion': 1,
                  },
                ],
                'combinations': [],
              },
            });
          }
          if (request.method == 'GET' &&
              path == ApiConstants.driverVehicleDrafts) {
            return _utf8Json({'isSuccess': true, 'data': []});
          }
          return _utf8Json({'isSuccess': false}, 404);
        });

        final apiClient = ApiClient.forTesting(
          client: mockClient,
          tokenStorage: storage,
        );
        final profileStore = _InMemoryProfileDraftStore(secureStorage: storage);
        final driverCache =
            _InMemoryDriverLocalDraftCache(secureStorage: storage);
        final spyMigrator = _SpyMigrator(
          profileDraftStore: profileStore,
          driverLocalDraftCache: driverCache,
        );

        await tester.pumpWidget(
          _wrap(
            DriverAccountScreen(
              profileRepository: ProfileRepository.forTesting(
                apiClient: apiClient,
                tokenStorage: storage,
                draftStore: profileStore,
              ),
              licenseRepository: DriverLicenseRepository.forTesting(
                apiClient: apiClient,
                tokenStorage: storage,
                localCache: driverCache,
              ),
              vehicleRepository: DriverVehicleRepository.forTesting(
                apiClient: apiClient,
                tokenStorage: storage,
                localCache: driverCache,
              ),
              draftMigrator: spyMigrator,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(spyMigrator.called, isTrue);

        await tester.scrollUntilVisible(
          find.text('1. الهوية الشخصية'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        expect(find.text('1. الهوية الشخصية'), findsOneWidget);
        expect(find.text('عرض البيانات'), findsWidgets);

        await tester.scrollUntilVisible(
          find.text('2. رخصة القيادة'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        expect(find.text('2. رخصة القيادة'), findsOneWidget);
        expect(find.text('عرض البيانات'), findsWidgets);

        await tester.scrollUntilVisible(
          find.text('عرض المركبات'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        expect(find.text('3. المركبات'), findsOneWidget);
        expect(find.text('عرض المركبات'), findsOneWidget);
      },
    );
  });
}
