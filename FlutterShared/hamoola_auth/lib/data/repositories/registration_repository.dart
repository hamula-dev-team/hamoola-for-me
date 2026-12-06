import 'dart:math';

import 'package:flutter/foundation.dart';

import 'package:hamoola_core/network/api_client.dart';
import 'package:hamoola_core/network/api_constants.dart';
import 'package:hamoola_core/network/api_exceptions.dart';
import 'package:hamoola_core/storage/secure_token_storage.dart';
import 'package:hamoola_core/utils/password_policy.dart';
import '../../domain/models/auth_user.dart';
import '../models/registration_dtos.dart';

/// Coordinates the backend registration binding. Only its short lived token is
/// persisted; user credentials and OTP values are never kept by this repository.
class RegistrationRepository {
  static final RegistrationRepository instance = RegistrationRepository._internal();
  factory RegistrationRepository() => instance;

  RegistrationRepository._internal({
    ApiClient? apiClient,
    SecureTokenStorage? tokenStorage,
  })  : _apiClient = apiClient ?? ApiClient.instance,
        _tokenStorage = tokenStorage ?? SecureTokenStorage.instance;

  @visibleForTesting
  RegistrationRepository.forTesting({
    required ApiClient apiClient,
    required SecureTokenStorage tokenStorage,
  })  : _apiClient = apiClient,
        _tokenStorage = tokenStorage;

  final ApiClient _apiClient;
  final SecureTokenStorage _tokenStorage;

  String? _currentBindingId;
  String? _currentAccessToken;
  bool _otpVerified = false;

  String? get currentBindingId => _currentBindingId;

  Future<PhoneValidationDto> validatePhone(String phoneNumber) async {
    try {
      final response = await _apiClient.post(
        ApiConstants.registrationValidatePhone,
        body: {'phoneNumber': phoneNumber.trim()},
        requiresAuth: false,
      );
      final data = _dataObject(response);
      return PhoneValidationDto.fromJson(data);
    } on ConflictException {
      return const PhoneValidationDto(isValid: true, isAvailable: false);
    } on ValidationException {
      return const PhoneValidationDto(isValid: false, isAvailable: false);
    }
  }

  Future<StartRegistrationResultDto> startRegistration({
    required AuthUserRole role,
    required String fullName,
    required String phoneNumber,
    required bool termsAccepted,
    String termsVersion = ApiConstants.defaultTermsVersion,
    String? idempotencyKey,
  }) async {
    if (!termsAccepted) {
      throw const BadRequestException(message: 'يجب الموافقة على الشروط والأحكام.');
    }
    _otpVerified = false;

    final (accountType, requesterProfileType) = switch (role) {
      AuthUserRole.client => ('Customer', null),
      AuthUserRole.merchant => ('IndividualMerchant', null),
      AuthUserRole.driver => ('Driver', null),
    };

    final response = await _apiClient.post(
      ApiConstants.startRegistration,
      body: {
        'idempotencyKey': idempotencyKey ?? _newUuid(),
        'accountType': accountType,
        if (requesterProfileType != null)
          'requesterProfileType': requesterProfileType,
        'fullName': fullName.trim(),
        'phoneNumber': phoneNumber.trim(),
        'termsAccepted': true,
        'termsVersion': termsVersion,
      },
      requiresAuth: false,
    );
    final result = StartRegistrationResultDto.fromJson(_dataObject(response));
    if (result.registrationBindingId.isEmpty || result.registrationAccessToken.isEmpty) {
      throw const ServerException(message: 'استجابة بدء التسجيل من الخادم غير صالحة.');
    }

    _currentBindingId = result.registrationBindingId;
    _currentAccessToken = result.registrationAccessToken;
    await _tokenStorage.saveRegistrationSession(
      registrationBindingId: result.registrationBindingId,
      registrationAccessToken: result.registrationAccessToken,
    );
    return result;
  }

  Future<OtpVerificationResultDto> verifyOtp(String otp) async {
    final (bindingId, accessToken) = await _registrationSession();
    final response = await _apiClient.post(
      ApiConstants.verifyRegistrationOtp(bindingId),
      body: {'otp': otp.trim()},
      registrationToken: accessToken,
      requiresAuth: false,
    );
    final result = OtpVerificationResultDto.fromJson(_dataObject(response));
    if (result.registrationBindingId != bindingId || result.status != 'Verified') {
      throw const ValidationException(
        code: 'RegistrationOtpNotVerified',
        message: 'لم يتم تأكيد رمز التحقق من الخادم.',
      );
    }
    _otpVerified = true;
    return result;
  }

  Future<void> resendOtp() async {
    final (bindingId, accessToken) = await _registrationSession();
    await _apiClient.post(
      ApiConstants.resendRegistrationOtp(bindingId),
      registrationToken: accessToken,
      requiresAuth: false,
    );
  }

  Future<CompleteRegistrationResultDto> completeRegistration(String password) async {
    if (!_otpVerified) {
      throw const BadRequestException(
        code: 'RegistrationOtpRequired',
        message: 'تحقق من رقم الهاتف قبل إنشاء الحساب.',
      );
    }
    final (bindingId, accessToken) = await _registrationSession();
    final dynamic response;
    try {
      response = await _apiClient.post(
        ApiConstants.completeRegistration(bindingId),
        body: {'password': password},
        registrationToken: accessToken,
        requiresAuth: false,
      );
    } on ApiException catch (e) {
      final localized = PasswordPolicy.localizeBackendError(e);
      if (localized != null) {
        throw BadRequestException(
          code: e.code.isEmpty ? 'PasswordValidationError' : e.code,
          message: localized,
        );
      }
      rethrow;
    }
    final result = CompleteRegistrationResultDto.fromJson(_dataObject(response));
    if (result.registrationBindingId != bindingId || result.status != 'Completed') {
      throw const ServerException(message: 'لم يكتمل إنشاء الحساب. أعد المحاولة.');
    }

    _currentBindingId = null;
    _currentAccessToken = null;
    _otpVerified = false;
    await _tokenStorage.clearRegistrationSession();
    return result;
  }

  Future<(String, String?)> _registrationSession() async {
    final bindingId = _currentBindingId ?? await _tokenStorage.getRegistrationBindingId();
    final accessToken = _currentAccessToken ?? await _tokenStorage.getRegistrationAccessToken();
    if (bindingId == null || bindingId.isEmpty || accessToken == null || accessToken.isEmpty) {
      throw const BadRequestException(
        code: 'RegistrationSessionMissing',
        message: 'جلسة التسجيل غير موجودة أو منتهية، يرجى إعادة المحاولة.',
      );
    }
    _currentBindingId = bindingId;
    _currentAccessToken = accessToken;
    return (bindingId, accessToken);
  }

  Map<String, dynamic> _dataObject(dynamic response) {
    if (response is Map<String, dynamic>) {
      final data = response['data'];
      if (data is Map<String, dynamic>) return data;
      return response;
    }
    throw const ServerException(message: 'استجابة غير صالحة من خادم التسجيل.');
  }

  static String _newUuid() {
    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex = bytes.map((value) => value.toRadixString(16).padLeft(2, '0')).join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }
}
