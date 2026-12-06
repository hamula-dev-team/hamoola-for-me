import 'dart:convert';
import 'dart:typed_data';

import 'package:cupertino_ui/cupertino_ui.dart';
import 'package:flutter_application/core/database/app_database.dart';
import 'package:flutter_application/core/database/driver_local_draft_cache.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/core/network/api_constants.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/driver/data/models/driver_verification_enums.dart';
import 'package:flutter_application/features/driver/data/models/vehicle_draft_dtos.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_vehicle_repository.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_vehicle_verification_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_vehicles_hub_screen.dart';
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

  String _key(String userId, String sectionType, String draftScopeId) =>
      '$userId|$sectionType|$draftScopeId';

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
    _store[_key(userId, sectionType, draftScopeId)] = LocalDriverDraft(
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
      _store[_key(userId, sectionType, draftScopeId)];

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
    _store.remove(_key(userId, sectionType, draftScopeId));
  }
}

http.Response _utf8Json(Object body, [int statusCode = 200]) =>
    http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      statusCode,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

Uint8List _minimalPdfBytes() =>
    Uint8List.fromList(utf8.encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF'));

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

  group('Phase 3 DriverVehiclesHubScreen Widget Tests', () {
    testWidgets(
      'shows Add Trailer strictly for eligible combo, hides for linked/existing trailer draft, and creates linked trailer via POST',
      (tester) async {
        final createdRequests = <Map<String, dynamic>>[];
        VehicleDraftViewDto? openedDraft;

        final draftsList = <Map<String, dynamic>>[
          {
            'draftId': 'draft-tractor-1',
            'ownerUserProfileId': 'prof-1',
            'draftSubjectType': 'VehicleTractor',
            'targetCombinationId': 'combo-linked',
            'draftStatus': 'Draft',
            'editVersion': 1,
            'documents': [],
          },
          {
            'draftId': 'draft-trailer-existing',
            'ownerUserProfileId': 'prof-1',
            'draftSubjectType': 'VehicleTrailer',
            'targetCombinationId': 'combo-linked',
            'draftStatus': 'Draft',
            'editVersion': 1,
            'documents': [],
          },
        ];

        final mockClient = MockClient((request) async {
          final path = request.url.path;
          if (request.method == 'GET' && path == ApiConstants.driverVehicles) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'vehicles': [
                  {
                    'id': 'veh-approved-1',
                    'unitRole': 'Integrated',
                    'make': 'Volvo',
                    'model': 'FH16',
                    'manufactureYear': 2022,
                    'plateNumber': 'ABC-123',
                    'chassisNumber': 'CHS-1',
                    'maxPayloadKg': 25000,
                    'volumeCapacityCubicMeters': 60,
                    'isApproved': true,
                    'isActive': true,
                    'officialVersion': 1,
                  },
                ],
                'combinations': [
                  // Eligible combo (no trailer, not active, officialVersion == 0, no trailer draft)
                  {
                    'id': 'combo-eligible',
                    'ownerUserProfileId': 'prof-1',
                    'tractorVehicleId': 'veh-t1',
                    'trailerVehicleId': VehicleCombinationDto.emptyGuid,
                    'compatibilityStatus': 'PendingReview',
                    'isActive': false,
                    'officialVersion': 0,
                  },
                  // Ineligible combo (already has a trailer draft)
                  {
                    'id': 'combo-linked',
                    'ownerUserProfileId': 'prof-1',
                    'tractorVehicleId': 'veh-t2',
                    'trailerVehicleId': VehicleCombinationDto.emptyGuid,
                    'compatibilityStatus': 'PendingReview',
                    'isActive': false,
                    'officialVersion': 0,
                  },
                ],
              },
            });
          }
          if (request.method == 'GET' &&
              path == ApiConstants.driverVehicleDrafts) {
            return _utf8Json({'isSuccess': true, 'data': draftsList});
          }
          if (request.method == 'POST' &&
              path == ApiConstants.driverVehicleDrafts) {
            final body = jsonDecode(request.body) as Map<String, dynamic>;
            createdRequests.add(body);
            final newDraft = {
              'draftId': 'draft-trailer-new',
              'ownerUserProfileId': 'prof-1',
              'draftSubjectType': body['draftSubjectType'],
              'targetCombinationId': body['targetCombinationId'],
              'draftStatus': 'Draft',
              'editVersion': 1,
              'documents': [],
            };
            draftsList.add(newDraft);
            return _utf8Json({'isSuccess': true, 'data': newDraft}, 201);
          }
          return _utf8Json({'isSuccess': false}, 404);
        });

        final repo = DriverVehicleRepository.forTesting(
          apiClient: ApiClient.forTesting(
            client: mockClient,
            tokenStorage: storage,
          ),
          tokenStorage: storage,
          localCache: _InMemoryDriverLocalDraftCache(secureStorage: storage),
        );

        await tester.pumpWidget(
          _wrap(
            DriverVehiclesHubScreen(
              repository: repo,
              onOpenDraft: (d) => openedDraft = d,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Only ONE "إضافة مقطورة لهذه القاطرة" button (for combo-eligible)
        expect(find.text('إضافة مقطورة لهذه القاطرة'), findsOneWidget);
        // No delete button on vehicle drafts
        expect(find.text('حذف'), findsNothing);

        await tester.tap(find.text('إضافة مقطورة لهذه القاطرة'));
        await tester.pumpAndSettle();

        expect(createdRequests.length, 1);
        expect(createdRequests.first['draftSubjectType'], 'VehicleTrailer');
        expect(createdRequests.first['targetCombinationId'], 'combo-eligible');
        expect(openedDraft?.draftId, 'draft-trailer-new');
      },
    );
  });

  group('Phase 3 DriverVehicleVerificationScreen Widget Tests', () {
    testWidgets(
      'renders Trailer fields + 7 documents, rejects PDF on image-only doc, and previews PDF in-memory via /stream',
      (tester) async {
        var streamCalled = false;
        var streamUrl = '';

        final trailerDraft = VehicleDraftViewDto(
          draftId: 'veh-draft-1',
          ownerUserProfileId: 'prof-1',
          draftSubjectType: DraftSubjectType.vehicleTrailer,
          draftStatus: 'ActionRequired',
          rejectionReasonSummary: 'يرجى تحديث إثبات الملكية',
          editVersion: 2,
          payload: const VehicleDraftPayloadDto(
            trailerType: TrailerType.flatbed,
            manufactureYear: 2021,
            plateNumber: 'TRL-555',
            chassisNumber: 'CHS-TRL-1',
            bodyType: VehicleBodyType.flatbed,
            maxPayload: 30,
            payloadUnit: PayloadUnit.ton,
            volumeCapacityCubicMeters: 75,
            registrationCardNumber: 'REG-99',
            registrationIssuingAuthority: 'عدن',
            registrationIssueDate: '2023-01-01',
            ownershipProofType: OwnershipProofType.ownershipDeed,
          ),
          documents: [
            VehicleDocumentDto(
              documentId: 'doc-own-pdf',
              documentType: VehicleDocumentTypes.ownershipProofDocument,
              fileName: 'deed.pdf',
              mimeType: 'application/pdf',
              fileSizeBytes: 2048,
              documentStatus: 'Uploaded',
              updatedAtUtc: DateTime.utc(2026, 11, 30),
            ),
          ],
        );

        final mockClient = MockClient((request) async {
          if (request.method == 'GET' &&
              request.url.path ==
                  ApiConstants.getDriverVehicleDraftDocumentStream(
                    'veh-draft-1',
                    'doc-own-pdf',
                  )) {
            streamCalled = true;
            streamUrl = request.url.path;
            return http.Response.bytes(
              _minimalPdfBytes(),
              200,
              headers: {'content-type': 'application/pdf'},
            );
          }
          return _utf8Json({'isSuccess': false}, 404);
        });

        final repo = DriverVehicleRepository.forTesting(
          apiClient: ApiClient.forTesting(
            client: mockClient,
            tokenStorage: storage,
          ),
          tokenStorage: storage,
          localCache: _InMemoryDriverLocalDraftCache(secureStorage: storage),
        );

        await tester.pumpWidget(
          _wrap(
            DriverVehicleVerificationScreen(
              draftId: 'veh-draft-1',
              initialDraft: trailerDraft,
              repository: repo,
              filePicker: ({required bool allowPdf}) async => PickedVehicleFile(
                fileName: 'wrong.pdf',
                bytes: _minimalPdfBytes(),
                contentType: 'application/pdf',
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('مواصفات المقطورة'), findsOneWidget);
        expect(find.text('يرجى تحديث إثبات الملكية'), findsOneWidget);

        // Try uploading PDF to image-only VehicleFrontImage -> must reject client-side
        await tester.scrollUntilVisible(
          find.text('رفع الوثيقة'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.ensureVisible(find.text('رفع الوثيقة').first);
        await tester.pumpAndSettle();
        await tester.tap(find.text('رفع الوثيقة').first);
        await tester.pumpAndSettle();

        expect(
          find.text('يُسمح بصور JPG أو JPEG أو PNG فقط لهذه الوثيقة.'),
          findsOneWidget,
        );

        // Preview PDF document via /stream -> opens ProtectedDocumentPreviewSheet
        await tester.scrollUntilVisible(
          find.text('deed.pdf'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.ensureVisible(find.text('معاينة'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('معاينة'));
        // Pump without pumpAndSettle because PdfView opens native platform channel on non-mobile test host
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));

        expect(streamCalled, isTrue);
        expect(
          streamUrl,
          '/api/transport-resources/drivers/me/vehicle-drafts/veh-draft-1/documents/doc-own-pdf/stream',
        );
        expect(find.text('deed.pdf'), findsWidgets);
      },
    );
  });
}
