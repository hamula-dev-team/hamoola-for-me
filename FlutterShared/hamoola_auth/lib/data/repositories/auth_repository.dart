import 'package:flutter/foundation.dart';
import 'package:hamoola_core/network/api_client.dart';
import 'package:hamoola_core/network/api_constants.dart';
import 'package:hamoola_core/network/api_exceptions.dart';
import 'package:hamoola_core/storage/app_preferences.dart';
import 'package:hamoola_core/storage/secure_token_storage.dart';
import '../../domain/models/auth_user.dart';
import '../../domain/models/auth_simulation_store.dart';
import '../models/auth_dtos.dart';
import '../models/profile_dtos.dart';
import 'profile_repository.dart';

/// Repository managing user authentication, sessions, and token rotation with Hamoola.Identity.
class AuthRepository {
  static final AuthRepository instance = AuthRepository._internal();
  factory AuthRepository() => instance;

  AuthRepository._internal({
    ApiClient? apiClient,
    SecureTokenStorage? tokenStorage,
    ProfileRepository? profileRepository,
  })  : _apiClient = apiClient ?? ApiClient.instance,
        _tokenStorage = tokenStorage ?? SecureTokenStorage.instance,
        _profileRepository = profileRepository ?? ProfileRepository.instance;

  @visibleForTesting
  AuthRepository.forTesting({
    required ApiClient apiClient,
    required SecureTokenStorage tokenStorage,
    required ProfileRepository profileRepository,
  })  : _apiClient = apiClient,
        _tokenStorage = tokenStorage,
        _profileRepository = profileRepository;

  final ApiClient _apiClient;
  final SecureTokenStorage _tokenStorage;
  final ProfileRepository _profileRepository;

  /// Authenticates user credentials with real Identity API, persisting JWT tokens
  Future<AuthResult> login({
    required String phone,
    required String password,
    String? role,
    bool enableBiometrics = false,
  }) async {
    try {
      final deviceId = await _tokenStorage.getOrCreateDeviceId();
      final deviceName = await _tokenStorage.getDeviceName();
      final platform = _tokenStorage.getPlatformName();
      final deviceSecretToken = await _tokenStorage.getDeviceSecretToken();

      final response = await _apiClient.post(
        ApiConstants.identityLogin,
        body: {
          'phoneNumber': phone.trim(),
          'password': password,
          'deviceId': deviceId,
          'deviceName': deviceName,
          'platform': platform,
          if (deviceSecretToken != null && deviceSecretToken.isNotEmpty)
            'deviceSecretToken': deviceSecretToken,
        },
        requiresAuth: false,
      );

      if (response is Map<String, dynamic>) {
        final data = response['data'] is Map<String, dynamic>
            ? response['data'] as Map<String, dynamic>
            : response;

        if (data['requiresDeviceVerification'] == true) {
          final challengeId = data['challengeId']?.toString();
          if (challengeId != null && challengeId.isNotEmpty) {
            return AuthResult.deviceChallengeRequired(challengeId: challengeId);
          }
        }

        final tokens = TokenPairDto.fromJson(data);
        if (tokens.accessToken.isNotEmpty && tokens.refreshToken.isNotEmpty) {
          await _tokenStorage.saveAuthTokens(
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
            expiresAt: tokens.expiresAtUtc,
          );

          // Fetch UserManagement profile to determine role and verification state
          final profile = await _profileRepository.getMyProfile(forceRefresh: true);
          if (profile == null) {
            throw const ServerException(message: 'تعذر تحميل ملف الحساب من الخادم.');
          }
          await _activateProfile(profile, tokens: tokens, phone: phone);
          if (enableBiometrics) {
            await _tokenStorage.saveBiometricCredentials(
              phone: phone,
              password: password,
            );
          }
          return AuthResult.success(
            _toAuthUser(profile, phone: phone),
            deviceId: tokens.deviceId,
            isFirstDevice: tokens.isFirstDevice,
          );
        }
      }
      throw const ServerException(message: 'استجابة تسجيل الدخول من الخادم غير صالحة.');
    } catch (e) {
      await _tokenStorage.clearAuthSession();
      return AuthResult.failure(_errorMessage(e));
    }
  }

  /// Authenticates using credentials stored securely behind device biometrics.
  Future<AuthResult> loginWithBiometrics() async {
    final credentials = await _tokenStorage.getBiometricCredentials();
    if (credentials == null) {
      return const AuthResult.failure(
        'لم يتم تفعيل الدخول بالبصمة بعد. سجّل الدخول بكلمة المرور أولاً مع تفعيل خيار البصمة.',
      );
    }
    return login(
      phone: credentials.phone,
      password: credentials.password,
      enableBiometrics: true,
    );
  }

  Future<bool> hasBiometricCredentials() => _tokenStorage.hasBiometricCredentials();

  Future<void> saveBiometricCredentials({
    required String phone,
    required String password,
  }) =>
      _tokenStorage.saveBiometricCredentials(phone: phone, password: password);

  Future<void> disableBiometrics() => _tokenStorage.clearBiometricCredentials();

  /// Stage 1 of forgot-password flow: sends OTP to the registered phone number.
  Future<({String recoveryRequestId, DateTime? expiresAtUtc})>
      startPasswordRecovery({required String phoneNumber}) async {
    final response = await _apiClient.post(
      ApiConstants.identityPasswordRecoveryStart,
      body: {'phoneNumber': phoneNumber.trim()},
      requiresAuth: false,
    );
    final data = _unwrapDataMap(response);
    final requestId = data?['recoveryRequestId']?.toString() ?? '';
    if (requestId.isEmpty) {
      throw const ServerException(
        message: 'لم يتم استلام معرف طلب الاستعادة من الخادم.',
      );
    }
    final exp = DateTime.tryParse(data?['expiresAtUtc']?.toString() ?? '');
    return (recoveryRequestId: requestId, expiresAtUtc: exp);
  }

  /// Stage 2 of forgot-password flow: verifies recovery OTP and returns short-lived token.
  Future<({String recoveryToken, DateTime? expiresAtUtc})>
      verifyPasswordRecoveryOtp({
    required String recoveryRequestId,
    required String otp,
  }) async {
    final response = await _apiClient.post(
      ApiConstants.identityPasswordRecoveryVerify,
      body: {
        'recoveryRequestId': recoveryRequestId,
        'otp': otp.trim(),
      },
      requiresAuth: false,
    );
    final data = _unwrapDataMap(response);
    final token = data?['recoveryToken']?.toString() ?? '';
    if (token.isEmpty) {
      throw const ServerException(
        message: 'لم يتم استلام رمز استعادة كلمة المرور من الخادم.',
      );
    }
    final exp = DateTime.tryParse(data?['expiresAtUtc']?.toString() ?? '');
    return (recoveryToken: token, expiresAtUtc: exp);
  }

  /// Stage 3 of forgot-password flow: sets the new password via backend recovery token.
  Future<void> completePasswordRecovery({
    required String recoveryToken,
    required String newPassword,
    required String confirmNewPassword,
    String? phoneNumberForBiometricSync,
  }) async {
    await _apiClient.post(
      ApiConstants.identityPasswordRecoveryComplete,
      body: {
        'recoveryToken': recoveryToken,
        'newPassword': newPassword,
        'confirmNewPassword': confirmNewPassword,
      },
      requiresAuth: false,
    );
    if (phoneNumberForBiometricSync != null &&
        phoneNumberForBiometricSync.trim().isNotEmpty) {
      await _tokenStorage.updateBiometricPasswordIfMatching(
        phone: phoneNumberForBiometricSync,
        newPassword: newPassword,
      );
    }
  }

  /// Verifies a device OTP challenge
  Future<DeviceVerificationResult> verifyDeviceChallenge({
    required String challengeId,
    required String otp,
  }) async {
    try {
      final response = await _apiClient.post(
        ApiConstants.identityVerifyDeviceChallenge,
        body: {
          'challengeId': challengeId,
          'otp': otp.trim(),
        },
        requiresAuth: false,
      );

      if (response is Map<String, dynamic>) {
        final data = response['data'] is Map<String, dynamic>
            ? response['data'] as Map<String, dynamic>
            : response;
        final tokens = TokenPairDto.fromJson(data);

        if (tokens.accessToken.isNotEmpty && tokens.refreshToken.isNotEmpty) {
          await _tokenStorage.saveAuthTokens(
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
            expiresAt: tokens.expiresAtUtc,
          );
          final profile = await _profileRepository.getMyProfile(forceRefresh: true);
          if (profile == null) {
            throw const ServerException(message: 'تعذر تحميل ملف الحساب من الخادم.');
          }
          await _activateProfile(profile, tokens: tokens);

          return DeviceVerificationResult.success(
            deviceId: tokens.deviceId,
            isFirstDevice: tokens.isFirstDevice,
          );
        }
      }
      await _tokenStorage.clearAuthSession();
      return const DeviceVerificationResult.failure('استجابة التحقق من الجهاز غير صالحة.');
    } catch (e) {
      debugPrint('verifyDeviceChallenge error: $e');
      await _tokenStorage.clearAuthSession();
      return DeviceVerificationResult.failure(_errorMessage(e));
    }
  }

  /// Resends device OTP challenge
  Future<bool> resendDeviceChallenge({required String challengeId}) async {
    try {
      final response = await _apiClient.post(
        ApiConstants.identityResendDeviceChallenge,
        body: {'challengeId': challengeId},
        requiresAuth: false,
      );
      return response != null;
    } catch (e) {
      debugPrint('resendDeviceChallenge error: $e');
      return false;
    }
  }

  /// Explicitly sets device as primary (DEC-D1)
  Future<bool> setPrimaryDevice({required String deviceId}) async {
    try {
      final response = await _apiClient.post(
        ApiConstants.identitySetPrimaryDevice(deviceId),
        requiresAuth: true,
      );
      return response != null;
    } catch (e) {
      debugPrint('setPrimaryDevice error: $e');
      return false;
    }
  }

  /// Refreshes JWT token pair
  Future<bool> refreshToken() async {
    final refresh = await _tokenStorage.getRefreshToken();
    if (refresh == null || refresh.isEmpty) return false;

    try {
      final response = await _apiClient.post(
        ApiConstants.identityRefresh,
        body: {'refreshToken': refresh},
        requiresAuth: false,
      );

      if (response is Map<String, dynamic>) {
        final data = response['data'] is Map<String, dynamic>
            ? response['data'] as Map<String, dynamic>
            : response;
        final tokens = TokenPairDto.fromJson(data);
        await _tokenStorage.saveAuthTokens(
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresAt: tokens.expiresAtUtc,
        );
        return true;
      }
      return false;
    } catch (e) {
      debugPrint('refreshToken error: $e');
      return false;
    }
  }

  /// Restores session from secure storage on app launch
  Future<UserProfileViewDto?> restoreSession() async {
    final hasSession = await _tokenStorage.hasValidSession();
    if (!hasSession) return null;

    try {
      final profile = await _profileRepository.getMyProfile(forceRefresh: true);
      if (profile != null) {
        await _tokenStorage.saveUserId(profile.userId);
        AppPreferences.instance.setAuthenticatedRole(profile.authRole);
        AuthSimulationStore.instance.setCurrentUser(_toAuthUser(profile));
      }
      return profile;
    } catch (e) {
      debugPrint('restoreSession error: $e');
      return null;
    }
  }

  /// Logs out user, revoking server session and clearing tokens
  Future<void> logout() async {
    try {
      await _apiClient.post(ApiConstants.identityLogout);
    } catch (e) {
      debugPrint('logout backend call warning: $e');
    } finally {
      await _tokenStorage.clearAll();
      _profileRepository.clearCache();
      AuthSimulationStore.instance.logout();
      await AppPreferences.instance.clearUserSession();
    }
  }

  Future<void> _activateProfile(
    UserProfileViewDto profile, {
    required TokenPairDto tokens,
    String? phone,
  }) async {
    await _tokenStorage.saveAuthTokens(
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAtUtc,
      userId: profile.userId,
    );
    if (tokens.deviceSecretToken?.isNotEmpty == true) {
      await _tokenStorage.saveDeviceSecretToken(tokens.deviceSecretToken!);
    }
    AppPreferences.instance.setAuthenticatedRole(profile.authRole);
    AuthSimulationStore.instance.setCurrentUser(
      _toAuthUser(profile, phone: phone),
    );
  }

  void syncStoreFromProfile(UserProfileViewDto profile, {String? phone}) {
    final existingPhone = phone ?? AuthSimulationStore.instance.currentUser?.phone;
    AuthSimulationStore.instance.setCurrentUser(
      _toAuthUser(profile, phone: existingPhone),
    );
  }

  Map<String, dynamic>? _unwrapDataMap(dynamic response) {
    if (response is Map<String, dynamic>) {
      if (response['data'] is Map<String, dynamic>) {
        return response['data'] as Map<String, dynamic>;
      }
      return response;
    }
    return null;
  }

  AuthUser _toAuthUser(UserProfileViewDto profile, {String? phone}) {
    final verification = profile.verification;
    final status = verification.isApproved
        ? AccountVerificationStatus.verified
        : (verification.isSubmitted
              ? AccountVerificationStatus.pendingReview
              : AccountVerificationStatus.unverified);
    final idData = profile.identityData;
    final clientIdentity = idData != null
        ? ClientIdentityData(
            fullName: idData.fullName ?? profile.fullName,
            nationality: idData.nationality ?? 'اليمن',
            idType: idData.documentType == 'Passport' ? 'جواز سفر' : 'بطاقة شخصية',
            idNumber: idData.documentNumber ?? '',
            issuePlace: idData.issuingAuthority ?? '',
            issueDate: idData.issueDate ?? '',
            expiryDate: idData.expiryDate,
            birthPlace: idData.birthPlace ?? '',
            birthDate: idData.birthDate ?? '',
            submittedAt: verification.submittedAtUtc ?? profile.updatedAtUtc,
          )
        : null;
    final effectiveName = (idData?.fullName?.trim().isNotEmpty == true)
        ? idData!.fullName!.trim()
        : profile.fullName;
    final accountTypeLabel = switch (profile.authRole) {
      AuthUserRole.client => 'حساب شخصي',
      AuthUserRole.merchant => 'حساب تجاري',
      AuthUserRole.driver => 'حساب سائق',
    };
    return AuthUser(
      id: profile.userId,
      name: effectiveName,
      phone: phone ?? '',
      password: '',
      role: profile.authRole,
      accountType: accountTypeLabel,
      verificationStatus: status,
      isPhoneVerified: true,
      createdAt: profile.createdAtUtc,
      identityData: clientIdentity,
    );
  }

  String _errorMessage(Object error) => error is ApiException
      ? error.message
      : 'تعذر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة.';
}
