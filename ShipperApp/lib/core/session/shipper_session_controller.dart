import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/config/app_api_config.dart';
import 'package:shipper_app/core/database/app_database.dart';
import 'package:shipper_app/core/device/device_info_service.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/session/secure_token_storage.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Account verification lifecycle states for a Shipper account.
enum ShipperAccountStatus {
  unverified,
  underReview,
  rejected,
  active,
}

/// Centralized 3-state authentication lifecycle keeping GoRouter from discarding active forms.
enum SessionAuthStatus {
  unauthenticated,
  authenticated,
  reauthRequired,
}

/// Exception thrown when an interactive sign-in / re-auth request fails with a server message.
class AuthSubmissionException implements Exception {
  const AuthSubmissionException(
    this.message, {
    this.isNetworkError = false,
    this.errorCode,
  });

  final String message;
  final bool isNetworkError;
  final String? errorCode;

  @override
  String toString() => message;
}

/// Isolated direct transport used exclusively for /login, /refresh, and /logout.
abstract interface class IdentityAuthTransport {
  Future<IdentityAuthEnvelope> refreshToken({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  });

  Future<IdentityAuthEnvelope> loginWithPassword({
    required String portalCode,
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  });

  Future<IdentityAuthEnvelope> verifyDeviceOtp({
    required String portalCode,
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
    String? deviceId,
  });

  Future<int> resendDeviceOtp({
    required String countryCode,
    required String phoneNumber,
    required String languageCode,
    String? deviceId,
  });

  Future<void> logout({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  });
}

/// Production HTTP transport backed by a dedicated plain http.Client (never intercepted).
class HttpIdentityAuthTransport implements IdentityAuthTransport {
  HttpIdentityAuthTransport({
    http.Client? client,
    DeviceInfoService? deviceInfoService,
    Duration timeout = const Duration(seconds: 15),
  }) : this._withFields(
          client: client ?? http.Client(),
          deviceInfoService: deviceInfoService,
          timeout: timeout,
        );

  HttpIdentityAuthTransport._withFields({
    required this._client,
    required this._deviceInfoService,
    required this._timeout,
  });

  final http.Client _client;
  final DeviceInfoService? _deviceInfoService;
  final Duration _timeout;

  Future<Map<String, String>> _headers(
    String languageCode,
    String? deviceId,
  ) async {
    final deviceInfo = _deviceInfoService;
    if (deviceInfo != null && !deviceInfo.isResolved) {
      await deviceInfo.resolve();
    }
    final normalizedLang =
        languageCode.trim().toLowerCase() == 'en' ? 'en' : 'ar';
    return <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Accept-Language': normalizedLang,
      if (deviceInfo != null)
        ...deviceInfo.current.toHeaders()
      else
        'X-Client-Platform': AppApiConfig.clientPlatformHeaderValue,
      if (deviceId != null && deviceId.isNotEmpty) 'X-Device-Id': deviceId,
    };
  }

  @override
  Future<IdentityAuthEnvelope> refreshToken({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) async {
    late http.Response response;
    try {
      response = await _client
          .post(
            AppApiConfig.refreshUri(),
            headers: await _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{'refreshToken': refreshToken}),
          )
          .timeout(_timeout);
    } on SocketException catch (error) {
      throw TransientNetworkException(error.message);
    } on TimeoutException catch (error) {
      throw TransientNetworkException(error.message ?? 'Refresh timed out');
    } on http.ClientException catch (error) {
      throw TransientNetworkException(error.message);
    }

    if (response.statusCode == HttpStatus.forbidden) {
      final code = extractApiErrorCode(response.body);
      throw SecurityBlockException(
        extractApiMessage(response.body) ?? 'Account access blocked',
        reason: mapSecurityBlockReasonFromCode(code),
      );
    }

    if (response.statusCode == HttpStatus.unauthorized) {
      throw RevokeTokenException(
        extractApiMessage(response.body) ?? 'Refresh token rejected',
      );
    }

    if (response.statusCode >= 500) {
      throw TransientNetworkException(
        'Server error during refresh',
        statusCode: response.statusCode,
      );
    }

    final envelope = IdentityAuthEnvelope.tryParseResponseBody(response.body);
    if (response.statusCode < 200 ||
        response.statusCode >= 300 ||
        envelope == null ||
        envelope.refreshToken.isEmpty) {
      throw const RevokeTokenException('Malformed refresh payload');
    }

    return envelope;
  }

  @override
  Future<IdentityAuthEnvelope> loginWithPassword({
    required String portalCode,
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  }) async {
    late http.Response response;
    try {
      response = await _client
          .post(
            AppApiConfig.loginUri(),
            headers: await _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'portalCode': portalCode,
              'countryCode': countryCode,
              'phoneNumber': phoneNumber,
              'password': password,
            }),
          )
          .timeout(_timeout);
    } on SocketException catch (error) {
      throw AuthSubmissionException(error.message, isNetworkError: true);
    } on TimeoutException catch (error) {
      throw AuthSubmissionException(
        error.message ?? 'Request timed out',
        isNetworkError: true,
      );
    } on http.ClientException catch (error) {
      throw AuthSubmissionException(error.message, isNetworkError: true);
    }

    final envelope = IdentityAuthEnvelope.tryParseResponseBody(response.body);
    if (response.statusCode < 200 ||
        response.statusCode >= 300 ||
        envelope == null) {
      String? parsedCode;
      try {
        final decoded = jsonDecode(response.body);
        if (decoded is Map<String, dynamic>) {
          parsedCode = decoded['code']?.toString();
        }
      } catch (_) {}
      throw AuthSubmissionException(
        extractApiMessage(response.body) ?? 'Authentication failed',
        errorCode: parsedCode,
      );
    }

    return envelope;
  }

  @override
  Future<IdentityAuthEnvelope> verifyDeviceOtp({
    required String portalCode,
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
    String? deviceId,
  }) async {
    late http.Response response;
    try {
      response = await _client
          .post(
            AppApiConfig.verifyDeviceOtpUri(),
            headers: await _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'portalCode': portalCode,
              'countryCode': countryCode,
              'phoneNumber': phoneNumber,
              'code': code,
            }),
          )
          .timeout(_timeout);
    } on SocketException catch (error) {
      throw AuthSubmissionException(error.message, isNetworkError: true);
    } on TimeoutException catch (error) {
      throw AuthSubmissionException(
        error.message ?? 'Request timed out',
        isNetworkError: true,
      );
    } on http.ClientException catch (error) {
      throw AuthSubmissionException(error.message, isNetworkError: true);
    }

    final envelope = IdentityAuthEnvelope.tryParseResponseBody(response.body);
    if (response.statusCode < 200 ||
        response.statusCode >= 300 ||
        envelope == null) {
      throw AuthSubmissionException(
        extractApiMessage(response.body) ?? 'Device OTP verification failed',
        errorCode: extractApiErrorCode(response.body),
      );
    }
    return envelope;
  }

  @override
  Future<int> resendDeviceOtp({
    required String countryCode,
    required String phoneNumber,
    required String languageCode,
    String? deviceId,
  }) async {
    late http.Response response;
    try {
      response = await _client
          .post(
            AppApiConfig.resendOtpUri(),
            headers: await _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'countryCode': countryCode,
              'phoneNumber': phoneNumber,
              'purpose': 'DEVICE_VERIFICATION',
            }),
          )
          .timeout(_timeout);
    } on SocketException catch (error) {
      throw AuthSubmissionException(error.message, isNetworkError: true);
    } on TimeoutException catch (error) {
      throw AuthSubmissionException(
        error.message ?? 'Request timed out',
        isNetworkError: true,
      );
    } on http.ClientException catch (error) {
      throw AuthSubmissionException(error.message, isNetworkError: true);
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw AuthSubmissionException(
        extractApiMessage(response.body) ?? 'Resend OTP failed',
        errorCode: extractApiErrorCode(response.body),
      );
    }
    try {
      final decoded = jsonDecode(response.body);
      if (decoded is Map<String, dynamic>) {
        final data = decoded['data'];
        if (data is Map<String, dynamic> &&
            data['resendCooldownSeconds'] is num) {
          return (data['resendCooldownSeconds'] as num).toInt();
        }
      }
    } catch (_) {}
    return 60;
  }

  @override
  Future<void> logout({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) async {
    try {
      await _client
          .post(
            AppApiConfig.logoutUri(),
            headers: await _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{'refreshToken': refreshToken}),
          )
          .timeout(const Duration(seconds: 6));
    } catch (_) {
      // Non-blocking logout: ignore connectivity failures once local credentials are cleared.
    }
  }
}

/// Port returning the live `/api/v1/identity/auth/me` profile snapshot.
typedef IdentityProfileSynchronizer = Future<IdentityUserSnapshot?> Function();

/// Holds shipper account & resilient 3-state token session across auth and home shell screens.
class ShipperSessionController extends ChangeNotifier
    implements SessionTokenDelegate {
  ShipperSessionController({
    SecureTokenStorage? tokenStorage,
    IdentityAuthTransport? transport,
    AppDatabase? database,
    DeviceInfoService? deviceInfoService,
    IdentityProfileSynchronizer? profileSynchronizer,
    String Function()? languageCodeProvider,
    DateTime Function()? nowUtc,
    bool enforceAuthRedirect = false,
    SessionAuthStatus initialAuthStatus = SessionAuthStatus.unauthenticated,
  }) : this._withFields(
          tokenStorage: tokenStorage ?? SecureTokenStorage(),
          transport: transport ??
              HttpIdentityAuthTransport(deviceInfoService: deviceInfoService),
          database: database,
          profileSynchronizer: profileSynchronizer,
          languageCodeProvider: languageCodeProvider ?? (() => 'ar'),
          nowUtc: nowUtc ?? (() => DateTime.now().toUtc()),
          enforceAuthRedirect: enforceAuthRedirect,
          authStatus: initialAuthStatus,
        );

  ShipperSessionController._withFields({
    required this._tokenStorage,
    required this._transport,
    required this._database,
    required this._profileSynchronizer,
    required this._languageCodeProvider,
    required this._nowUtc,
    required this.enforceAuthRedirect,
    required this._authStatus,
  });

  final SecureTokenStorage _tokenStorage;
  final IdentityAuthTransport _transport;
  final AppDatabase? _database;
  IdentityProfileSynchronizer? _profileSynchronizer;
  final String Function() _languageCodeProvider;
  final DateTime Function() _nowUtc;

  /// Enables GoRouter redirect checks (used in live app bootstrap & route guard tests).
  final bool enforceAuthRedirect;

  ShipperAccountStatus _accountStatus = ShipperAccountStatus.unverified;
  SessionAuthStatus _authStatus;
  String? _userId;
  String? _portalAccountId;
  String _fallbackAccountId = 'shipper-default-account';
  String? _customerCode;
  String? _shipperName;
  String? _firstName;
  String? _secondName;
  String? _thirdName;
  String? _lastName;
  String? _countryCode;
  String? _phoneNumber;
  String? _accountType;
  String? _rawAccountStatus;
  String? _rawVerificationStatus;
  String? _rejectionReason;
  List<VerificationSectionStatus> _verificationSections = const [];
  String _globalStatus = 'ACTIVE';
  String? _deviceId;
  AuthTokenSnapshot? _tokens;
  DateTime? _refreshExpiresAt;
  int _tokenSessionGeneration = 0;
  int _activeWorkScopes = 0;
  bool _hadAuthenticatedSession = false;
  bool _sessionExpiredRedirect = false;
  bool _reauthRequiresDeviceOtp = false;
  Completer<bool>? _reauthCompleter;
  Future<String?>? _inFlightRefresh;
  Future<void>? _inFlightProfileSync;

  void setProfileSynchronizer(IdentityProfileSynchronizer? synchronizer) {
    _profileSynchronizer = synchronizer;
  }

  ShipperAccountStatus get accountStatus => _accountStatus;
  SessionAuthStatus get authStatus => _authStatus;
  bool get sessionExpiredRedirect => _sessionExpiredRedirect;
  String? get customerCode => _customerCode;
  String? get shipperName => _shipperName;

  /// Active shipper account identifier used to scope local SQLite shipment drafts.
  String get accountId {
    final portal = (_portalAccountId ?? '').trim();
    if (portal.isNotEmpty) return portal;
    final user = (_userId ?? '').trim();
    if (user.isNotEmpty) return user;
    return _fallbackAccountId;
  }

  void setAccountId(String accountId) {
    final trimmed = accountId.trim();
    if (trimmed.isEmpty || _fallbackAccountId == trimmed) return;
    _fallbackAccountId = trimmed;
    notifyListeners();
  }
  String? get firstName => _firstName;
  String? get secondName => _secondName;
  String? get thirdName => _thirdName;
  String? get lastName => _lastName;
  String? get countryCode => _countryCode;
  String? get phoneNumber => _phoneNumber;
  String? get accountType => _accountType;
  bool get isBusinessShipper =>
      (_accountType ?? '').trim().toUpperCase() == 'SHIPPER_BUSINESS';
  String? get rejectionReason => _rejectionReason;
  List<VerificationSectionStatus> get verificationSections =>
      _verificationSections;
  VerificationSectionStatus? sectionStatusFor(String sectionType) {
    final upper = sectionType.trim().toUpperCase();
    for (final s in _verificationSections) {
      if (s.sectionType == upper) return s;
    }
    return null;
  }
  List<VerificationSectionStatus> get rejectedVerificationSections =>
      _verificationSections.where((s) => s.isRejected).toList(growable: false);
  String get globalStatus => _globalStatus;
  bool get isPendingDeletion => _globalStatus == 'PENDING_DELETION';
  bool get isActive => _accountStatus == ShipperAccountStatus.active;

  void setPendingDeletionState(bool pending) {
    _globalStatus = pending ? 'PENDING_DELETION' : 'ACTIVE';
    notifyListeners();
  }
  bool get hasActiveWork => _activeWorkScopes > 0;

  /// Returns the shipper's first and last name for greetings and account display.
  String get displayFirstAndLastName {
    final first = (_firstName ?? '').trim();
    final last = (_lastName ?? '').trim();
    if (first.isNotEmpty || last.isNotEmpty) {
      return [first, last].where((part) => part.isNotEmpty).join(' ');
    }
    final raw = (_shipperName ?? '').trim();
    if (raw.isEmpty) return '';
    final parts =
        raw.split(RegExp(r'\s+')).where((part) => part.isNotEmpty).toList();
    if (parts.length == 4) {
      return '${parts.first} ${parts.last}';
    }
    return raw;
  }

  /// Returns only the shipper's first name for concise welcome alerts.
  String get firstNameForGreeting {
    final first = (_firstName ?? '').trim();
    if (first.isNotEmpty) return first;
    final display = displayFirstAndLastName;
    if (display.isEmpty) return '';
    return display.split(RegExp(r'\s+')).first;
  }

  String get formattedRegisteredPhone {
    final code = (_countryCode ?? '').trim();
    final number = (_phoneNumber ?? '').trim();
    if (number.isEmpty) return '';
    return code.isEmpty ? number : '$code $number';
  }

  @override
  AuthTokenSnapshot? get currentTokens => _tokens;

  @override
  int get tokenSessionGeneration => _tokenSessionGeneration;

  @override
  String? get deviceId => _deviceId;

  @override
  bool get isReauthRequired => _authStatus == SessionAuthStatus.reauthRequired;

  bool get reauthRequiresDeviceOtp => _reauthRequiresDeviceOtp;

  void markReauthRequiresDeviceOtp() {
    if (_reauthRequiresDeviceOtp) return;
    _reauthRequiresDeviceOtp = true;
    notifyListeners();
  }

  @override
  Future<bool> waitForReauthResolution() {
    if (!isReauthRequired) {
      return Future<bool>.value(_authStatus == SessionAuthStatus.authenticated);
    }
    _reauthCompleter ??= Completer<bool>();
    return _reauthCompleter!.future;
  }

  void _resolveReauthCompleter(bool recovered) {
    final completer = _reauthCompleter;
    _reauthCompleter = null;
    if (completer != null && !completer.isCompleted) {
      completer.complete(recovered);
    }
  }

  /// Restores encrypted tokens and local Drift profile cache on app launch.
  Future<void> restoreSession({bool awaitRemoteSync = true}) async {
    await _tokenStorage.ensureCleanInstallOnFirstRun();
    _deviceId = await _tokenStorage.loadOrCreateDeviceId();

    final stored = await _tokenStorage.readSession();
    if (stored == null) return;

    final cached = await _database?.getLatestCachedProfile();

    _tokens = AuthTokenSnapshot(
      accessToken: stored.accessToken,
      expiresAt: stored.expiresAt,
      refreshToken: stored.refreshToken,
    );
    _refreshExpiresAt = stored.refreshExpiresAt;
    _userId = stored.userId ?? cached?.userId ?? _userId;
    _portalAccountId = stored.portalAccountId ?? _portalAccountId;
    _customerCode = stored.customerCode ?? cached?.customerCode ?? _customerCode;
    _firstName = stored.firstName ?? cached?.firstName ?? _firstName;
    _lastName = stored.lastName ?? cached?.lastName ?? _lastName;
    _shipperName = stored.fullName ?? _shipperName;
    _countryCode = stored.countryCode ?? _countryCode;
    _phoneNumber = stored.phoneNumber ?? _phoneNumber;
    _accountType = stored.accountType ?? cached?.accountType ?? _accountType;
    _rawAccountStatus =
        stored.accountStatus ?? cached?.accountStatus ?? _rawAccountStatus;
    if (stored.globalStatus != null &&
        stored.globalStatus!.trim().isNotEmpty) {
      _globalStatus = stored.globalStatus!.trim().toUpperCase();
    }
    _rawVerificationStatus =
        stored.verificationStatus ??
        cached?.verificationStatus ??
        _rawVerificationStatus;
    _accountStatus = _mapVerificationStatus(_rawVerificationStatus);
    _authStatus = SessionAuthStatus.authenticated;
    _hadAuthenticatedSession = true;
    notifyListeners();

    unawaited(_saveRememberedPhoneIfPresent());
    if (awaitRemoteSync) {
      await refreshIfExpiringOnResume();
      await syncCurrentUserProfile();
    } else {
      unawaited(refreshIfExpiringOnResume());
    }
  }

  /// Loads the remembered returning phone number from Drift local preferences.
  Future<({String countryCode, String? phoneNumber})?> loadRememberedPhone() async {
    final pref = await _database?.getAuthPreference(
      portalCode: AppApiConfig.portalCode,
    );
    if (pref == null ||
        pref.lastPhoneNumber == null ||
        pref.lastPhoneNumber!.trim().isEmpty) {
      return null;
    }
    return (
      countryCode: pref.lastCountryCode,
      phoneNumber: pref.lastPhoneNumber!.trim(),
    );
  }

  /// Clears remembered login phone only when explicitly requested.
  Future<void> clearRememberedPhone() async {
    await _database?.clearRememberedPhone(portalCode: AppApiConfig.portalCode);
  }

  /// Persists a formatted "+code number" phone string into Drift device preferences.
  Future<void> rememberFormattedPhone(String? formattedPhone) async {
    final db = _database;
    final raw = formattedPhone?.trim();
    if (db == null || raw == null || raw.isEmpty) return;
    final parts = raw.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.length > 1 && parts.first.startsWith('+')) {
      await db.saveRememberedPhone(
        countryCode: parts.first,
        phoneNumber: parts.sublist(1).join(''),
        preferredLocale: _languageCodeProvider(),
        loginAtUtc: _nowUtc(),
        portalCode: AppApiConfig.portalCode,
      );
    }
  }

  /// Tracks active user forms or home workspaces so expiry triggers reauthRequired instead of wiping state.
  void setActiveWork(bool active) {
    if (active) {
      _activeWorkScopes++;
    } else if (_activeWorkScopes > 0) {
      _activeWorkScopes--;
    }
  }

  void setPendingShipperName(String name) {
    final trimmed = name.trim();
    if (trimmed.isEmpty) return;
    _shipperName = trimmed;
    notifyListeners();
  }

  /// Marks account creation as complete and starts in [ShipperAccountStatus.unverified].
  void completeAccountCreation({
    String? shipperName,
    String? formattedPhone,
    String? customerCode,
    String? firstName,
    String? secondName,
    String? thirdName,
    String? lastName,
  }) {
    final trimmedCode = customerCode?.trim();
    if (trimmedCode != null && trimmedCode.isNotEmpty) {
      _customerCode = trimmedCode;
    }
    final trimmedFirst = firstName?.trim();
    final trimmedSecond = secondName?.trim();
    final trimmedThird = thirdName?.trim();
    final trimmedLast = lastName?.trim();
    if (trimmedFirst != null && trimmedFirst.isNotEmpty) {
      _firstName = trimmedFirst;
    }
    if (trimmedSecond != null && trimmedSecond.isNotEmpty) {
      _secondName = trimmedSecond;
    }
    if (trimmedThird != null && trimmedThird.isNotEmpty) {
      _thirdName = trimmedThird;
    }
    if (trimmedLast != null && trimmedLast.isNotEmpty) {
      _lastName = trimmedLast;
    }

    final resolvedFirstLast = [
      if ((_firstName ?? '').isNotEmpty) _firstName!,
      if ((_lastName ?? '').isNotEmpty) _lastName!,
    ].join(' ');
    final trimmed = shipperName?.trim();
    if (resolvedFirstLast.isNotEmpty) {
      _shipperName = resolvedFirstLast;
    } else if (trimmed != null && trimmed.isNotEmpty) {
      _shipperName = trimmed;
    }

    final phone = formattedPhone?.trim();
    if (phone != null && phone.isNotEmpty) {
      final parts = phone.split(RegExp(r'\s+'));
      if (parts.length > 1 && parts.first.startsWith('+')) {
        _countryCode = parts.first;
        _phoneNumber = parts.sublist(1).join(' ');
      } else {
        _phoneNumber = phone;
      }
    }

    _accountStatus = ShipperAccountStatus.unverified;
    _authStatus = SessionAuthStatus.authenticated;
    _hadAuthenticatedSession = true;
    notifyListeners();
  }

  void setRejectionReason(String? reason) {
    final trimmed = reason?.trim();
    final next = (trimmed == null || trimmed.isEmpty) ? null : trimmed;
    if (_rejectionReason == next) return;
    _rejectionReason = next;
    notifyListeners();
  }

  void setVerificationSections(List<VerificationSectionStatus> sections) {
    _verificationSections = List<VerificationSectionStatus>.unmodifiable(sections);
    notifyListeners();
  }

  void setAccountStatus(ShipperAccountStatus status) {
    if (_accountStatus == status) return;
    _accountStatus = status;
    _rawVerificationStatus = _verificationStatusWireValue(status);
    notifyListeners();
    if (_tokens != null) {
      unawaited(_persistCurrentSessionSnapshot());
    }
  }

  Future<void> applyAuthenticatedEnvelope(IdentityAuthEnvelope envelope) async {
    _tokenSessionGeneration++;
    await _commitAuthenticatedEnvelope(envelope, markHadAuthenticated: true);
  }

  /// Fetches the live `/api/v1/identity/auth/me` profile with Single-Flight and generation guards.
  String? _pendingSecurityBlockReason;
  int _pendingSecurityBlockMinutes = 0;

  String? get pendingSecurityBlockReason => _pendingSecurityBlockReason;

  ({String reason, int minutes})? consumePendingSecurityBlock() {
    final reason = _pendingSecurityBlockReason;
    if (reason == null) return null;
    final minutes = _pendingSecurityBlockMinutes;
    _pendingSecurityBlockReason = null;
    _pendingSecurityBlockMinutes = 0;
    return (reason: reason, minutes: minutes);
  }

  Future<void> handleSecurityBlock(String reason, {int minutes = 0}) async {
    _pendingSecurityBlockReason = reason;
    _pendingSecurityBlockMinutes = minutes;
    _reauthRequiresDeviceOtp = false;
    _resolveReauthCompleter(false);
    setShipperSystemDialogSuppressed(true);
    _tokens = null;
    _refreshExpiresAt = null;
    _sessionExpiredRedirect = false;
    _authStatus = SessionAuthStatus.unauthenticated;
    await _tokenStorage.clearSession();
    notifyListeners();
  }

  @override
  Future<void> handleSecurityBlockFromCode(String? code, {int minutes = 0}) {
    return handleSecurityBlock(
      mapSecurityBlockReasonFromCode(code),
      minutes: minutes,
    );
  }

  Future<void> syncCurrentUserProfile({bool rethrowNetworkError = false}) {
    final synchronizer = _profileSynchronizer;
    if (synchronizer == null ||
        _tokens == null ||
        _authStatus != SessionAuthStatus.authenticated) {
      return Future<void>.value();
    }

    if (!rethrowNetworkError && _inFlightProfileSync != null) {
      return _inFlightProfileSync!;
    }

    final capturedGeneration = _tokenSessionGeneration;
    late final Future<void> syncFuture;
    syncFuture = () async {
      try {
        final snapshot = await synchronizer();
        if (snapshot == null || _tokenSessionGeneration != capturedGeneration) {
          return;
        }
        final global = snapshot.globalStatus?.trim().toUpperCase();
        final account = snapshot.accountStatus?.trim().toUpperCase();
        if (global == 'LOCKED') {
          await handleSecurityBlock('locked');
          return;
        }
        if (global == 'BANNED') {
          await handleSecurityBlock('banned');
          return;
        }
        if (global == 'DELETED') {
          await handleSecurityBlock('deleted');
          return;
        }
        if (account == 'SUSPENDED') {
          await handleSecurityBlock('suspended');
          return;
        }
        if (account == 'REVOKED') {
          await handleSecurityBlock('revoked');
          return;
        }
        _applyUserFields(snapshot);
        await _persistCurrentSessionSnapshot();
        await _saveRememberedPhoneIfPresent();
        notifyListeners();
      } on TransientNetworkException {
        if (rethrowNetworkError) rethrow;
        // Keep cached profile intact while offline or on transient gateway errors.
      } on RevokeTokenException {
        // Terminal unauthorized transition already dispatched by AuthHttpClient.
      } finally {
        if (identical(_inFlightProfileSync, syncFuture)) {
          _inFlightProfileSync = null;
        }
      }
    }();

    _inFlightProfileSync ??= syncFuture;
    return syncFuture;
  }

  Future<void> _commitAuthenticatedEnvelope(
    IdentityAuthEnvelope envelope, {
    required bool markHadAuthenticated,
  }) async {
    _tokens = AuthTokenSnapshot(
      accessToken: envelope.accessToken,
      expiresAt: envelope.expiresAt,
      refreshToken: envelope.refreshToken,
    );
    _refreshExpiresAt = envelope.refreshExpiresAt;
    _applyUserFields(
      IdentityUserSnapshot(
        userId: envelope.userId,
        portalAccountId: envelope.portalAccountId,
        customerCode: envelope.customerCode,
        firstName: envelope.firstName,
        lastName: envelope.lastName,
        fullName: envelope.fullName,
        countryCode: envelope.countryCode,
        phoneNumber: envelope.phoneNumber,
        accountType: envelope.accountType,
        accountStatus: envelope.accountStatus,
        globalStatus: envelope.globalStatus,
        verificationStatus: envelope.verificationStatus,
      ),
    );
    _authStatus = SessionAuthStatus.authenticated;
    _sessionExpiredRedirect = false;
    _reauthRequiresDeviceOtp = false;
    _resolveReauthCompleter(true);
    setShipperSystemDialogSuppressed(false);
    if (markHadAuthenticated) {
      _hadAuthenticatedSession = true;
    }

    await _persistCurrentSessionSnapshot();
    await _saveRememberedPhoneIfPresent();
    notifyListeners();
  }

  void _applyUserFields(IdentityUserSnapshot user) {
    _userId = (user.userId ?? '').isNotEmpty ? user.userId : _userId;
    _portalAccountId = (user.portalAccountId ?? '').isNotEmpty
        ? user.portalAccountId
        : _portalAccountId;
    _customerCode = user.customerCode ?? _customerCode;
    _firstName = user.firstName ?? _firstName;
    _secondName = user.secondName ?? _secondName;
    _thirdName = user.thirdName ?? _thirdName;
    _lastName = user.lastName ?? _lastName;
    _shipperName = user.fullName ?? _shipperName;
    _countryCode = user.countryCode ?? _countryCode;
    _phoneNumber = user.phoneNumber ?? _phoneNumber;
    _accountType = user.accountType ?? _accountType;
    _rawAccountStatus = user.accountStatus ?? _rawAccountStatus;
    if (user.globalStatus != null && user.globalStatus!.trim().isNotEmpty) {
      _globalStatus = user.globalStatus!.trim().toUpperCase();
    }
    if (user.verificationStatus != null) {
      _rawVerificationStatus = user.verificationStatus;
      _accountStatus = _mapVerificationStatus(user.verificationStatus);
    }
  }

  Future<void> _persistCurrentSessionSnapshot() async {
    final snapshot = _tokens;
    if (snapshot != null) {
      await _tokenStorage.writeSession(
        StoredAuthSession(
          accessToken: snapshot.accessToken,
          expiresAt: snapshot.expiresAt,
          refreshToken: snapshot.refreshToken,
          refreshExpiresAt: _refreshExpiresAt,
          userId: _userId,
          portalAccountId: _portalAccountId,
          customerCode: _customerCode,
          firstName: _firstName,
          lastName: _lastName,
          fullName: _shipperName,
          countryCode: _countryCode,
          phoneNumber: _phoneNumber,
          accountType: _accountType,
          accountStatus: _rawAccountStatus,
          globalStatus: _globalStatus,
          verificationStatus:
              _rawVerificationStatus ??
              _verificationStatusWireValue(_accountStatus),
        ),
      );
    }

    final db = _database;
    final uid = _userId;
    if (db != null && uid != null && uid.isNotEmpty) {
      await db.upsertCachedProfile(
        userId: uid,
        customerCode: _customerCode ?? '',
        firstName: _firstName ?? '',
        lastName: _lastName ?? '',
        accountType: _accountType ?? 'SHIPPER_INDIVIDUAL',
        verificationStatus:
            _rawVerificationStatus ??
            _verificationStatusWireValue(_accountStatus),
        accountStatus: _rawAccountStatus ?? 'ACTIVE',
      );
    }
  }

  Future<void> _saveRememberedPhoneIfPresent() async {
    final db = _database;
    if (db == null) return;
    final code = _countryCode?.trim();
    final phone = _phoneNumber?.trim();
    if (code != null && code.isNotEmpty && phone != null && phone.isNotEmpty) {
      await db.saveRememberedPhone(
        countryCode: code,
        phoneNumber: phone,
        preferredLocale: _languageCodeProvider(),
        loginAtUtc: _nowUtc(),
        portalCode: AppApiConfig.portalCode,
      );
    }
  }

  /// Deduplicates concurrent token refreshes into a single network round-trip.
  @override
  Future<String?> refreshAccessTokenSingleFlight({String? failedWithToken}) {
    final existingTokens = _tokens;
    if (existingTokens != null &&
        failedWithToken != null &&
        existingTokens.accessToken != failedWithToken &&
        existingTokens.accessToken.isNotEmpty) {
      return Future<String?>.value(existingTokens.accessToken);
    }

    if (_inFlightRefresh != null) {
      return _inFlightRefresh!;
    }

    final refreshToken = existingTokens?.refreshToken ?? '';
    if (refreshToken.isEmpty) {
      handleTerminalUnauthorized();
      return Future<String?>.value(null);
    }

    final capturedGeneration = _tokenSessionGeneration;
    late final Future<String?> sharedFuture;
    sharedFuture = () async {
      try {
        final envelope = await _transport.refreshToken(
          refreshToken: refreshToken,
          languageCode: _languageCodeProvider(),
          deviceId: _deviceId,
        );

        if (_tokenSessionGeneration != capturedGeneration) {
          return _tokens?.accessToken;
        }

        await _commitAuthenticatedEnvelope(
          envelope,
          markHadAuthenticated: false,
        );
        return envelope.accessToken;
      } on SecurityBlockException catch (e) {
        if (_tokenSessionGeneration == capturedGeneration) {
          await handleSecurityBlock(e.reason, minutes: e.minutes);
        }
        rethrow;
      } on RevokeTokenException {
        if (_tokenSessionGeneration == capturedGeneration) {
          handleTerminalUnauthorized();
        }
        rethrow;
      } finally {
        if (identical(_inFlightRefresh, sharedFuture)) {
          _inFlightRefresh = null;
        }
      }
    }();

    _inFlightRefresh = sharedFuture;
    return sharedFuture;
  }

  /// Refreshes silently upon AppLifecycleState.resumed if access token is expired or within 60s.
  Future<void> refreshIfExpiringOnResume() async {
    final snapshot = _tokens;
    if (snapshot == null || snapshot.refreshToken.isEmpty) return;
    if (_authStatus != SessionAuthStatus.authenticated) return;

    final remaining = snapshot.expiresAt.difference(_nowUtc());
    if (remaining <= const Duration(seconds: 60)) {
      try {
        await refreshAccessTokenSingleFlight(
          failedWithToken: snapshot.accessToken,
        );
      } on RevokeTokenException {
        // State already transitioned by refreshAccessTokenSingleFlight.
      } on TransientNetworkException {
        // Keep user signed in when offline on resume.
      }
    }
  }

  @override
  void handleTerminalUnauthorized({bool requiresDeviceOtp = false}) {
    _tokens = null;
    unawaited(_tokenStorage.clearSession());
    final nextState = (_activeWorkScopes > 0 || _hadAuthenticatedSession)
        ? SessionAuthStatus.reauthRequired
        : SessionAuthStatus.unauthenticated;
    _sessionExpiredRedirect = nextState == SessionAuthStatus.unauthenticated;
    if (nextState == SessionAuthStatus.reauthRequired) {
      if (requiresDeviceOtp) {
        _reauthRequiresDeviceOtp = true;
      }
      _reauthCompleter ??= Completer<bool>();
      setShipperSystemDialogSuppressed(true);
    } else {
      _reauthRequiresDeviceOtp = false;
      _resolveReauthCompleter(false);
    }
    if (_authStatus != nextState ||
        (requiresDeviceOtp && nextState == SessionAuthStatus.reauthRequired)) {
      _authStatus = nextState;
      notifyListeners();
    }
  }

  /// Re-authenticates in place from SessionExpiredReauthSheet without closing open forms.
  Future<void> reauthenticateWithPassword({
    required String password,
    String? countryCodeOverride,
    String? phoneNumberOverride,
  }) async {
    final code = (countryCodeOverride ?? _countryCode ?? '+967').trim();
    final phone = (phoneNumberOverride ?? _phoneNumber ?? '').trim();
    final envelope = await _transport.loginWithPassword(
      portalCode: AppApiConfig.portalCode,
      countryCode: code,
      phoneNumber: phone,
      password: password,
      languageCode: _languageCodeProvider(),
      deviceId: _deviceId,
    );
    await applyAuthenticatedEnvelope(envelope);
  }

  /// Verifies Device OTP in place from SessionExpiredReauthSheet when DEVICE_UNTRUSTED occurs.
  Future<void> verifyDeviceOtp({
    required String code,
    String? countryCodeOverride,
    String? phoneNumberOverride,
  }) async {
    final dialCode = (countryCodeOverride ?? _countryCode ?? '+967').trim();
    final phone = (phoneNumberOverride ?? _phoneNumber ?? '').trim();
    final envelope = await _transport.verifyDeviceOtp(
      portalCode: AppApiConfig.portalCode,
      countryCode: dialCode,
      phoneNumber: phone,
      code: code,
      languageCode: _languageCodeProvider(),
      deviceId: _deviceId,
    );
    await applyAuthenticatedEnvelope(envelope);
  }

  /// Resends Device OTP from SessionExpiredReauthSheet.
  Future<int> resendDeviceOtp({
    String? countryCodeOverride,
    String? phoneNumberOverride,
  }) {
    final dialCode = (countryCodeOverride ?? _countryCode ?? '+967').trim();
    final phone = (phoneNumberOverride ?? _phoneNumber ?? '').trim();
    return _transport.resendDeviceOtp(
      countryCode: dialCode,
      phoneNumber: phone,
      languageCode: _languageCodeProvider(),
      deviceId: _deviceId,
    );
  }

  /// Non-blocking sign-out: clears local tokens immediately and revokes refresh token in background.
  Future<void> signOut() async {
    final pendingRefreshToken = _tokens?.refreshToken;
    final currentLang = _languageCodeProvider();
    final currentDevice = _deviceId;

    await _saveRememberedPhoneIfPresent();
    resetSession();
    unawaited(_tokenStorage.clearSession());

    if (pendingRefreshToken != null && pendingRefreshToken.isNotEmpty) {
      unawaited(
        _transport.logout(
          refreshToken: pendingRefreshToken,
          languageCode: currentLang,
          deviceId: currentDevice,
        ),
      );
    }
  }

  void resetSession() {
    _tokenSessionGeneration++;
    _inFlightRefresh = null;
    _inFlightProfileSync = null;
    _tokens = null;
    _refreshExpiresAt = null;
    _activeWorkScopes = 0;
    _hadAuthenticatedSession = false;
    _sessionExpiredRedirect = false;
    _reauthRequiresDeviceOtp = false;
    _resolveReauthCompleter(false);
    if (_pendingSecurityBlockReason == null) {
      setShipperSystemDialogSuppressed(false);
    }
    _accountStatus = ShipperAccountStatus.unverified;
    _authStatus = SessionAuthStatus.unauthenticated;
    _userId = null;
    _portalAccountId = null;
    _customerCode = null;
    _shipperName = null;
    _firstName = null;
    _secondName = null;
    _thirdName = null;
    _lastName = null;
    _countryCode = null;
    _phoneNumber = null;
    _accountType = null;
    _rawAccountStatus = null;
    _rawVerificationStatus = null;
    _rejectionReason = null;
    _verificationSections = const [];
    _globalStatus = 'ACTIVE';
    if (_database != null) {
      unawaited(_database.clearCachedProfiles());
    }
    notifyListeners();
  }

  static String _verificationStatusWireValue(ShipperAccountStatus status) {
    return switch (status) {
      ShipperAccountStatus.active => 'VERIFIED',
      ShipperAccountStatus.underReview => 'UNDER_REVIEW',
      ShipperAccountStatus.rejected => 'REJECTED',
      ShipperAccountStatus.unverified => 'UNVERIFIED',
    };
  }

  static ShipperAccountStatus _mapVerificationStatus(String? raw) {
    return switch ((raw ?? '').trim().toUpperCase()) {
      'VERIFIED' || 'APPROVED' => ShipperAccountStatus.active,
      'UNDER_REVIEW' || 'SUBMITTED' => ShipperAccountStatus.underReview,
      'REJECTED' => ShipperAccountStatus.rejected,
      _ => ShipperAccountStatus.unverified,
    };
  }
}
