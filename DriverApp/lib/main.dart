import 'dart:async';
import 'dart:convert';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/config/app_api_config.dart';
import 'package:driver_app/core/device/device_info_service.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/network/connectivity_service.dart';
import 'package:driver_app/core/realtime/portal_realtime_service.dart';
import 'package:driver_app/core/router/app_router.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/domain/country_code_option.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';
import 'package:driver_app/shared/widgets/session_expired_reauth_sheet.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  PaintingBinding.instance.imageCache.maximumSizeBytes = 40 << 20;
  final localeController = LocaleController();
  final sessionController = DriverSessionController(
    languageCodeProvider: () => localeController.locale.languageCode,
    enforceAuthRedirect: true,
  );
  final connectivityService = ConnectivityService();

  await Future.wait<void>([
    CountryCodeOption.loadCachedOrDefault(),
    DeviceInfoService.instance.getMetadata(),
    sessionController.restoreSession(),
  ]);
  unawaited(connectivityService.start());

  runApp(
    DriverApp(
      localeController: localeController,
      sessionController: sessionController,
      connectivityService: connectivityService,
      ownsControllers: true,
    ),
  );
}

/// Root widget for Hamoula DriverApp.
class DriverApp extends StatefulWidget {
  const DriverApp({
    super.key,
    this.initialLocale = const Locale('ar'),
    this.initialLocation = '/login',
    this.localeController,
    this.sessionController,
    this.connectivityService,
    this.realtimeService,
    this.ownsControllers = false,
  });

  final Locale initialLocale;
  final String initialLocation;
  final LocaleController? localeController;
  final DriverSessionController? sessionController;
  final ConnectivityService? connectivityService;
  final PortalRealtimeService? realtimeService;
  final bool ownsControllers;

  @override
  State<DriverApp> createState() => _DriverAppState();
}

class _DriverAppState extends State<DriverApp> with WidgetsBindingObserver {
  final GlobalKey<NavigatorState> _rootNavigatorKey =
      GlobalKey<NavigatorState>();

  late final LocaleController _localeController;
  late final DriverSessionController _sessionController;
  late final ConnectivityService _connectivityService;
  late final AuthHttpClient _authHttpClient;
  late final PortalRealtimeService _realtimeService;
  late final GoRouter _router;

  late final bool _ownsLocale;
  late final bool _ownsSession;
  late final bool _ownsConnectivity;
  late final bool _ownsRealtime;
  bool _isReauthSheetOpen = false;
  bool _wasOffline = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    _ownsLocale = widget.localeController == null;
    _ownsSession = widget.sessionController == null;
    _ownsConnectivity = widget.connectivityService == null;
    _ownsRealtime = widget.realtimeService == null;

    _localeController = widget.localeController ??
        LocaleController(initialLocale: widget.initialLocale);
    _sessionController = widget.sessionController ??
        DriverSessionController(
          languageCodeProvider: () => _localeController.locale.languageCode,
        );
    _connectivityService =
        widget.connectivityService ?? ConnectivityService();

    _authHttpClient = AuthHttpClient(
      tokenDelegate: _sessionController,
      languageCodeProvider: () => _localeController.locale.languageCode,
    );
    _realtimeService = widget.realtimeService ??
        PortalRealtimeService(sessionController: _sessionController);

    setDriverRule17SuppressionPredicate(
      () =>
          _sessionController.authStatus == SessionAuthStatus.reauthRequired ||
          _sessionController.isSecurityBlocked ||
          _isReauthSheetOpen ||
          _router.routerDelegate.currentConfiguration.uri.path ==
              '/security-block',
    );

    _router = createAppRouter(
      _localeController,
      _sessionController,
      httpClient: _authHttpClient,
      realtimeService: _realtimeService,
      initialLocation: widget.initialLocation,
      navigatorKey: _rootNavigatorKey,
    );

    _sessionController.addListener(_onSessionStateChanged);
    if (widget.sessionController == null || widget.ownsControllers) {
      _sessionController.setProfileSynchronizer(_fetchCurrentUserProfile);
    }
    _wasOffline = _connectivityService.isOffline;
    _connectivityService.addListener(_onConnectivityChanged);
    if (_sessionController.authStatus == SessionAuthStatus.authenticated &&
        _sessionController.currentTokens != null &&
        !_connectivityService.isOffline) {
      unawaited(_realtimeService.start());
      unawaited(_sessionController.syncCurrentUserProfile());
    }
  }

  Future<DriverIdentityUserSnapshot?> _fetchCurrentUserProfile() async {
    final response = await _authHttpClient.get(AppApiConfig.meUri());
    if (response.statusCode < 200 || response.statusCode >= 300) {
      return null;
    }
    var snapshot = DriverIdentityUserSnapshot.tryParseResponseBody(response.body);
    if (snapshot == null) return null;

    final normalizedStatus = snapshot.verificationStatus?.trim().toUpperCase();
    if (normalizedStatus == 'REJECTED' ||
        normalizedStatus == 'UNDER_REVIEW' ||
        normalizedStatus == 'APPROVED' ||
        normalizedStatus == 'VERIFIED' ||
        snapshot.driverType == null) {
      try {
        final drvRes =
            await _authHttpClient.get(AppApiConfig.verificationDriverMeUri());
        if (drvRes.statusCode >= 200 && drvRes.statusCode < 300) {
          final decoded = jsonDecode(drvRes.body);
          final data = decoded is Map<String, dynamic> ? decoded['data'] : null;
          if (data is Map<String, dynamic>) {
            final driverDraft = data['driverDraft'];
            final drvType = driverDraft is Map<String, dynamic>
                ? driverDraft['driverType']?.toString()
                : null;
            final dossierExpiry =
                (data['expiryStatus'] ?? 'VALID').toString().trim().toUpperCase();
            final idDraft = data['personalIdDraft'];
            final idExpiry = idDraft is Map<String, dynamic> &&
                    idDraft['idExpiryDate'] != null
                ? DateTime.tryParse(idDraft['idExpiryDate'].toString())
                : null;
            final licExpiry = driverDraft is Map<String, dynamic> &&
                    driverDraft['licenseExpiryDate'] != null
                ? DateTime.tryParse(driverDraft['licenseExpiryDate'].toString())
                : null;
            final nowUtc = DateTime.now().toUtc();
            final today = DateTime(nowUtc.year, nowUtc.month, nowUtc.day);
            final alertCutoff = today.add(const Duration(days: 30));

            String? computeSectionExpiry(String sectionType, String? raw) {
              if (raw != null && raw.isNotEmpty) return raw;
              if (dossierExpiry == 'VALID') return 'VALID';
              final date = switch (sectionType) {
                'PERSONAL_ID' => idExpiry,
                'DRIVER_LICENSE' => licExpiry,
                _ => null,
              };
              if (date == null) return null;
              if (date.isBefore(today)) return 'EXPIRED';
              if (!date.isAfter(alertCutoff)) return 'EXPIRING_SOON';
              return 'VALID';
            }

            final rawSections = data['sections'];
            final parsedSections = <DriverVerificationSectionStatus>[];
            if (rawSections is List) {
              for (final sec in rawSections) {
                if (sec is Map<String, dynamic>) {
                  final parsed = DriverVerificationSectionStatus.fromJson(sec);
                  final effectiveExpiry = parsed.isApproved
                      ? computeSectionExpiry(
                          parsed.sectionType,
                          parsed.expiryStatus,
                        )
                      : parsed.expiryStatus;
                  parsedSections.add(
                    parsed.copyWith(expiryStatus: effectiveExpiry),
                  );
                }
              }
            }
            snapshot = snapshot.copyWith(
              rejectionReason: data['rejectionReason']?.toString(),
              driverType: drvType ?? snapshot.driverType,
              isAlreadyVerified: data['isAlreadyVerified'] as bool?,
              expiryStatus: dossierExpiry,
              verificationSections: parsedSections,
            );
          }
        }
      } catch (_) {}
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
      if (_sessionController.authStatus == SessionAuthStatus.authenticated &&
          _sessionController.currentTokens != null) {
        unawaited(_realtimeService.syncOnResume());
      }
    }
  }

  void _onSessionStateChanged() {
    if (!mounted) return;
    final pendingBlock = _sessionController.pendingSecurityBlock;
    if (pendingBlock != null) {
      unawaited(_realtimeService.stop());
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _router.go(
          '/security-block?reason=${Uri.encodeComponent(pendingBlock.reason)}&minutes=${pendingBlock.minutes}',
        );
        _sessionController.clearPendingSecurityBlock();
      });
      return;
    }

    if (_sessionController.authStatus == SessionAuthStatus.authenticated &&
        _sessionController.currentTokens != null &&
        !_connectivityService.isOffline) {
      unawaited(_realtimeService.start());
    } else {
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
    if (_ownsRealtime || widget.ownsControllers) {
      unawaited(_realtimeService.dispose());
    }
    if (_ownsSession || widget.ownsControllers) {
      setDriverRule17SuppressionPredicate(() => false);
      _sessionController.dispose();
    }
    _authHttpClient.close();
    _router.dispose();
    if (_ownsConnectivity || widget.ownsControllers) {
      _connectivityService.dispose();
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
        final lightTheme = DriverTheme.light();
        final darkTheme = DriverTheme.dark();
        return MaterialApp.router(
          debugShowCheckedModeBanner: false,
          onGenerateTitle: (context) => AppLocalizations.of(context).appTitle,
          locale: _localeController.locale,
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
            AppLocalizations.delegate,
            ...GlobalMaterialLocalizations.delegates,
          ],
          theme: lightTheme.copyWith(
            textTheme: lightTheme.textTheme.apply(
              fontFamily: DriverTheme.fontFamily,
            ),
          ),
          darkTheme: darkTheme.copyWith(
            textTheme: darkTheme.textTheme.apply(
              fontFamily: DriverTheme.fontFamily,
            ),
          ),
          routerConfig: _router,
        );
      },
    );
  }
}
