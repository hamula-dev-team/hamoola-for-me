import 'dart:async';
import 'dart:convert';

import 'package:go_router/go_router.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/config/app_api_config.dart';
import 'package:shipper_app/core/database/app_database.dart';
import 'package:shipper_app/core/device/device_info_service.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/network/connectivity_service.dart';
import 'package:shipper_app/core/realtime/portal_realtime_service.dart';
import 'package:shipper_app/core/router/app_router.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/domain/country_code_option.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/features/verification/data/identity_photo_capture_service.dart';
import 'package:shipper_app/features/verification/data/verification_repository.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';
import 'package:shipper_app/shared/widgets/session_expired_reauth_sheet.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  PaintingBinding.instance.imageCache.maximumSizeBytes = 40 << 20;
  final appDatabase = AppDatabase();
  final localeController = LocaleController();
  final deviceInfoService = DeviceInfoService();
  final authRepository = HttpAuthRepository(
    deviceInfoService: deviceInfoService,
  );
  final sessionController = ShipperSessionController(
    database: appDatabase,
    deviceInfoService: deviceInfoService,
    languageCodeProvider: () => localeController.locale.languageCode,
    enforceAuthRedirect: true,
  );
  final connectivityService = ConnectivityService();

  await Future.wait<void>([
    deviceInfoService.resolve(),
    CountryCodeOption.loadCachedOrDefault(),
    sessionController.restoreSession(awaitRemoteSync: false),
  ]);
  unawaited(connectivityService.start());

  runApp(
    ShipperApp(
      localeController: localeController,
      sessionController: sessionController,
      authRepository: authRepository,
      database: appDatabase,
      deviceInfoService: deviceInfoService,
      connectivityService: connectivityService,
      ownsControllers: true,
    ),
  );
}

/// Root widget for Hamoula ShipperApp.
class ShipperApp extends StatefulWidget {
  const ShipperApp({
    super.key,
    this.initialLocale = const Locale('ar'),
    this.initialLocation = '/login',
    this.localeController,
    this.sessionController,
    this.authRepository,
    this.database,
    this.deviceInfoService,
    this.connectivityService,
    this.verificationRepository,
    this.photoCaptureService,
    this.realtimeService,
    this.ownsControllers = false,
  });

  final Locale initialLocale;
  final String initialLocation;
  final LocaleController? localeController;
  final ShipperSessionController? sessionController;
  final AuthRepository? authRepository;
  final AppDatabase? database;
  final DeviceInfoService? deviceInfoService;
  final ConnectivityService? connectivityService;
  final VerificationRepository? verificationRepository;
  final IdentityPhotoCaptureService? photoCaptureService;
  final PortalRealtimeService? realtimeService;
  final bool ownsControllers;

  @override
  State<ShipperApp> createState() => _ShipperAppState();
}

class _ShipperAppState extends State<ShipperApp> with WidgetsBindingObserver {
  final GlobalKey<NavigatorState> _rootNavigatorKey =
      GlobalKey<NavigatorState>();

  late final LocaleController _localeController;
  late final ShipperSessionController _sessionController;
  late final AuthRepository _authRepository;
  late final DeviceInfoService _deviceInfoService;
  late final ConnectivityService _connectivityService;
  late final AuthHttpClient _authHttpClient;
  late final PortalRealtimeService _realtimeService;
  late final GoRouter _router;

  late final bool _ownsLocale;
  late final bool _ownsSession;
  late final bool _ownsConnectivity;
  late final bool _ownsAuthRepository;
  late final bool _ownsRealtimeService;
  bool _wasOffline = false;
  bool _isReauthSheetOpen = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    _ownsLocale = widget.localeController == null;
    _ownsSession = widget.sessionController == null;
    _ownsConnectivity = widget.connectivityService == null;

    _deviceInfoService = widget.deviceInfoService ?? DeviceInfoService();
    _localeController = widget.localeController ??
        LocaleController(initialLocale: widget.initialLocale);
    _ownsAuthRepository = widget.authRepository == null;
    _authRepository = widget.authRepository ??
        HttpAuthRepository(deviceInfoService: _deviceInfoService);
    _sessionController = widget.sessionController ??
        ShipperSessionController(
          database: widget.database,
          deviceInfoService: _deviceInfoService,
          languageCodeProvider: () => _localeController.locale.languageCode,
        );
    _connectivityService =
        widget.connectivityService ?? ConnectivityService();

    _authHttpClient = AuthHttpClient(
      tokenDelegate: _sessionController,
      languageCodeProvider: () => _localeController.locale.languageCode,
      deviceInfoService: _deviceInfoService,
    );
    final authRepo = _authRepository;
    if (authRepo is HttpAuthRepository) {
      authRepo.bindAuthenticatedClient(
        _authHttpClient,
        tokenProvider: () => _sessionController.currentTokens,
        deviceIdProvider: () => _sessionController.deviceId,
      );
    }

    if (widget.sessionController == null || widget.ownsControllers) {
      _sessionController.setProfileSynchronizer(_fetchCurrentUserProfile);
    }
    _ownsRealtimeService = widget.realtimeService == null;
    _realtimeService = widget.realtimeService ??
        PortalRealtimeService(sessionController: _sessionController);

    _wasOffline = _connectivityService.isOffline;
    _connectivityService.addListener(_onConnectivityChanged);
    if (_sessionController.authStatus == SessionAuthStatus.authenticated &&
        _sessionController.currentTokens != null &&
        !_connectivityService.isOffline) {
      unawaited(_sessionController.syncCurrentUserProfile());
      unawaited(_realtimeService.start());
    }

    final verificationRepository =
        widget.verificationRepository ??
        HttpVerificationRepository(httpClient: _authHttpClient);
    final photoCaptureService =
        widget.photoCaptureService ?? DeviceIdentityPhotoCaptureService();

    _router = createAppRouter(
      _localeController,
      _sessionController,
      _authRepository,
      verificationRepository: verificationRepository,
      photoCaptureService: photoCaptureService,
      realtimeService: _realtimeService,
      loadRemoteVerificationOnInit: widget.verificationRepository != null,
      initialLocation: widget.initialLocation,
      navigatorKey: _rootNavigatorKey,
    );

    _sessionController.addListener(_onSessionStateChanged);
  }

  Future<IdentityUserSnapshot?> _fetchCurrentUserProfile() async {
    final response = await _authHttpClient.get(AppApiConfig.meUri());
    if (response.statusCode == 403) {
      final code = extractApiErrorCode(response.body);
      await _sessionController.handleSecurityBlock(
        mapSecurityBlockReasonFromCode(code),
      );
      return null;
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      return null;
    }
    final syncGen = _sessionController.tokenSessionGeneration;
    final snapshot = IdentityUserSnapshot.tryParseResponseBody(response.body);
    final normVerif = snapshot?.verificationStatus?.trim().toUpperCase();
    if (snapshot != null &&
        (normVerif == 'REJECTED' ||
            normVerif == 'UNDER_REVIEW' ||
            normVerif == 'VERIFIED' ||
            normVerif == 'APPROVED')) {
      try {
        final responses = await Future.wait([
          _authHttpClient.get(AppApiConfig.verificationPersonalIdMeUri()),
          _authHttpClient
              .get(AppApiConfig.verificationCompanyMeUri())
              .catchError((_) => http.Response('', 404)),
        ]);
        if (syncGen != _sessionController.tokenSessionGeneration) {
          return snapshot;
        }
        final pidRes = responses[0];
        final cmpRes = responses[1];

        final mergedByType = <String, VerificationSectionStatus>{};

        if (pidRes.statusCode >= 200 && pidRes.statusCode < 300) {
          final decoded = jsonDecode(pidRes.body);
          final data = decoded is Map<String, dynamic> ? decoded['data'] : null;
          if (data is Map<String, dynamic>) {
            final pidState = PersonalIdVerificationState.fromJson(data);
            for (final sec in pidState.sections) {
              mergedByType[sec.sectionType] = sec;
            }
            final existingPid = mergedByType['PERSONAL_ID'];
            if (existingPid != null) {
              mergedByType['PERSONAL_ID'] = existingPid.copyWith(
                expiryStatus: pidState.expiryStatus,
                expiryDate: pidState.nextDocumentExpiry,
                canUpdate: pidState.canUpdate,
              );
            } else if (pidState.status.toUpperCase() != 'NOT_SUBMITTED') {
              mergedByType['PERSONAL_ID'] = VerificationSectionStatus(
                sectionType: 'PERSONAL_ID',
                status: pidState.status.toUpperCase(),
                submittedAt: pidState.submittedAt,
                reviewedAt: pidState.reviewedAt,
                canEdit: pidState.canEdit,
                expiryStatus: pidState.expiryStatus,
                expiryDate: pidState.nextDocumentExpiry,
                canUpdate: pidState.canUpdate,
              );
            }
          }
        }

        if (cmpRes.statusCode >= 200 && cmpRes.statusCode < 300) {
          final decoded = jsonDecode(cmpRes.body);
          final data = decoded is Map<String, dynamic> ? decoded['data'] : null;
          if (data is Map<String, dynamic>) {
            final cmpState = CompanyVerificationState.fromJson(data);
            for (final sec in cmpState.sections) {
              mergedByType.putIfAbsent(sec.sectionType, () => sec);
            }
            final existingCmp = mergedByType['COMPANY_DOCS'];
            if (existingCmp != null) {
              mergedByType['COMPANY_DOCS'] = existingCmp.copyWith(
                expiryStatus: cmpState.expiryStatus,
                expiryDate: cmpState.nextDocumentExpiry,
                canUpdate: cmpState.canUpdate,
              );
            } else if (cmpState.status.toUpperCase() != 'NOT_SUBMITTED') {
              mergedByType['COMPANY_DOCS'] = VerificationSectionStatus(
                sectionType: 'COMPANY_DOCS',
                status: cmpState.status.toUpperCase(),
                submittedAt: cmpState.submittedAt,
                reviewedAt: cmpState.reviewedAt,
                canEdit: cmpState.canEdit,
                expiryStatus: cmpState.expiryStatus,
                expiryDate: cmpState.nextDocumentExpiry,
                canUpdate: cmpState.canUpdate,
              );
            }
          }
        }

        _sessionController.setVerificationSections(
          mergedByType.values.toList(growable: false),
        );
        _sessionController.setRejectionReason(null);
      } catch (_) {}
    } else if (snapshot != null &&
        syncGen == _sessionController.tokenSessionGeneration) {
      _sessionController.setVerificationSections(const []);
      _sessionController.setRejectionReason(null);
    }
    return snapshot;
  }

  void _onConnectivityChanged() {
    final isOffline = _connectivityService.isOffline;
    final recoveredOnline = _wasOffline && !isOffline;
    _wasOffline = isOffline;
    if (recoveredOnline &&
        _sessionController.authStatus == SessionAuthStatus.authenticated &&
        _sessionController.currentTokens != null) {
      unawaited(_sessionController.syncCurrentUserProfile());
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_connectivityService.refreshNow());
      if (!_connectivityService.isOffline) {
        unawaited(_realtimeService.syncOnResume());
      }
    }
  }

  void _onSessionStateChanged() {
    if (!mounted) return;
    final pendingBlock = _sessionController.consumePendingSecurityBlock();
    if (pendingBlock != null) {
      unawaited(_realtimeService.stop());
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        final uri = Uri(
          path: '/security-block',
          queryParameters: <String, String>{
            'reason': pendingBlock.reason,
            if (pendingBlock.minutes > 0) 'minutes': '${pendingBlock.minutes}',
          },
        );
        _router.go(uri.toString());
      });
      return;
    }
    if (_sessionController.authStatus == SessionAuthStatus.authenticated &&
        _sessionController.currentTokens != null &&
        !_connectivityService.isOffline) {
      _realtimeService.resetAuthStop();
      unawaited(_realtimeService.start());
    } else if (_sessionController.authStatus != SessionAuthStatus.authenticated) {
      unawaited(_realtimeService.stop());
    }
    if (_sessionController.authStatus == SessionAuthStatus.reauthRequired &&
        !_isReauthSheetOpen) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _openReauthSheet());
    }
  }

  Future<void> _openReauthSheet() async {
    if (!mounted ||
        _isReauthSheetOpen ||
        _sessionController.authStatus != SessionAuthStatus.reauthRequired) {
      return;
    }

    final navContext = _rootNavigatorKey.currentContext;
    if (navContext == null || !navContext.mounted) return;

    _isReauthSheetOpen = true;
    try {
      await showSessionExpiredReauthSheet(
        context: navContext,
        sessionController: _sessionController,
        onSignedOutNavigate: () => _router.go('/login'),
      );
    } finally {
      _isReauthSheetOpen = false;
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _connectivityService.removeListener(_onConnectivityChanged);
    _sessionController.removeListener(_onSessionStateChanged);
    if (_ownsRealtimeService || widget.ownsControllers) {
      unawaited(_realtimeService.dispose());
    }
    _authHttpClient.close();
    if (_ownsAuthRepository || widget.ownsControllers) {
      _authRepository.close();
    }
    _router.dispose();
    if (_ownsSession || widget.ownsControllers) {
      _sessionController.dispose();
    }
    if (_ownsConnectivity || widget.ownsControllers) {
      _connectivityService.dispose();
    }
    if (widget.ownsControllers && widget.database != null) {
      unawaited(widget.database!.close());
    }
    if (_ownsLocale || widget.ownsControllers) {
      _localeController.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _localeController,
      builder: (context, _) {
        return MaterialApp.router(
          debugShowCheckedModeBanner: false,
          onGenerateTitle: (context) => AppLocalizations.of(context).appTitle,
          locale: _localeController.locale,
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
            AppLocalizations.delegate,
            ...GlobalMaterialLocalizations.delegates,
          ],
          theme: ShipperTheme.light().copyWith(
            textTheme: ShipperTheme.light().textTheme.apply(
                  fontFamily: ShipperTheme.fontFamily,
                ),
          ),
          darkTheme: ShipperTheme.dark().copyWith(
            textTheme: ShipperTheme.dark().textTheme.apply(
                  fontFamily: ShipperTheme.fontFamily,
                ),
          ),
          routerConfig: _router,
        );
      },
    );
  }
}
