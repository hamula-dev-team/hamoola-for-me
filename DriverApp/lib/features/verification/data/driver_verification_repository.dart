import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:driver_app/core/config/app_api_config.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:http/http.dart' as http;

sealed class DriverApiResult<T> {
  const DriverApiResult();
}

final class DriverApiOk<T> extends DriverApiResult<T> {
  const DriverApiOk(this.value);
  final T value;
}

final class DriverApiFailure<T> extends DriverApiResult<T> {
  const DriverApiFailure(
    this.message, {
    this.code,
    this.retryAfterSeconds,
  });
  final String message;
  final String? code;
  final int? retryAfterSeconds;
}

abstract interface class DriverVerificationRepository {
  Future<DriverApiResult<List<DriverNationalityItem>>> fetchNationalities();
  Future<DriverApiResult<DriverVerificationState>> fetchMyDriverVerification();
  Future<DriverApiResult<Uint8List>> fetchDocumentBytes(
    String downloadUrlOrAttachmentId,
  );
  Future<DriverApiResult<DriverVerificationState>> submitDriverVerification({
    required String driverType,
    required String licenseNumber,
    required String licenseCategory,
    required String licenseExpiryDate,
    String? firstName,
    String? secondName,
    String? thirdName,
    String? lastName,
    String? nationalityCode,
    String? idNumber,
    String? idIssuingAuthority,
    String? idIssueDate,
    String? idExpiryDate,
    String? placeOfBirth,
    String? dateOfBirth,
    required Map<DriverPhotoSlot, CapturedDriverDocument> documents,
  });
}

class HttpDriverVerificationRepository implements DriverVerificationRepository {
  const HttpDriverVerificationRepository({required this.httpClient});

  final AuthHttpClient httpClient;

  @override
  Future<DriverApiResult<List<DriverNationalityItem>>>
      fetchNationalities() async {
    return _safeCall(() async {
      final response = await httpClient.get(AppApiConfig.nationalitiesUri());
      return _decode(response, (data) {
        if (data is! List) return const <DriverNationalityItem>[];
        return data
            .whereType<Map<String, dynamic>>()
            .map(DriverNationalityItem.fromJson)
            .where((item) => item.code.isNotEmpty)
            .toList();
      });
    });
  }

  @override
  Future<DriverApiResult<DriverVerificationState>>
      fetchMyDriverVerification() async {
    return _safeCall(() async {
      final response = await httpClient.get(
        AppApiConfig.verificationDriverMeUri(),
      );
      return _decode(response, (data) {
        if (data is! Map<String, dynamic>) {
          return const DriverVerificationState(status: 'NOT_SUBMITTED');
        }
        return DriverVerificationState.fromJson(data);
      });
    });
  }

  @override
  Future<DriverApiResult<Uint8List>> fetchDocumentBytes(
    String downloadUrlOrAttachmentId,
  ) async {
    return _safeCall(() async {
      final trimmed = downloadUrlOrAttachmentId.trim();
      if (trimmed.isEmpty) {
        return const DriverApiFailure<Uint8List>('', code: 'http.400');
      }
      final uri = trimmed.contains('/')
          ? AppApiConfig.resolveUri(trimmed)
          : AppApiConfig.verificationDocumentStreamUri(trimmed);
      final response = await httpClient.getBytes(uri);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return DriverApiOk<Uint8List>(response.bodyBytes);
      }
      if (response.statusCode == 429) {
        final retryAfter = parseRetryAfterSeconds(response.headers);
        return DriverApiFailure<Uint8List>(
          resolveRateLimitMessage(
            languageCode: httpClient.languageCode,
            retryAfterSeconds: retryAfter,
          ),
          code: 'http.429',
          retryAfterSeconds: retryAfter,
        );
      }
      return DriverApiFailure<Uint8List>(
        '',
        code: 'http.${response.statusCode}',
      );
    });
  }

  @override
  Future<DriverApiResult<DriverVerificationState>> submitDriverVerification({
    required String driverType,
    required String licenseNumber,
    required String licenseCategory,
    required String licenseExpiryDate,
    String? firstName,
    String? secondName,
    String? thirdName,
    String? lastName,
    String? nationalityCode,
    String? idNumber,
    String? idIssuingAuthority,
    String? idIssueDate,
    String? idExpiryDate,
    String? placeOfBirth,
    String? dateOfBirth,
    required Map<DriverPhotoSlot, CapturedDriverDocument> documents,
  }) async {
    return _safeCall(() async {
      final streamed = await httpClient.sendMultipart(() {
        final req = http.MultipartRequest(
          'POST',
          AppApiConfig.verificationDriverSubmitUri(),
        );
        req.fields['driverType'] = driverType;
        req.fields['licenseNumber'] = licenseNumber;
        req.fields['licenseCategory'] = licenseCategory;
        req.fields['licenseExpiryDate'] = licenseExpiryDate;
        void setOpt(String k, String? v) {
          if (v != null && v.trim().isNotEmpty) req.fields[k] = v.trim();
        }
        setOpt('firstName', firstName);
        setOpt('secondName', secondName);
        setOpt('thirdName', thirdName);
        setOpt('lastName', lastName);
        setOpt('nationalityCode', nationalityCode);
        setOpt('idNumber', idNumber);
        setOpt('idIssuingAuthority', idIssuingAuthority);
        setOpt('idIssueDate', idIssueDate);
        setOpt('idExpiryDate', idExpiryDate);
        setOpt('placeOfBirth', placeOfBirth);
        setOpt('dateOfBirth', dateOfBirth);

        for (final entry in documents.entries) {
          final doc = entry.value;
          req.files.add(
            http.MultipartFile.fromBytes(
              entry.key.formFieldName,
              doc.bytes,
              filename: doc.fileName,
              contentType: http.MediaType.parse(doc.mimeType),
            ),
          );
        }
        return req;
      });

      final response = await http.Response.fromStream(streamed);
      return _decode(response, (data) {
        if (data is! Map<String, dynamic>) {
          return const DriverVerificationState(status: 'SUBMITTED');
        }
        return DriverVerificationState.fromJson(data);
      });
    });
  }

  Future<DriverApiResult<T>> _safeCall<T>(
    Future<DriverApiResult<T>> Function() fn,
  ) async {
    try {
      return await fn();
    } on SessionReauthRequiredException {
      return DriverApiFailure<T>('', code: 'reauth.required');
    } on SecurityBlockException catch (e) {
      return DriverApiFailure<T>(e.message, code: 'http.403');
    } on TransientNetworkException {
      return DriverApiFailure<T>('', code: 'errors.network.offline');
    } on TimeoutException {
      return DriverApiFailure<T>('', code: 'errors.network.timeout');
    } on SocketException {
      return DriverApiFailure<T>('', code: 'errors.network.offline');
    } on http.ClientException {
      return DriverApiFailure<T>('', code: 'errors.network.offline');
    } catch (_) {
      return DriverApiFailure<T>('', code: 'errors.unknown');
    }
  }

  DriverApiResult<T> _decode<T>(
    http.Response response,
    T Function(dynamic data) parser,
  ) {
    final statusCode = response.statusCode;
    final body = response.body;
    final ok = statusCode >= 200 && statusCode < 300;
    String? decodedCode;
    String? decodedMessage;
    try {
      final decoded = body.trim().isEmpty ? null : jsonDecode(body);
      if (decoded is Map<String, dynamic>) {
        if (ok && decoded['success'] != false) {
          return DriverApiOk<T>(parser(decoded['data']));
        }
        decodedCode = decoded['code']?.toString();
        decodedMessage = decoded['message']?.toString();
      }
    } catch (_) {
      // Fallback below.
    }
    if (statusCode == 429) {
      final retryAfter = parseRetryAfterSeconds(response.headers);
      return DriverApiFailure<T>(
        resolveRateLimitMessage(
          languageCode: httpClient.languageCode,
          retryAfterSeconds: retryAfter,
        ),
        code: decodedCode ?? 'http.429',
        retryAfterSeconds: retryAfter,
      );
    }
    return DriverApiFailure<T>(
      decodedMessage ?? '',
      code: decodedCode ?? 'http.$statusCode',
    );
  }
}
