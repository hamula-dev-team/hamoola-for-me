import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../storage/secure_token_storage.dart';
import 'api_constants.dart';
import 'api_exceptions.dart';
import 'session_eviction_notifier.dart';

/// Central HTTP Client for Hamoola Mobile Platform.
/// Handles headers, automatic token injection, multipart uploads, error parsing, and session refresh.
class ApiClient {
  static final ApiClient instance = ApiClient._internal();
  factory ApiClient() => instance;

  ApiClient._internal({
    http.Client? client,
    SecureTokenStorage? tokenStorage,
  })  : _client = client ?? http.Client(),
        _tokenStorage = tokenStorage ?? SecureTokenStorage.instance;

  @visibleForTesting
  ApiClient.forTesting({
    required http.Client client,
    SecureTokenStorage? tokenStorage,
  })  : _client = client,
        _tokenStorage = tokenStorage ?? SecureTokenStorage.instance;

  final http.Client _client;
  final SecureTokenStorage _tokenStorage;
  bool _isRefreshing = false;

  Uri _resolveUri(String path, [Map<String, dynamic>? queryParameters]) {
    final base = ApiConstants.baseUrl.endsWith('/')
        ? ApiConstants.baseUrl.substring(0, ApiConstants.baseUrl.length - 1)
        : ApiConstants.baseUrl;
    final cleanPath = path.startsWith('/') ? path : '/$path';
    return Uri.parse('$base$cleanPath').replace(
      queryParameters: queryParameters?.map(
        (key, value) => MapEntry(key, value?.toString()),
      ),
    );
  }

  Future<Map<String, String>> _buildHeaders({
    Map<String, String>? extraHeaders,
    bool requiresAuth = true,
    String? registrationToken,
  }) async {
    final headers = <String, String>{
      ApiConstants.headerAccept: ApiConstants.contentTypeJson,
      ApiConstants.headerContentType: ApiConstants.contentTypeJson,
      ApiConstants.headerClientChannel: ApiConstants.clientChannelMobile,
    };

    if (registrationToken != null && registrationToken.isNotEmpty) {
      headers[ApiConstants.headerRegistrationAccessToken] = registrationToken;
    } else {
      final regToken = await _tokenStorage.getRegistrationAccessToken();
      if (regToken != null && regToken.isNotEmpty) {
        headers[ApiConstants.headerRegistrationAccessToken] = regToken;
      }
    }

    if (requiresAuth) {
      final accessToken = await _tokenStorage.getAccessToken();
      if (accessToken != null && accessToken.isNotEmpty) {
        headers[ApiConstants.headerAuthorization] = 'Bearer $accessToken';
      }
    }

    try {
      final deviceId = await _tokenStorage.getOrCreateDeviceId();
      headers[ApiConstants.headerDeviceId] = deviceId;
      headers[ApiConstants.headerDevicePlatform] = _tokenStorage.getPlatformName();
      final deviceName = await _tokenStorage.getDeviceName();
      headers[ApiConstants.headerDeviceName] = deviceName;

      final deviceToken = await _tokenStorage.getDeviceSecretToken();
      if (deviceToken != null && deviceToken.isNotEmpty) {
        headers[ApiConstants.headerDeviceToken] = deviceToken;
      }
    } catch (e) {
      debugPrint('Device headers injection error: $e');
    }

    if (extraHeaders != null) {
      headers.addAll(extraHeaders);
    }

    return headers;
  }

  /// Sends a GET request
  Future<dynamic> get(
    String path, {
    Map<String, dynamic>? queryParameters,
    Map<String, String>? headers,
    bool requiresAuth = true,
    String? registrationToken,
  }) async {
    return _sendWithRetry(() async {
      final uri = _resolveUri(path, queryParameters);
      final finalHeaders = await _buildHeaders(
        extraHeaders: headers,
        requiresAuth: requiresAuth,
        registrationToken: registrationToken,
      );
      final response = await _client.get(uri, headers: finalHeaders);
      return _processResponse(response);
    }, requiresAuth: requiresAuth);
  }

  /// Downloads a private binary response while preserving the same auth refresh
  /// and session eviction behavior as JSON requests.
  Future<http.Response> getBytes(
    String path, {
    Map<String, dynamic>? queryParameters,
    Map<String, String>? headers,
    bool requiresAuth = true,
  }) async {
    return _sendWithRetry(() async {
      final uri = _resolveUri(path, queryParameters);
      final finalHeaders = await _buildHeaders(
        extraHeaders: headers,
        requiresAuth: requiresAuth,
      );
      final response = await _client.get(uri, headers: finalHeaders);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return response;
      }
      _processResponse(response);
      return response;
    }, requiresAuth: requiresAuth);
  }

  /// Sends a POST request
  Future<dynamic> post(
    String path, {
    Object? body,
    Map<String, dynamic>? queryParameters,
    Map<String, String>? headers,
    bool requiresAuth = true,
    String? registrationToken,
  }) async {
    return _sendWithRetry(() async {
      final uri = _resolveUri(path, queryParameters);
      final finalHeaders = await _buildHeaders(
        extraHeaders: headers,
        requiresAuth: requiresAuth,
        registrationToken: registrationToken,
      );
      final encodedBody = body is String ? body : (body != null ? jsonEncode(body) : null);
      final response = await _client.post(uri, headers: finalHeaders, body: encodedBody);
      return _processResponse(response);
    }, requiresAuth: requiresAuth);
  }

  /// Sends a PUT request
  Future<dynamic> put(
    String path, {
    Object? body,
    Map<String, dynamic>? queryParameters,
    Map<String, String>? headers,
    bool requiresAuth = true,
    String? registrationToken,
  }) async {
    return _sendWithRetry(() async {
      final uri = _resolveUri(path, queryParameters);
      final finalHeaders = await _buildHeaders(
        extraHeaders: headers,
        requiresAuth: requiresAuth,
        registrationToken: registrationToken,
      );
      final encodedBody = body is String ? body : (body != null ? jsonEncode(body) : null);
      final response = await _client.put(uri, headers: finalHeaders, body: encodedBody);
      return _processResponse(response);
    }, requiresAuth: requiresAuth);
  }

  /// Sends a DELETE request
  Future<dynamic> delete(
    String path, {
    Map<String, dynamic>? queryParameters,
    Map<String, String>? headers,
    bool requiresAuth = true,
    String? registrationToken,
  }) async {
    return _sendWithRetry(() async {
      final uri = _resolveUri(path, queryParameters);
      final finalHeaders = await _buildHeaders(
        extraHeaders: headers,
        requiresAuth: requiresAuth,
        registrationToken: registrationToken,
      );
      final response = await _client.delete(uri, headers: finalHeaders);
      return _processResponse(response);
    }, requiresAuth: requiresAuth);
  }

  /// Uploads binary file via Multipart/form-data (supports POST and PUT)
  Future<dynamic> uploadMultipart(
    String path, {
    String method = 'POST',
    required String fileField,
    required List<int> fileBytes,
    required String fileName,
    String? contentType,
    Map<String, String>? fields,
    Map<String, String>? headers,
    bool requiresAuth = true,
    String? registrationToken,
  }) async {
    final normalizedMethod = method.toUpperCase();
    if (normalizedMethod != 'POST' && normalizedMethod != 'PUT') {
      throw ArgumentError.value(
        method,
        'method',
        'Multipart upload supports only POST and PUT.',
      );
    }

    return _sendWithRetry(() async {
      final uri = _resolveUri(path);
      final request = http.MultipartRequest(normalizedMethod, uri);

      final authHeaders = await _buildHeaders(
        extraHeaders: headers,
        requiresAuth: requiresAuth,
        registrationToken: registrationToken,
      );
      // Remove content-type as MultipartRequest sets its own with boundary
      authHeaders.remove(ApiConstants.headerContentType);
      request.headers.addAll(authHeaders);

      if (fields != null) {
        request.fields.addAll(fields);
      }

      final parsedContentType = (contentType != null && contentType.trim().isNotEmpty)
          ? http.MediaType.parse(contentType.trim())
          : null;

      request.files.add(
        http.MultipartFile.fromBytes(
          fileField,
          fileBytes,
          filename: fileName,
          contentType: parsedContentType,
        ),
      );

      final streamedResponse = await _client.send(request);
      final response = await http.Response.fromStream(streamedResponse);
      return _processResponse(response);
    }, requiresAuth: requiresAuth);
  }

  /// Wraps requests with automatic 401 token refresh retry
  Future<T> _sendWithRetry<T>(Future<T> Function() action, {required bool requiresAuth}) async {
    try {
      return await action();
    } on SessionEvictionException catch (e) {
      await _tokenStorage.clearAuthSession();
      SessionEvictionNotifier.instance.notifyEviction(e);
      rethrow;
    } on UnauthorizedException {
      if (!requiresAuth || _isRefreshing) rethrow;

      final refreshed = await _attemptTokenRefresh();
      if (refreshed) {
        return await action();
      } else {
        await _tokenStorage.clearAuthSession();
        rethrow;
      }
    } on http.ClientException catch (e) {
      throw NetworkException(message: 'خطأ في اتصال الشبكة: ${e.message}');
    } catch (e) {
      if (e is ApiException) rethrow;
      throw NetworkException(message: 'حدث خطأ غير متوقع أثناء الاتصال: $e');
    }
  }

  /// Attempts to refresh the JWT Access Token using the stored Refresh Token
  Future<bool> _attemptTokenRefresh() async {
    final refreshToken = await _tokenStorage.getRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) return false;

    _isRefreshing = true;
    try {
      final uri = _resolveUri(ApiConstants.identityRefresh);
      final response = await _client.post(
        uri,
        headers: {
          ApiConstants.headerAccept: ApiConstants.contentTypeJson,
          ApiConstants.headerContentType: ApiConstants.contentTypeJson,
          ApiConstants.headerClientChannel: ApiConstants.clientChannelMobile,
        },
        body: jsonEncode({'refreshToken': refreshToken}),
      );

      if (response.statusCode >= 200 && response.statusCode < 300) {
        final body = jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>;
        final data = body['data'] as Map<String, dynamic>?;
        if (data != null && data['accessToken'] != null) {
          final newAccess = data['accessToken'] as String;
          final newRefresh = data['refreshToken'] as String? ?? refreshToken;
          final expStr = data['expiresAtUtc'] as String?;
          final exp = expStr != null ? DateTime.tryParse(expStr) : null;

          await _tokenStorage.saveAuthTokens(
            accessToken: newAccess,
            refreshToken: newRefresh,
            expiresAt: exp,
          );
          return true;
        }
      } else if (response.statusCode == 401) {
        try {
          final body = jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>?;
          final data = body?['data'] as Map<String, dynamic>?;
          final errCode = data?['errorCode']?.toString() ??
              (body?['errors'] is List && (body!['errors'] as List).isNotEmpty ? body['errors'][0].toString() : null);

          if (errCode == 'SESSION_TERMINATED_BY_NEW_LOGIN' ||
              errCode == 'SESSION_REVOKED_BY_ADMIN' ||
              errCode == 'SESSION_EXPIRED') {
            final reason = data?['reason']?.toString() ?? errCode!;
            final replacementDevice = data?['replacementDeviceName']?.toString();
            final replacedAtStr = data?['replacedAtUtc']?.toString();
            final replacedAt = replacedAtStr != null ? DateTime.tryParse(replacedAtStr) : null;
            final message = body?['message']?.toString() ?? 'تم إنهاء الجلسة.';

            final eviction = SessionEvictionException(
              errorCode: errCode!,
              reason: reason,
              message: message,
              replacementDeviceName: replacementDevice,
              replacedAtUtc: replacedAt,
            );
            await _tokenStorage.clearAuthSession();
            SessionEvictionNotifier.instance.notifyEviction(eviction);
          }
        } catch (_) {}
      }
      return false;
    } catch (e) {
      debugPrint('Token refresh failed: $e');
      return false;
    } finally {
      _isRefreshing = false;
    }
  }

  /// Processes raw HTTP responses into parsed JSON or throws typed ApiExceptions
  dynamic _processResponse(http.Response response) {
    final statusCode = response.statusCode;

    // 204 No Content
    if (statusCode == 204) return null;

    dynamic jsonBody;
    try {
      if (response.body.isNotEmpty) {
        jsonBody = jsonDecode(utf8.decode(response.bodyBytes));
      }
    } catch (_) {
      jsonBody = response.body;
    }

    if (statusCode >= 200 && statusCode < 300) {
      return jsonBody;
    }

    String code = 'UnknownError';
    String message = 'حدث خطأ أثناء معالجة الطلب ($statusCode)';
    List<String>? errors;

    if (jsonBody is Map<String, dynamic>) {
      if (jsonBody['errors'] is List) {
        errors = (jsonBody['errors'] as List).map((e) => e.toString()).toList();
      }
      final rawCode = jsonBody['code']?.toString() ??
          jsonBody['lastErrorCode']?.toString() ??
          jsonBody['errorCode']?.toString() ??
          (errors != null && errors.isNotEmpty ? errors.first : null);
      code = (rawCode != null && rawCode.trim().isNotEmpty)
          ? rawCode.trim()
          : 'Error_$statusCode';
      message = jsonBody['message']?.toString() ??
          jsonBody['lastErrorMessage']?.toString() ??
          message;
    }

    switch (statusCode) {
      case 400:
        throw BadRequestException(code: code, message: message, errors: errors);
      case 401:
        if (jsonBody is Map<String, dynamic>) {
          final data = jsonBody['data'] as Map<String, dynamic>?;
          final errCode = data?['errorCode']?.toString() ??
              (errors != null && errors.isNotEmpty ? errors.first : null) ??
              code;

          if (errCode == 'SESSION_TERMINATED_BY_NEW_LOGIN' ||
              errCode == 'SESSION_REVOKED_BY_ADMIN' ||
              errCode == 'SESSION_EXPIRED' ||
              errCode == 'SESSION_REVOKED') {
            final reason = data?['reason']?.toString() ?? errCode;
            final replacementDevice = data?['replacementDeviceName']?.toString();
            final replacedAtStr = data?['replacedAtUtc']?.toString();
            final replacedAt = replacedAtStr != null ? DateTime.tryParse(replacedAtStr) : null;

            throw SessionEvictionException(
              errorCode: errCode,
              reason: reason,
              message: message,
              replacementDeviceName: replacementDevice,
              replacedAtUtc: replacedAt,
              errors: errors,
            );
          }
        }
        throw UnauthorizedException(code: code, message: message, errors: errors);
      case 403:
        throw ForbiddenException(code: code, message: message, errors: errors);
      case 404:
        throw NotFoundException(code: code, message: message, errors: errors);
      case 409:
        throw ConflictException(code: code, message: message, errors: errors);
      case 413:
        throw ValidationException(code: 'PayloadTooLarge', message: 'حجم الملف يتجاوز الحد المسموح به.');
      case 422:
        throw ValidationException(code: code, message: message, errors: errors);
      case 429:
        throw RateLimitException(code: code, message: message, errors: errors);
      case 500:
      case 503:
      default:
        throw ServerException(code: code, message: message, errors: errors);
    }
  }
}
