import 'dart:async';
import 'dart:collection';

import 'package:signalr_hub/signalr_client.dart';

import 'package:driver_app/core/config/app_api_config.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';

/// Thin SignalR event envelope emitted by Hamoola-Backend `/hubs/portal-events`.
class PortalSystemEvent {
  const PortalSystemEvent({
    required this.eventId,
    required this.eventType,
    this.entity,
    this.entityId,
    this.revision,
    this.occurredAtUtc,
    this.correlationId,
    this.payload,
  });

  final String eventId;
  final String eventType;
  final String? entity;
  final String? entityId;
  final int? revision;
  final String? occurredAtUtc;
  final String? correlationId;
  final Map<String, dynamic>? payload;

  String get normalizedType => eventType.trim().toUpperCase();

  static PortalSystemEvent? tryParse(Object? raw) {
    if (raw is! Map) return null;
    final map = Map<String, dynamic>.from(raw);
    final eventType = (map['eventType'] ?? map['EventType'] ?? '').toString().trim();
    if (eventType.isEmpty) return null;
    final eventId = (map['eventId'] ?? map['EventId'] ?? '').toString().trim();
    final rawPayload = map['payload'] ?? map['Payload'];
    final payload = rawPayload is Map
        ? Map<String, dynamic>.from(rawPayload)
        : null;
    final rawRev = map['revision'] ?? map['Revision'];
    return PortalSystemEvent(
      eventId: eventId,
      eventType: eventType,
      entity: (map['entity'] ?? map['Entity'])?.toString(),
      entityId: (map['entityId'] ?? map['EntityId'])?.toString(),
      revision: rawRev is int ? rawRev : int.tryParse(rawRev?.toString() ?? ''),
      occurredAtUtc: (map['occurredAtUtc'] ?? map['OccurredAtUtc'])?.toString(),
      correlationId: (map['correlationId'] ?? map['CorrelationId'])?.toString(),
      payload: payload,
    );
  }
}

/// Custom SignalR retry policy returning `null` immediately on 401/403 or unauthenticated state
/// so `Context.Abort()` never triggers infinite reconnect loops (Rule 19).
class PortalRealtimeRetryPolicy implements IRetryPolicy {
  PortalRealtimeRetryPolicy({
    required bool Function() isAuthenticated,
  }) : _isAuthenticatedCallback = isAuthenticated;

  final bool Function() _isAuthenticatedCallback;

  static const List<int> _retryDelaysMs = <int>[0, 2000, 5000, 10000, 30000];

  @override
  int? nextRetryDelayInMilliseconds(RetryContext retryContext) {
    if (!_isAuthenticatedCallback()) {
      return null;
    }
    final reason = retryContext.retryReason.toString().toUpperCase();
    if (reason.contains('401') ||
        reason.contains('403') ||
        reason.contains('UNAUTHORIZED') ||
        reason.contains('FORBIDDEN') ||
        reason.contains('SESSION_REVOKED') ||
        reason.contains('DEVICE_UNTRUSTED') ||
        reason.contains('ACCOUNT_LOCKED') ||
        reason.contains('PORTAL_SUSPENDED')) {
      return null;
    }
    final idx = retryContext.previousRetryCount;
    if (idx < 0 || idx >= _retryDelaysMs.length) {
      return null;
    }
    return _retryDelaysMs[idx];
  }
}

typedef HubConnectionFactory = HubConnection Function(
  String url,
  HttpConnectionOptions options,
  IRetryPolicy retryPolicy,
);

/// Manages the DriverApp `/hubs/portal-events` SignalR connection, eventId deduplication,
/// security-event handling, and Single-Flight throttled resume sync (Rule 19).
class PortalRealtimeService {
  PortalRealtimeService({
    required DriverSessionController sessionController,
    HubConnectionFactory? connectionFactory,
    DateTime Function()? nowUtc,
    Duration resumeThrottle = const Duration(seconds: 8),
  })  : _session = sessionController,
        _connectionFactory = connectionFactory ?? _defaultConnectionFactory,
        _nowUtc = nowUtc ?? (() => DateTime.now().toUtc()),
        _throttleDuration = resumeThrottle;

  static const int _maxSeenEventIds = 200;

  final DriverSessionController _session;
  final HubConnectionFactory _connectionFactory;
  final DateTime Function() _nowUtc;
  final Duration _throttleDuration;

  final StreamController<PortalSystemEvent> _eventsController =
      StreamController<PortalSystemEvent>.broadcast();
  final Queue<String> _seenOrder = Queue<String>();
  final Set<String> _seenEventIds = <String>{};

  HubConnection? _connection;
  Future<void>? _inFlightStart;
  Future<void>? _inFlightResumeSync;
  DateTime? _lastResumeSyncUtc;
  bool _disposed = false;

  Stream<PortalSystemEvent> get events => _eventsController.stream;
  HubConnectionState? get connectionState => _connection?.state;

  static HubConnection _defaultConnectionFactory(
    String url,
    HttpConnectionOptions options,
    IRetryPolicy retryPolicy,
  ) {
    return HubConnectionBuilder()
        .withUrl(url, options: options)
        .withAutomaticReconnect(reconnectPolicy: retryPolicy)
        .build();
  }

  Future<String> _accessTokenFactory() async {
    await _session.refreshIfExpiringOnResume();
    return _session.currentTokens?.accessToken ?? '';
  }

  Future<void> start() {
    if (_disposed) return Future<void>.value();
    if (_session.authStatus != SessionAuthStatus.authenticated ||
        _session.currentTokens == null) {
      return Future<void>.value();
    }
    if (_connection?.state == HubConnectionState.connected) {
      return Future<void>.value();
    }
    if (_inFlightStart != null) {
      return _inFlightStart!;
    }

    late final Future<void> startFuture;
    startFuture = () async {
      try {
        final retryPolicy = PortalRealtimeRetryPolicy(
          isAuthenticated: () =>
              !_disposed &&
              _session.authStatus == SessionAuthStatus.authenticated &&
              _session.currentTokens != null,
        );
        final conn = _connection ??= _connectionFactory(
          AppApiConfig.portalEventsHubUrl(),
          HttpConnectionOptions(accessTokenFactory: _accessTokenFactory),
          retryPolicy,
        )
          ..on('ReceiveSystemEvent', _handleReceiveSystemEvent);

        if (conn.state == HubConnectionState.disconnected) {
          await conn.start();
        }
      } catch (_) {
        // Best-effort real-time connection; fallback resume sync remains active.
      } finally {
        if (identical(_inFlightStart, startFuture)) {
          _inFlightStart = null;
        }
      }
    }();
    _inFlightStart = startFuture;
    return startFuture;
  }

  Future<void> stop() async {
    final conn = _connection;
    if (conn == null) return;
    if (conn.state == HubConnectionState.connected) {
      try {
        await conn.stop();
      } catch (_) {
        // Ignore stop errors during teardown/sign-out.
      }
    }
  }

  /// Unconditional Single-Flight throttled (5-10s) resume sync regardless of
  /// `hasActiveWork` or remaining local token TTL (Rule 19).
  Future<void> syncOnResume({bool force = false}) {
    if (_disposed) return Future<void>.value();
    if (_session.authStatus != SessionAuthStatus.authenticated ||
        _session.currentTokens == null) {
      return Future<void>.value();
    }
    if (_inFlightResumeSync != null) {
      return _inFlightResumeSync!;
    }

    final now = _nowUtc();
    if (!force &&
        _lastResumeSyncUtc != null &&
        now.difference(_lastResumeSyncUtc!) < _throttleDuration) {
      return Future<void>.value();
    }
    _lastResumeSyncUtc = now;

    late final Future<void> syncFuture;
    syncFuture = () async {
      try {
        if (_connection == null ||
            _connection!.state == HubConnectionState.disconnected) {
          await start();
        } else if (_connection!.state == HubConnectionState.connected) {
          try {
            await _connection!.invoke('Ping');
          } catch (_) {
            // Re-sync via /me even if Ping is not supported or transient.
          }
        }
        await _session.syncCurrentUserProfile();
      } finally {
        if (identical(_inFlightResumeSync, syncFuture)) {
          _inFlightResumeSync = null;
        }
      }
    }();
    _inFlightResumeSync = syncFuture;
    return syncFuture;
  }

  /// Processes a raw SignalR `ReceiveSystemEvent` payload (exposed for unit testing).
  void handleRawSystemEvent(Object? raw) {
    _handleReceiveSystemEvent(<Object?>[raw]);
  }

  void _handleReceiveSystemEvent(List<Object?>? arguments) {
    if (_disposed || arguments == null || arguments.isEmpty) return;
    final event = PortalSystemEvent.tryParse(arguments.first);
    if (event == null) return;

    if (event.eventId.isNotEmpty) {
      if (_seenEventIds.contains(event.eventId)) {
        return;
      }
      _seenEventIds.add(event.eventId);
      _seenOrder.addLast(event.eventId);
      while (_seenOrder.length > _maxSeenEventIds) {
        final oldest = _seenOrder.removeFirst();
        _seenEventIds.remove(oldest);
      }
    }

    _eventsController.add(event);

    switch (event.normalizedType) {
      case 'SESSIONREVOKED':
      case 'SESSION_REVOKED':
        _session.handleTerminalUnauthorized(
          code: 'SESSION_REVOKED',
          requiresDeviceOtp: false,
        );
      case 'DEVICEUNTRUSTED':
      case 'DEVICE_UNTRUSTED':
      case 'DEVICEREVOKED':
      case 'DEVICE_REVOKED':
        _session.handleTerminalUnauthorized(
          code: 'DEVICE_UNTRUSTED',
          requiresDeviceOtp: true,
        );
      case 'ACCOUNTSTATECHANGED':
      case 'ACCOUNT_STATE_CHANGED':
      case 'VERIFICATIONSTATUSCHANGED':
      case 'VERIFICATION_STATUS_CHANGED':
        unawaited(_session.syncCurrentUserProfile());
      case 'PRIMARYDEVICECHANGED':
      case 'PRIMARY_DEVICE_CHANGED':
      default:
        break;
    }
  }

  Future<void> dispose() async {
    _disposed = true;
    await stop();
    await _eventsController.close();
  }
}
