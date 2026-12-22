import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/foundation.dart';

/// Abstraction over platform connectivity probes so unit/widget tests remain deterministic.
abstract interface class ConnectivityProbe {
  Stream<List<ConnectivityResult>> get onConnectivityChanged;
  Future<List<ConnectivityResult>> checkConnectivity();
}

/// Default production connectivity probe backed by connectivity_plus.
class ConnectivityPlusProbe implements ConnectivityProbe {
  ConnectivityPlusProbe([Connectivity? connectivity])
      : _connectivity = connectivity ?? Connectivity();

  final Connectivity _connectivity;

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged =>
      _connectivity.onConnectivityChanged;

  @override
  Future<List<ConnectivityResult>> checkConnectivity() =>
      _connectivity.checkConnectivity();
}

/// Debounced device connectivity state tracker resilient to iOS NWPathMonitor flicker
/// and Android background listener suspension on AppLifecycleState.resumed.
class ConnectivityService extends ChangeNotifier {
  ConnectivityService({
    ConnectivityProbe? probe,
    this.debounceDuration = const Duration(milliseconds: 500),
  }) : _probe = probe ?? ConnectivityPlusProbe();

  final ConnectivityProbe _probe;
  final Duration debounceDuration;

  StreamSubscription<List<ConnectivityResult>>? _subscription;
  Timer? _debounceTimer;
  bool _isOffline = false;
  bool _disposed = false;

  bool get isOffline => _isOffline;

  /// Starts listening to radio status changes and performs an initial check.
  Future<void> start() async {
    _subscription?.cancel();
    _subscription = _probe.onConnectivityChanged.listen(_scheduleUpdate);
    await refreshNow();
  }

  /// Immediately queries current radio state (called on launch and AppLifecycleState.resumed).
  Future<void> refreshNow() async {
    try {
      final results = await _probe.checkConnectivity();
      _applyConnectivity(results);
    } catch (_) {
      // Never lock the app if a platform probe throws transiently.
    }
  }

  void _scheduleUpdate(List<ConnectivityResult> results) {
    _debounceTimer?.cancel();
    if (debounceDuration == Duration.zero) {
      _applyConnectivity(results);
      return;
    }
    _debounceTimer = Timer(debounceDuration, () => _applyConnectivity(results));
  }

  void _applyConnectivity(List<ConnectivityResult> results) {
    if (_disposed) return;
    final nextOffline = results.isEmpty ||
        results.every((result) => result == ConnectivityResult.none);
    if (_isOffline == nextOffline) return;
    _isOffline = nextOffline;
    notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _debounceTimer?.cancel();
    _subscription?.cancel();
    super.dispose();
  }
}
