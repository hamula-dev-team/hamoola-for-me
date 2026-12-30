import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import 'package:shipper_app/core/config/app_api_config.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';

/// Port for Arab nationalities catalog and personal identity KYC lifecycle APIs.
abstract interface class VerificationRepository {
  Future<ApiResult<List<NationalityCatalogItem>>> fetchNationalities({
    required String languageCode,
  });

  Future<ApiResult<PersonalIdVerificationState>> fetchMyPersonalIdVerification({
    required String languageCode,
  });

  Future<ApiResult<PersonalIdVerificationState>> submitPersonalIdVerification({
    required String firstName,
    required String secondName,
    required String thirdName,
    required String lastName,
    required String nationalityCode,
    required String idNumber,
    required String idIssuingAuthority,
    required String idIssueDate,
    required String idExpiryDate,
    required String placeOfBirth,
    required String dateOfBirth,
    required Map<IdentityPhotoSlot, CapturedIdentityPhoto> photos,
    required String languageCode,
  });

  Future<ApiResult<CompanyVerificationState>> fetchMyCompanyVerification({
    required String languageCode,
  });

  Future<ApiResult<CompanyVerificationState>> submitCompanyVerification({
    required String enterpriseName,
    required String commercialRegistrationNumber,
    required String crExpiryDate,
    required Map<CompanyPhotoSlot, CapturedCompanyDocument> documents,
    required String languageCode,
  });

  Future<ApiResult<Uint8List>> fetchDocumentBytes({
    required String attachmentIdOrUrl,
  });
}

/// Authenticated HTTP repository backed by Hamoola-Backend Verification & Identity APIs.
class HttpVerificationRepository implements VerificationRepository {
  const HttpVerificationRepository({required this.httpClient});

  final AuthHttpClient httpClient;

  @override
  Future<ApiResult<List<NationalityCatalogItem>>> fetchNationalities({
    required String languageCode,
  }) {
    return _executeSafely<List<NationalityCatalogItem>>(() async {
      final response = await httpClient.get(AppApiConfig.nationalitiesUri());
      return _decodeEnvelope<List<NationalityCatalogItem>>(
        statusCode: response.statusCode,
        body: response.body,
        parser: (data) {
          if (data is! List) return const <NationalityCatalogItem>[];
          return data
              .whereType<Map<String, dynamic>>()
              .map(NationalityCatalogItem.fromJson)
              .where((item) => item.code.isNotEmpty)
              .toList();
        },
      );
    });
  }

  @override
  Future<ApiResult<PersonalIdVerificationState>> fetchMyPersonalIdVerification({
    required String languageCode,
  }) {
    return _executeSafely<PersonalIdVerificationState>(() async {
      final response = await httpClient.get(
        AppApiConfig.verificationPersonalIdMeUri(),
      );
      return _decodeEnvelope<PersonalIdVerificationState>(
        statusCode: response.statusCode,
        body: response.body,
        parser: (data) {
          if (data is! Map<String, dynamic>) {
            return const PersonalIdVerificationState(status: 'NOT_SUBMITTED');
          }
          return PersonalIdVerificationState.fromJson(data);
        },
      );
    });
  }

  @override
  Future<ApiResult<PersonalIdVerificationState>> submitPersonalIdVerification({
    required String firstName,
    required String secondName,
    required String thirdName,
    required String lastName,
    required String nationalityCode,
    required String idNumber,
    required String idIssuingAuthority,
    required String idIssueDate,
    required String idExpiryDate,
    required String placeOfBirth,
    required String dateOfBirth,
    required Map<IdentityPhotoSlot, CapturedIdentityPhoto> photos,
    required String languageCode,
  }) {
    return _executeSafely<PersonalIdVerificationState>(() async {
      final streamed = await httpClient.sendMultipart(() {
        final req = http.MultipartRequest(
          'POST',
          AppApiConfig.verificationPersonalIdSubmitUri(),
        );
        req.fields['firstName'] = firstName;
        req.fields['secondName'] = secondName;
        req.fields['thirdName'] = thirdName;
        req.fields['lastName'] = lastName;
        req.fields['nationalityCode'] = nationalityCode;
        req.fields['idNumber'] = idNumber;
        req.fields['idIssuingAuthority'] = idIssuingAuthority;
        req.fields['idIssueDate'] = idIssueDate;
        req.fields['idExpiryDate'] = idExpiryDate;
        req.fields['placeOfBirth'] = placeOfBirth;
        req.fields['dateOfBirth'] = dateOfBirth;

        for (final entry in photos.entries) {
          final photo = entry.value;
          req.files.add(
            http.MultipartFile.fromBytes(
              entry.key.formFieldName,
              photo.bytes,
              filename: photo.fileName,
              contentType: http.MediaType.parse(photo.mimeType),
            ),
          );
        }
        return req;
      });

      final response = await http.Response.fromStream(streamed);
      return _decodeEnvelope<PersonalIdVerificationState>(
        statusCode: response.statusCode,
        body: response.body,
        parser: (data) {
          if (data is! Map<String, dynamic>) {
            return const PersonalIdVerificationState(status: 'SUBMITTED');
          }
          return PersonalIdVerificationState.fromJson(data);
        },
      );
    });
  }

  @override
  Future<ApiResult<CompanyVerificationState>> fetchMyCompanyVerification({
    required String languageCode,
  }) {
    return _executeSafely<CompanyVerificationState>(() async {
      final response = await httpClient.get(
        AppApiConfig.verificationCompanyMeUri(),
      );
      return _decodeEnvelope<CompanyVerificationState>(
        statusCode: response.statusCode,
        body: response.body,
        parser: (data) {
          if (data is! Map<String, dynamic>) {
            return const CompanyVerificationState(status: 'NOT_SUBMITTED');
          }
          return CompanyVerificationState.fromJson(data);
        },
      );
    });
  }

  @override
  Future<ApiResult<CompanyVerificationState>> submitCompanyVerification({
    required String enterpriseName,
    required String commercialRegistrationNumber,
    required String crExpiryDate,
    required Map<CompanyPhotoSlot, CapturedCompanyDocument> documents,
    required String languageCode,
  }) {
    return _executeSafely<CompanyVerificationState>(() async {
      final streamed = await httpClient.sendMultipart(() {
        final req = http.MultipartRequest(
          'POST',
          AppApiConfig.verificationCompanySubmitUri(),
        );
        req.fields['enterpriseName'] = enterpriseName;
        req.fields['commercialRegistrationNumber'] =
            commercialRegistrationNumber;
        req.fields['crExpiryDate'] = crExpiryDate;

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
      return _decodeEnvelope<CompanyVerificationState>(
        statusCode: response.statusCode,
        body: response.body,
        parser: (data) {
          if (data is! Map<String, dynamic>) {
            return const CompanyVerificationState(status: 'SUBMITTED');
          }
          return CompanyVerificationState.fromJson(data);
        },
      );
    });
  }

  @override
  Future<ApiResult<Uint8List>> fetchDocumentBytes({
    required String attachmentIdOrUrl,
  }) {
    return _executeSafely<Uint8List>(() async {
      final trimmed = attachmentIdOrUrl.trim();
      if (trimmed.isEmpty) {
        return Failure<Uint8List>('', code: 'http.404');
      }
      final uri = trimmed.contains('/')
          ? AppApiConfig.resolveUri(trimmed)
          : AppApiConfig.verificationDocumentStreamUri(trimmed);
      final response = await httpClient.get(uri);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return Ok<Uint8List>(response.bodyBytes);
      }
      return Failure<Uint8List>(
        extractApiMessage(response.body) ?? '',
        code: response.statusCode == 429
            ? 'http.429'
            : (extractApiErrorCode(response.body) ??
                'http.${response.statusCode}'),
      );
    });
  }

  Future<ApiResult<T>> _executeSafely<T>(
    Future<ApiResult<T>> Function() action,
  ) async {
    try {
      return await action();
    } on RevokeTokenException {
      return Failure<T>('', code: 'http.401');
    } on TransientNetworkException {
      return Failure<T>(
        '',
        code: 'errors.network.offline',
        isNetworkError: true,
      );
    } on TimeoutException {
      return Failure<T>(
        '',
        code: 'errors.network.timeout',
        isNetworkError: true,
      );
    } on SocketException {
      return Failure<T>(
        '',
        code: 'errors.network.offline',
        isNetworkError: true,
      );
    } on http.ClientException {
      return Failure<T>(
        '',
        code: 'errors.network.offline',
        isNetworkError: true,
      );
    }
  }

  ApiResult<T> _decodeEnvelope<T>({
    required int statusCode,
    required String body,
    required T Function(dynamic data) parser,
  }) {
    final isSuccessStatus = statusCode >= 200 && statusCode < 300;
    try {
      final decoded = body.trim().isEmpty ? null : jsonDecode(body);
      if (decoded is Map<String, dynamic>) {
        final successFlag = decoded['success'] as bool?;
        if (isSuccessStatus && successFlag != false) {
          return Ok<T>(parser(decoded['data']));
        }
        return Failure<T>(
          extractApiMessage(body) ?? '',
          code: statusCode == 429
              ? 'http.429'
              : (extractApiErrorCode(body) ?? 'http.$statusCode'),
        );
      }
    } catch (_) {
      // Fall through to status code failure below.
    }

    return Failure<T>(
      '',
      code: 'http.$statusCode',
    );
  }
}
