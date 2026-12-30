import 'dart:async';
import 'dart:collection';

import 'package:flutter/foundation.dart';
import 'package:signalr_hub/signalr_client.dart';

import 'package:shipper_app/core/config/app_api_config.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';

/// Unified thin-payload real-time event envelope matching Hamoola-Backend.
class SystemEventEnvelope {
  const SystemEventEnvelope({
    required this.eventId,
    required this.eventType,
    required this.entity,
    required this.entityId,
    this.revision,
    this.occurredAtUtc,
    this.correlationId,
    this.payload,
  });

  final String eventId;
  final String eventType;
  final String entity;
  final String entityId;
  final int? revision;
  final DateTime? occurredAtUtc;
  final String? correlationId;
  final Map<String, dynamic>? payload;

  static SystemEventEnvelope? fromDynamic(dynamic raw) {
    if (raw is! Map) return null;
    final map = raw.map((key, value) => MapEntry(key.toString(), value));
    final eventType = (map['eventType'] ?? map['EventType'] ?? '').toString().trim();
    if (eventType.isEmpty) return null;
    final rawPayload = map['payload'] ?? map['Payload'];
    Map<String, dynamic>? payloadMap;
    if (rawPayload is Map) {
      payloadMap = rawPayload.map((key, value) => MapEntry(key.toString(), value));
    }
    final rawRevision = map['revision'] ?? map['Revision'];
    final rawOccurred = map['occurredAtUtc'] ?? map['OccurredAtUtc'];
    return SystemEventEnvelope(
      eventId: (map['eventId'] ?? map['EventId'] ?? '').toString().trim(),
      eventType: eventType,
      entity: (map['entity'] ?? map['Entity'] ?? '').toString().trim(),
      entityId: (map['entityId'] ?? map['EntityId'] ?? '').toString().trim(),
      revision: rawRevision is num ? rawRevision.toInt() : null,
      occurredAtUtc: rawOccurred is String ? DateTime.tryParse(rawOccurred)?.toUtc() : null,
      correlationId: (map['correlationId'] ?? map['CorrelationId'])?.toString(),
      payload: payloadMap,
    );
  }
}

/// Returns true if an error message indicates a terminal 401/403 SignalR rejection.
bool isSignalRAuthRejection(Object? error) {
  if (error == null) return false;
  final msg = error.toString();
  return RegExp(r'\b(401|403|Unauthorized|Forbidden)\b', caseSensitive: false)
      .hasMatch(msg);
}

/// Custom SignalR retry policy that halts immediately on 401/403 or signed-out state.
class PortalRetryPolicy implements IRetryPolicy {
  PortalRetryPolicy({
    required this.isTerminalAuthStopped,
    required this.hasActiveSession,
    required this.onTerminalAuthDetected,
  });

  static const List<int> _retryDelaysMs = <int>[0, 2000, 5000, 10000, 30000];

  final bool Function() isTerminalAuthStopped;
  final bool Function() hasActiveSession;
  final void Function() onTerminalAuthDetected;

  @override
  int? nextRetryDelayInMilliseconds(RetryContext retryContext) {
    if (isTerminalAuthStopped() || !hasActiveSession()) {
      return null;
    }
    if (isSignalRAuthRejection(retryContext.retryReason)) {
      onTerminalAuthDetected();
      return null;
    }
    final index = retryContext.previousRetryCount < _retryDelaysMs.length
        ? retryContext.previousRetryCount
        : _retryDelaysMs.length - 1;
    return _retryDelaysMs[index];
  }
}

/// Manages the `/hubs/portal-events` SignalR lifecycle, eventId deduplication,
/// and Rule 19 security event dispatch for ShipperApp.
class PortalRealtimeService {
  PortalRealtimeService({
    required ShipperSessionController sessionController,
    DateTime Function()? nowUtc,
    Duration resumeThrottleDuration = const Duration(seconds: 8),
    HubConnection Function(String url, HttpConnectionOptions options, IRetryPolicy retryPolicy)?
        connectionFactory,
  }) : this._withFields(
          sessionController: sessionController,
          nowUtc: nowUtc ?? (() => DateTime.now().toUtc()),
          resumeThrottleDuration: resumeThrottleDuration,
          connectionFactory: connectionFactory,
        );

  PortalRealtimeService._withFields({
    required this._sessionController,
    required this._nowUtc,
    required this._resumeThrottleDuration,
    required this._connectionFactory,
  });

  static const int _maxSeenEventIds = 250;

  final ShipperSessionController _sessionController;
  final DateTime Function() _nowUtc;
  final Duration _resumeThrottleDuration;
  final HubConnection Function(
    String url,
    HttpConnectionOptions options,
    IRetryPolicy retryPolicy,
  )? _connectionFactory;

  final StreamController<SystemEventEnvelope> _eventsController =
      StreamController<SystemEventEnvelope>.broadcast();
  final Queue<String> _seenOrder = Queue<String>();
  final Set<String> _seenIds = <String>{};

  HubConnection? _connection;
  Future<void>? _startInFlight;
  Future<void>? _resumeSyncInFlight;
  DateTime? _lastResumeSyncAtUtc;
  bool _terminalAuthStopped = false;
  bool _disposed = false;

  /// Broadcast stream of deduplicated [SystemEventEnvelope] events.
  Stream<SystemEventEnvelope> get events => _eventsController.stream;

  HubConnectionState get connectionState =>
      _connection?.state ?? HubConnectionState.disconnected;

  bool get isTerminalAuthStopped => _terminalAuthStopped;

  void resetAuthStop() {
    _terminalAuthStopped = false;
  }

  /// Connects to `/hubs/portal-events` if authenticated and not already started.
  Future<void> start() {
    if (_disposed ||
        _terminalAuthStopped ||
        _sessionController.authStatus != SessionAuthStatus.authenticated ||
        _sessionController.currentTokens == null) {
      return Future<void>.value();
    }
    if (_startInFlight != null) {
      return _startInFlight!;
    }
    final conn = _ensureConnection();
    if (conn.state == HubConnectionState.connected ||
        conn.state == HubConnectionState.connecting ||
        conn.state == HubConnectionState.reconnecting) {
      return Future<void>.value();
    }

    late final Future<void> future;
    future = () async {
      try {
        await conn.start();
      } catch (error) {
        if (isSignalRAuthRejection(error)) {
          _terminalAuthStopped = true;
        }
      } finally {
        if (identical(_startInFlight, future)) {
          _startInFlight = null;
        }
      }
    }();

    _startInFlight = future;
    return future;
  }

  /// Stops the SignalR connection safely, checking [HubConnectionState.connected].
  Future<void> stop() async {
    final conn = _connection;
    if (conn == null) return;
    if (conn.state == HubConnectionState.connected) {
      try {
        await conn.stop();
      } catch (_) {}
    }
  }

  /// Unconditional `AppLifecycleState.resumed` sync: throttled (5–10s) and Single-Flight
  /// SignalR probe/reconnect + `/api/v1/identity/auth/me` sync regardless of `hasActiveWork`.
  Future<void> syncOnResume({bool force = false}) {
    if (_disposed ||
        _sessionController.authStatus != SessionAuthStatus.authenticated ||
        _sessionController.currentTokens == null) {
      return Future<void>.value();
    }
    if (_resumeSyncInFlight != null) {
      return _resumeSyncInFlight!;
    }
    final now = _nowUtc();
    if (!force &&
        _lastResumeSyncAtUtc != null &&
        now.difference(_lastResumeSyncAtUtc!) < _resumeThrottleDuration) {
      return Future<void>.value();
    }
    _lastResumeSyncAtUtc = now;

    late final Future<void> future;
    future = () async {
      try {
        await _sessionController.refreshIfExpiringOnResume();
        if (_sessionController.authStatus != SessionAuthStatus.authenticated) {
          return;
        }
        await pingAndEnsureConnected();
        await _sessionController.syncCurrentUserProfile();
      } finally {
        if (identical(_resumeSyncInFlight, future)) {
          _resumeSyncInFlight = null;
        }
      }
    }();

    _resumeSyncInFlight = future;
    return future;
  }

  /// Probes an active SignalR connection or starts/restarts it if stale.
  Future<void> pingAndEnsureConnected() async {
    if (_disposed ||
        _terminalAuthStopped ||
        _sessionController.authStatus != SessionAuthStatus.authenticated ||
        _sessionController.currentTokens == null) {
      return;
    }
    final conn = _connection;
    if (conn != null && conn.state == HubConnectionState.connected) {
      try {
        final alive = await conn.probeConnection(
          timeout: const Duration(seconds: 2),
        );
        if (alive) return;
      } catch (_) {}
      await stop();
    }
    await start();
  }

  /// Dispatches an incoming [SystemEventEnvelope] (exposed for unit tests).
  @visibleForTesting
  void handleIncomingEnvelope(dynamic raw) {
    final envelope = SystemEventEnvelope.fromDynamic(raw);
    if (envelope == null) return;
    if (!_recordEventId(envelope.eventId)) return;

    final type = envelope.eventType.trim();
    if (type == 'SessionRevoked') {
      _terminalAuthStopped = true;
      _sessionController.handleTerminalUnauthorized();
      unawaited(stop());
    } else if (type == 'DeviceUntrusted' ||
        type == 'DeviceRemoved' ||
        type == 'DeviceRevoked') {
      final targetDevice =
          (envelope.payload?['deviceId'] ?? envelope.entityId).toString().trim();
      final currentDevice = (_sessionController.deviceId ?? '').trim();
      if (targetDevice.isEmpty ||
          currentDevice.isEmpty ||
          targetDevice == currentDevice) {
        _terminalAuthStopped = true;
        _sessionController.handleTerminalUnauthorized(requiresDeviceOtp: true);
        unawaited(stop());
      }
    } else if (type == 'AccountStateChanged' ||
        type == 'VerificationStatusChanged') {
      unawaited(_sessionController.syncCurrentUserProfile());
    }

    if (!_eventsController.isClosed) {
      _eventsController.add(envelope);
    }
  }

  bool _recordEventId(String eventId) {
    if (eventId.isEmpty) return true;
    if (_seenIds.contains(eventId)) return false;
    _seenIds.add(eventId);
    _seenOrder.addLast(eventId);
    if (_seenOrder.length > _maxSeenEventIds) {
      final oldest = _seenOrder.removeFirst();
      _seenIds.remove(oldest);
    }
    return true;
  }

  Future<String> _resolveAccessToken() async {
    final tokens = _sessionController.currentTokens;
    if (tokens == null || tokens.accessToken.isEmpty) {
      return '';
    }
    final remaining = tokens.expiresAt.difference(_nowUtc());
    if (remaining <= AuthHttpClient.proactiveRefreshThreshold &&
        tokens.refreshToken.isNotEmpty) {
      try {
        final refreshed =
            await _sessionController.refreshAccessTokenSingleFlight(
          failedWithToken: tokens.accessToken,
        );
        if (refreshed != null && refreshed.isNotEmpty) {
          return refreshed;
        }
      } on RevokeTokenException {
        _terminalAuthStopped = true;
        return '';
      } on TransientNetworkException {
        return tokens.accessToken;
      }
    }
    return _sessionController.currentTokens?.accessToken ?? tokens.accessToken;
  }

  HubConnection _ensureConnection() {
    if (_connection != null) {
      return _connection!;
    }

    final retryPolicy = PortalRetryPolicy(
      isTerminalAuthStopped: () => _terminalAuthStopped || _disposed,
      hasActiveSession: () =>
          _sessionController.authStatus == SessionAuthStatus.authenticated &&
          _sessionController.currentTokens != null,
      onTerminalAuthDetected: () {
        _terminalAuthStopped = true;
      },
    );

    final headers = MessageHeaders();
    headers.setHeaderValue(
      'X-Client-Platform',
      AppApiConfig.clientPlatformHeaderValue,
    );
    final deviceId = _sessionController.deviceId;
    if (deviceId != null && deviceId.isNotEmpty) {
      headers.setHeaderValue('X-Device-Id', deviceId);
    }

    final options = HttpConnectionOptions(
      accessTokenFactory: _resolveAccessToken,
      headers: headers,
    );

    final hubUrl = AppApiConfig.portalEventsHubUri().toString();
    final conn = _connectionFactory != null
        ? _connectionFactory(hubUrl, options, retryPolicy)
        : HubConnectionBuilder()
            .withUrl(hubUrl, options: options)
            .withAutomaticReconnect(reconnectPolicy: retryPolicy)
            .build();

    conn.on('SystemEvent', (arguments) {
      if (arguments != null && arguments.isNotEmpty) {
        handleIncomingEnvelope(arguments.first);
      }
    });
    conn.on('ReceiveSystemEvent', (arguments) {
      if (arguments != null && arguments.isNotEmpty) {
        handleIncomingEnvelope(arguments.first);
      }
    });
    conn.onclose(({error}) {
      if (isSignalRAuthRejection(error)) {
        _terminalAuthStopped = true;
      }
    });

    _connection = conn;
    return conn;
  }

  Future<void> dispose() async {
    _disposed = true;
    await stop();
    await _eventsController.close();
  }
}
