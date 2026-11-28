/// Base typed exception for Hamoola Network operations
class ApiException implements Exception {
  final int statusCode;
  final String code;
  final String message;
  final List<String>? errors;

  const ApiException({
    required this.statusCode,
    required this.code,
    required this.message,
    this.errors,
  });

  @override
  String toString() => 'ApiException [$statusCode] $code: $message ${errors != null ? "($errors)" : ""}';
}

/// 400 Bad Request
class BadRequestException extends ApiException {
  const BadRequestException({
    super.code = 'BadRequest',
    required super.message,
    super.errors,
  }) : super(statusCode: 400);
}

/// 401 Unauthorized
class UnauthorizedException extends ApiException {
  const UnauthorizedException({
    super.code = 'Unauthorized',
    super.message = 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.',
    super.errors,
  }) : super(statusCode: 401);
}

/// 401 Session Eviction (Terminated by new login, Revoked by admin, Expired)
class SessionEvictionException extends UnauthorizedException {
  final String errorCode;
  final String reason;
  final String? replacementDeviceName;
  final DateTime? replacedAtUtc;

  const SessionEvictionException({
    required this.errorCode,
    required this.reason,
    required super.message,
    this.replacementDeviceName,
    this.replacedAtUtc,
    super.errors,
  }) : super(code: errorCode);

  bool get isTerminatedByNewLogin => errorCode == 'SESSION_TERMINATED_BY_NEW_LOGIN';
  bool get isRevokedByAdmin => errorCode == 'SESSION_REVOKED_BY_ADMIN';
  bool get isExpired => errorCode == 'SESSION_EXPIRED';
}

/// 403 Forbidden
class ForbiddenException extends ApiException {
  const ForbiddenException({
    super.code = 'Forbidden',
    super.message = 'ليس لديك الصلاحية لتنفيذ هذا الإجراء.',
    super.errors,
  }) : super(statusCode: 403);
}

/// 404 Not Found
class NotFoundException extends ApiException {
  const NotFoundException({
    super.code = 'NotFound',
    super.message = 'العنصر المطلوب غير موجود.',
    super.errors,
  }) : super(statusCode: 404);
}

/// 409 Conflict
class ConflictException extends ApiException {
  const ConflictException({
    super.code = 'Conflict',
    required super.message,
    super.errors,
  }) : super(statusCode: 409);
}

/// 422 Unprocessable Entity (Validation failure)
class ValidationException extends ApiException {
  const ValidationException({
    super.code = 'ValidationFailed',
    required super.message,
    super.errors,
  }) : super(statusCode: 422);
}

/// 429 Too Many Requests (Rate limit / Cooldown)
class RateLimitException extends ApiException {
  const RateLimitException({
    super.code = 'TooManyRequests',
    super.message = 'تم تجاوز عدد المحاولات المسموح بها، يرجى الانتظار قليلاً.',
    super.errors,
  }) : super(statusCode: 429);
}

/// 500 / 503 Internal Server Error or Service Unavailable
class ServerException extends ApiException {
  const ServerException({
    super.code = 'ServerError',
    super.message = 'حدث خطأ في الخادم، يرجى المحاولة لاحقاً.',
    super.errors,
  }) : super(statusCode: 500);
}

/// Network Connection / Socket Failure
class NetworkException extends ApiException {
  const NetworkException({
    super.code = 'NetworkError',
    super.message = 'تعذر الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت.',
    super.errors,
  }) : super(statusCode: 0);
}
