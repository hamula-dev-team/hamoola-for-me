import 'package:material_ui/material_ui.dart';
import '../../../merchant/domain/models/merchant_profile.dart';
import '../../../../core/storage/app_preferences.dart';
import 'auth_user.dart';

/// Result wrapper for authentication operations
class AuthResult {
  final bool isSuccess;
  final AuthUser? user;
  final String? errorMessage;
  final bool isDeviceChallengeRequired;
  final String? challengeId;
  final String? deviceId;
  final bool isFirstDevice;

  const AuthResult.success(this.user, {this.deviceId, this.isFirstDevice = false})
      : isSuccess = true,
        errorMessage = null,
        isDeviceChallengeRequired = false,
        challengeId = null;

  const AuthResult.deviceChallengeRequired({required this.challengeId})
      : isSuccess = false,
        user = null,
        errorMessage = null,
        isDeviceChallengeRequired = true,
        deviceId = null,
        isFirstDevice = false;

  const AuthResult.failure(this.errorMessage)
      : isSuccess = false,
        user = null,
        isDeviceChallengeRequired = false,
        challengeId = null,
        deviceId = null,
        isFirstDevice = false;
}

class DeviceVerificationResult {
  final bool isSuccess;
  final String? deviceId;
  final bool isFirstDevice;
  final String? errorMessage;

  const DeviceVerificationResult.success({
    this.deviceId,
    this.isFirstDevice = false,
  })  : isSuccess = true,
        errorMessage = null;

  const DeviceVerificationResult.failure(this.errorMessage)
      : isSuccess = false,
        deviceId = null,
        isFirstDevice = false;
}

/// Legacy in-memory profile adapter for prototype-only screens.
/// Authentication and verification must use the backend repositories.
class AuthSimulationStore extends ChangeNotifier {
  static final AuthSimulationStore instance = AuthSimulationStore._internal();
  factory AuthSimulationStore() => instance;

  AuthSimulationStore._internal() : _users = <AuthUser>[];

  List<AuthUser> _users;
  AuthUser? _currentUser;
  AuthUser? _pendingRegistrationUser;

  List<AuthUser> get users => List.unmodifiable(_users);
  AuthUser? get currentUser => _currentUser;
  AuthUser? get pendingRegistrationUser => _pendingRegistrationUser;

  void resetToInitialState() {
    _users = <AuthUser>[];
    _currentUser = null;
    _pendingRegistrationUser = null;
    notifyListeners();
  }

  void registerUser(AuthUser user) {
    _users.removeWhere((u) => u.id == user.id);
    _users.add(user);
    _currentUser = user;
    AppPreferences.instance.saveUserSession(user.id);
    notifyListeners();
  }

  void setCurrentUser(AuthUser? user) {
    _currentUser = user;
    if (user != null) {
      AppPreferences.instance.saveUserSession(user.id);
    } else {
      AppPreferences.instance.clearUserSession();
    }
    notifyListeners();
  }

  /// Normalizes phone numbers for accurate, seamless comparison
  /// Strips formatting, international prefixes (+967, +966), and leading zeros
  static String normalizePhone(String input) {
    var p = input.replaceAll(RegExp(r'[\s\-\+\(\)]'), '');
    if (p.startsWith('967')) p = p.substring(3);
    if (p.startsWith('966')) p = p.substring(3);
    if (p.startsWith('0')) p = p.substring(1);
    return p;
  }

  /// Checks if a phone number is already registered
  bool isPhoneRegistered(String phone) {
    final clean = normalizePhone(phone);
    if (clean.isEmpty) return false;
    return _users.any((u) => normalizePhone(u.phone) == clean);
  }

  /// Retrieves user by normalized phone number
  AuthUser? getUserByPhone(String phone) {
    final clean = normalizePhone(phone);
    try {
      return _users.firstWhere((u) => normalizePhone(u.phone) == clean);
    } catch (_) {
      return null;
    }
  }

  /// Retrieves user by unique ID
  AuthUser? getUserById(String id) {
    try {
      return _users.firstWhere((u) => u.id == id);
    } catch (_) {
      return null;
    }
  }

  AuthUser? getUserByRole(AuthUserRole role) {
    try {
      return _users.firstWhere((u) => u.role == role);
    } catch (_) {
      return null;
    }
  }

  /// Legacy simulation entry point. Real authentication uses AuthRepository.
  AuthResult login({
    required String role,
    required String phone,
    required String password,
    bool isOffline = false,
  }) => const AuthResult.failure('تسجيل الدخول متاح عبر الخادم فقط.');

  /// Legacy simulation entry point. Real registration uses RegistrationRepository.
  AuthResult register({
    required AuthUserRole role,
    required String fullName,
    required String phone,
    required String password,
    String countryCode = '+967',
  }) => const AuthResult.failure('إنشاء الحساب متاح عبر الخادم فقط.');

  /// OTP verification is only supported by the backend repository.
  AuthResult verifyOtpResult(String phone, String otp) {
    return const AuthResult.failure('تحقق الهاتف متاح عبر الخادم فقط.');
  }

  /// Completes OTP verification for a phone number
  /// Rule: Phone verification does NOT mark account as verified
  bool verifyOtp(String phone, String otp) => verifyOtpResult(phone, otp).isSuccess;


  /// Logs out current user
  void logout() {
    _currentUser = null;
    AppPreferences.instance.clearUserSession();
    notifyListeners();
  }

  /// Submits client identity verification request.
  /// Transition: unverified -> pendingReview (strictly pending review per Prompt 03)
  AuthUser? submitClientVerification({
    required String userId,
    required ClientIdentityData identityData,
  }) {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx != -1) {
      final updated = _users[idx].copyWith(
        verificationStatus: AccountVerificationStatus.pendingReview,
        identityData: identityData,
      );
      _users[idx] = updated;
      _currentUser = updated;
      notifyListeners();
      return updated;
    } else if (_currentUser != null) {
      final updated = _currentUser!.copyWith(
        verificationStatus: AccountVerificationStatus.pendingReview,
        identityData: identityData,
      );
      final cIdx = _users.indexWhere((u) => u.id == _currentUser!.id);
      if (cIdx != -1) {
        _users[cIdx] = updated;
      } else {
        _users.insert(0, updated);
      }
      _currentUser = updated;
      notifyListeners();
      return updated;
    }
    return null;
  }

  /// Skips client verification for now.
  /// Retains the user account and existing verification status (unverified or pendingReview).
  AuthUser? skipClientVerification(String userId, {ClientIdentityData? partialIdentity}) {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx != -1) {
      if (partialIdentity != null) {
        _users[idx] = _users[idx].copyWith(identityData: partialIdentity);
      }
      _currentUser = _users[idx];
      notifyListeners();
      return _users[idx];
    }
    return _currentUser;
  }

  /// Saves draft client identity data without changing verification status.
  AuthUser? saveClientIdentityDraft({
    required String userId,
    required ClientIdentityData identityData,
  }) {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx != -1) {
      final updated = _users[idx].copyWith(identityData: identityData);
      _users[idx] = updated;
      if (_currentUser?.id == userId) {
        _currentUser = updated;
      }
      notifyListeners();
      return updated;
    } else if (_currentUser != null) {
      final updated = _currentUser!.copyWith(identityData: identityData);
      _currentUser = updated;
      notifyListeners();
      return updated;
    }
    return null;
  }

  /// Interactive administrative simulation toggle to change verification status
  AuthUser? simulateSetVerificationStatus(String userId, AccountVerificationStatus status) {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx != -1) {
      final updated = _users[idx].copyWith(verificationStatus: status);
      _users[idx] = updated;
      if (_currentUser?.id == userId) {
        _currentUser = updated;
      }
      notifyListeners();
      return updated;
    } else if (_currentUser != null) {
      final updated = _currentUser!.copyWith(verificationStatus: status);
      final cIdx = _users.indexWhere((u) => u.id == _currentUser!.id);
      if (cIdx != -1) _users[cIdx] = updated;
      _currentUser = updated;
      notifyListeners();
      return updated;
    }
    return null;
  }

  /// Simulates admin approving client verification request:
  /// Transition: pendingReview -> verified
  AuthUser? simulateApproveClientVerification(String userId) {
    return simulateSetVerificationStatus(userId, AccountVerificationStatus.verified);
  }

  /// Submits driver verification request (Identity + License + Vehicle).
  /// Transition: unverified -> pendingReview (strictly pending review per Prompt 04)
  AuthUser? submitDriverVerification({
    required String userId,
    required DriverVerificationData driverData,
  }) {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx != -1) {
      final updated = _users[idx].copyWith(
        verificationStatus: AccountVerificationStatus.pendingReview,
        driverData: driverData,
        identityData: driverData.identityData ?? _users[idx].identityData,
      );
      _users[idx] = updated;
      _currentUser = updated;
      notifyListeners();
      return updated;
    } else if (_currentUser != null) {
      final updated = _currentUser!.copyWith(
        verificationStatus: AccountVerificationStatus.pendingReview,
        driverData: driverData,
        identityData: driverData.identityData ?? _currentUser!.identityData,
      );
      final cIdx = _users.indexWhere((u) => u.id == _currentUser!.id);
      if (cIdx != -1) {
        _users[cIdx] = updated;
      } else {
        _users.insert(0, updated);
      }
      _currentUser = updated;
      notifyListeners();
      return updated;
    }
    return null;
  }

  /// Skips driver verification for now.
  /// Retains the user account with unverified status without losing entered data.
  AuthUser? skipDriverVerification(String userId) {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx != -1) {
      final updated = _users[idx].copyWith(
        verificationStatus: AccountVerificationStatus.unverified,
      );
      _users[idx] = updated;
      _currentUser = updated;
      notifyListeners();
      return updated;
    } else if (_currentUser != null) {
      final updated = _currentUser!.copyWith(
        verificationStatus: AccountVerificationStatus.unverified,
      );
      final cIdx = _users.indexWhere((u) => u.id == _currentUser!.id);
      if (cIdx != -1) _users[cIdx] = updated;
      _currentUser = updated;
      notifyListeners();
      return updated;
    }
    return null;
  }

  /// Saves partial driver verification progress between steps (ID -> License -> Vehicle)
  /// so that navigating back and forward preserves all entered inputs without loss.
  AuthUser? saveDriverProgress({
    required String userId,
    ClientIdentityData? identityData,
    DriverLicenseData? licenseData,
    DriverVehicleData? vehicleData,
  }) {
    final user = getUserById(userId) ?? _currentUser;
    if (user == null) return null;

    final currentDriverData = user.driverData ?? DriverVerificationData(submittedAt: DateTime.now());
    final updatedDriverData = currentDriverData.copyWith(
      identityData: identityData ?? currentDriverData.identityData,
      licenseData: licenseData ?? currentDriverData.licenseData,
      vehicleData: vehicleData ?? currentDriverData.vehicleData,
    );

    final updated = user.copyWith(
      driverData: updatedDriverData,
      identityData: identityData ?? user.identityData,
    );

    final idx = _users.indexWhere((u) => u.id == user.id);
    if (idx != -1) {
      _users[idx] = updated;
    }
    if (_currentUser?.id == user.id) {
      _currentUser = updated;
    }
    notifyListeners();
    return updated;
  }

  /// Sets driver availability (Online/Offline) independently of verification status.
  /// Rule: Verification != Availability!
  AuthUser? setDriverAvailability({
    required String userId,
    required bool isAvailable,
  }) {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx != -1) {
      final updated = _users[idx].copyWith(isDriverAvailable: isAvailable);
      _users[idx] = updated;
      if (_currentUser?.id == userId) {
        _currentUser = updated;
      }
      notifyListeners();
      return updated;
    } else if (_currentUser != null) {
      final updated = _currentUser!.copyWith(isDriverAvailable: isAvailable);
      final cIdx = _users.indexWhere((u) => u.id == _currentUser!.id);
      if (cIdx != -1) _users[cIdx] = updated;
      _currentUser = updated;
      notifyListeners();
      return updated;
    }
    return null;
  }

  /// Simulates admin approving driver verification request:
  /// Transition: pendingReview -> verified
  AuthUser? simulateApproveDriverVerification(String userId) {
    return simulateSetVerificationStatus(userId, AccountVerificationStatus.verified);
  }

  /// Updates driver profile fields (name, phone, personal photo)
  AuthUser? updateDriverProfile({
    required String userId,
    String? name,
    String? phone,
    String? personalPhotoPath,
  }) {
    final user = getUserById(userId) ?? _currentUser;
    if (user == null) return null;

    ClientIdentityData? updatedIdentity;
    final currentId = user.driverData?.identityData ?? user.identityData;
    if (currentId != null) {
      updatedIdentity = currentId.copyWith(
        fullName: name ?? currentId.fullName,
        personalPhotoPath: personalPhotoPath ?? currentId.personalPhotoPath,
      );
    }

    DriverVerificationData? updatedDriverData;
    if (user.driverData != null) {
      updatedDriverData = user.driverData!.copyWith(
        identityData: updatedIdentity ?? user.driverData!.identityData,
      );
    }

    final updated = user.copyWith(
      name: name ?? user.name,
      phone: phone ?? user.phone,
      identityData: updatedIdentity ?? user.identityData,
      driverData: updatedDriverData ?? user.driverData,
    );

    final idx = _users.indexWhere((u) => u.id == user.id);
    if (idx != -1) _users[idx] = updated;
    if (_currentUser?.id == user.id || _currentUser == null) {
      _currentUser = updated;
    }
    notifyListeners();
    return updated;
  }

  /// Updates driver vehicle specs and plate
  AuthUser? updateDriverVehicle({
    required String userId,
    required DriverVehicleData vehicleData,
  }) {
    final user = getUserById(userId) ?? _currentUser;
    if (user == null) return null;

    final currentDriverData = user.driverData ?? DriverVerificationData(submittedAt: DateTime.now());
    final updatedDriverData = currentDriverData.copyWith(
      vehicleData: vehicleData,
    );

    final updated = user.copyWith(
      driverData: updatedDriverData,
    );

    final idx = _users.indexWhere((u) => u.id == user.id);
    if (idx != -1) _users[idx] = updated;
    if (_currentUser?.id == user.id || _currentUser == null) {
      _currentUser = updated;
    }
    notifyListeners();
    return updated;
  }

  /// Submits full merchant verification data (Owner Identity + Commercial Enterprise + CR Documents).
  /// Transition: unverified -> pendingReview
  AuthUser? submitMerchantVerification({
    required String userId,
    required MerchantEnterpriseData merchantData,
    ClientIdentityData? identityData,
    String? ownerName,
  }) {
    final user = getUserById(userId) ?? _currentUser;
    if (user != null) {
      final updated = user.copyWith(
        name: (ownerName != null && ownerName.trim().isNotEmpty) ? ownerName.trim() : user.name,
        verificationStatus: AccountVerificationStatus.pendingReview,
        merchantData: merchantData,
        identityData: identityData ?? user.identityData,
      );
      final idx = _users.indexWhere((u) => u.id == user.id);
      if (idx != -1) {
        _users[idx] = updated;
      }
      if (_currentUser?.id == user.id || _currentUser == null) {
        _currentUser = updated;
      }

      // Sync with MerchantProfile domain model
      MerchantProfile.instance.updateProfile(
        companyName: merchantData.enterpriseName,
        contactName: ownerName ?? user.name,
        address: merchantData.address,
        isVerified: false,
      );

      notifyListeners();
      return updated;
    }
    return null;
  }

  /// Skips merchant verification for now.
  /// Retains the user account with unverified status without losing entered data.
  AuthUser? skipMerchantVerification(String userId, {MerchantEnterpriseData? partialData, ClientIdentityData? partialIdentity}) {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx != -1) {
      final current = _users[idx];
      final updated = current.copyWith(
        verificationStatus: AccountVerificationStatus.unverified,
        merchantData: partialData ?? current.merchantData,
        identityData: partialIdentity ?? current.identityData,
      );
      _users[idx] = updated;
      _currentUser = updated;
      MerchantProfile.instance.updateProfile(
        companyName: partialData?.enterpriseName ?? current.merchantData?.enterpriseName,
        isVerified: false,
      );
      notifyListeners();
      return updated;
    } else if (_currentUser != null) {
      final updated = _currentUser!.copyWith(
        verificationStatus: AccountVerificationStatus.unverified,
        merchantData: partialData ?? _currentUser!.merchantData,
        identityData: partialIdentity ?? _currentUser!.identityData,
      );
      final cIdx = _users.indexWhere((u) => u.id == _currentUser!.id);
      if (cIdx != -1) _users[cIdx] = updated;
      _currentUser = updated;
      MerchantProfile.instance.updateProfile(
        companyName: partialData?.enterpriseName ?? _currentUser!.merchantData?.enterpriseName,
        isVerified: false,
      );
      notifyListeners();
      return updated;
    }
    return null;
  }

  /// Saves partial merchant verification progress without altering verification status
  AuthUser? saveMerchantProgress({
    required String userId,
    MerchantEnterpriseData? merchantData,
    ClientIdentityData? identityData,
  }) {
    final user = getUserById(userId) ?? _currentUser;
    if (user == null) return null;

    final updated = user.copyWith(
      merchantData: merchantData ?? user.merchantData,
      identityData: identityData ?? user.identityData,
    );
    final idx = _users.indexWhere((u) => u.id == user.id);
    if (idx != -1) _users[idx] = updated;
    if (_currentUser?.id == user.id) _currentUser = updated;

    if (merchantData != null) {
      MerchantProfile.instance.updateProfile(
        companyName: merchantData.enterpriseName,
      );
    }
    notifyListeners();
    return updated;
  }

  /// Simulates admin approving merchant enterprise verification request:
  /// Transition: pendingReview -> verified
  AuthUser? simulateApproveMerchantVerification(String userId) {
    final user = simulateSetVerificationStatus(userId, AccountVerificationStatus.verified);
    if (user != null) {
      MerchantProfile.instance.updateProfile(
        companyName: user.merchantData?.enterpriseName,
        contactName: user.name,
        isVerified: true,
      );
    }
    return user;
  }

  /// Sets current user and syncs profile for testing and simulations
  void setCurrentUserForTesting(AuthUser user) {
    final idx = _users.indexWhere((u) => u.id == user.id);
    if (idx != -1) {
      _users[idx] = user;
    } else {
      _users.insert(0, user);
    }
    _currentUser = user;
    if (user.role == AuthUserRole.merchant) {
      MerchantProfile.instance.updateProfile(
        companyName: user.merchantData?.enterpriseName,
        contactName: user.name,
        phoneNumber: user.phone,
        isVerified: user.verificationStatus == AccountVerificationStatus.verified,
      );
    }
    notifyListeners();
  }
}
