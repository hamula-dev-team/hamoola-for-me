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
  const DriverApiFailure(this.message, {this.code});
  final String message;
  final String? code;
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
      return _decode(response.statusCode, response.body, (data) {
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
      return _decode(response.statusCode, response.body, (data) {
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
      final Uri uri;
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        uri = Uri.parse(trimmed);
      } else if (trimmed.startsWith('/')) {
        uri = Uri.parse('${AppApiConfig.baseUrl}$trimmed');
      } else {
        uri = Uri.parse(
          '${AppApiConfig.baseUrl}/api/v1/verification/documents/$trimmed/stream',
        );
      }
      final response = await httpClient.getBytes(uri);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return DriverApiOk<Uint8List>(response.bodyBytes);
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
      return _decode(response.statusCode, response.body, (data) {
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
    int statusCode,
    String body,
    T Function(dynamic data) parser,
  ) {
    final ok = statusCode >= 200 && statusCode < 300;
    try {
      final decoded = body.trim().isEmpty ? null : jsonDecode(body);
      if (decoded is Map<String, dynamic>) {
        if (ok && decoded['success'] != false) {
          return DriverApiOk<T>(parser(decoded['data']));
        }
        return DriverApiFailure<T>(
          (decoded['message'] ?? '').toString(),
          code: decoded['code']?.toString() ?? 'http.$statusCode',
        );
      }
    } catch (_) {
      // Fallback below.
    }
    return DriverApiFailure<T>('', code: 'http.$statusCode');
  }
}
