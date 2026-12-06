import 'package:flutter/foundation.dart';
import 'api_exceptions.dart';

/// Central notifier for session eviction events across Hamoola Mobile.
class SessionEvictionNotifier {
  static final SessionEvictionNotifier instance = SessionEvictionNotifier._internal();
  factory SessionEvictionNotifier() => instance;
  SessionEvictionNotifier._internal();

  final ValueNotifier<SessionEvictionException?> evictionNotifier = ValueNotifier(null);

  void notifyEviction(SessionEvictionException exception) {
    evictionNotifier.value = exception;
  }

  void clear() {
    evictionNotifier.value = null;
  }
}
