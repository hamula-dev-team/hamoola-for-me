import 'package:flutter/foundation.dart';

/// Lightweight sealed outcome type modeled after Flutter's official compass_app sample.
sealed class ApiResult<T> {
  const ApiResult();

  factory ApiResult.ok(T value) = Ok<T>;
  factory ApiResult.error(String message, {String? code, bool isNetworkError}) =
      Failure<T>;
}

final class Ok<T> extends ApiResult<T> {
  const Ok(this.value);
  final T value;
}

final class Failure<T> extends ApiResult<T> {
  const Failure(
    this.message, {
    this.code,
    this.isNetworkError = false,
  });

  final String message;
  final String? code;
  final bool isNetworkError;
}

typedef CommandAction0<T> = Future<ApiResult<T>> Function();
typedef CommandAction1<T, A> = Future<ApiResult<T>> Function(A);

/// Encapsulates async execution state and prevents duplicate concurrent taps (`compass_app`).
abstract class Command<T> extends ChangeNotifier {
  bool _running = false;
  ApiResult<T>? _result;

  bool get running => _running;
  ApiResult<T>? get result => _result;
  bool get error => _result is Failure<T>;
  bool get completed => _result is Ok<T>;

  void clearResult() {
    _result = null;
    notifyListeners();
  }

  @protected
  Future<ApiResult<T>?> executeInternal(CommandAction0<T> action) async {
    if (_running) return null;

    _running = true;
    _result = null;
    notifyListeners();

    try {
      _result = await action();
      return _result;
    } finally {
      _running = false;
      notifyListeners();
    }
  }
}

/// Zero-argument double-tap-guarded async command.
final class Command0<T> extends Command<T> {
  Command0(this._action);

  final CommandAction0<T> _action;

  Future<ApiResult<T>?> execute() => executeInternal(_action);
}

/// Single-argument double-tap-guarded async command.
final class Command1<T, A> extends Command<T> {
  Command1(this._action);

  final CommandAction1<T, A> _action;

  Future<ApiResult<T>?> execute(A argument) =>
      executeInternal(() => _action(argument));
}
