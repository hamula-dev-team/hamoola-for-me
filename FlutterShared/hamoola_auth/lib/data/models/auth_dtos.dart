/// DTOs matching Hamoola.Identity contracts
library;

class TokenPairDto {
  final String accessToken;
  final String refreshToken;
  final String tokenType;
  final int expiresIn;
  final DateTime? expiresAtUtc;
  final String? deviceSecretToken;
  final String? deviceId;
  final bool isFirstDevice;

  const TokenPairDto({
    required this.accessToken,
    required this.refreshToken,
    this.tokenType = 'Bearer',
    this.expiresIn = 900,
    this.expiresAtUtc,
    this.deviceSecretToken,
    this.deviceId,
    this.isFirstDevice = false,
  });

  factory TokenPairDto.fromJson(Map<String, dynamic> json) {
    return TokenPairDto(
      accessToken: json['accessToken'] as String? ?? '',
      refreshToken: json['refreshToken'] as String? ?? '',
      tokenType: json['tokenType'] as String? ?? 'Bearer',
      expiresIn: json['expiresIn'] as int? ?? 900,
      expiresAtUtc: json['expiresAtUtc'] != null
          ? DateTime.tryParse(json['expiresAtUtc'] as String)
          : null,
      deviceSecretToken: json['deviceSecretToken'] as String?,
      deviceId: json['deviceId']?.toString(),
      isFirstDevice: json['isFirstDevice'] as bool? ?? false,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'accessToken': accessToken,
      'refreshToken': refreshToken,
      'tokenType': tokenType,
      'expiresIn': expiresIn,
      'expiresAtUtc': expiresAtUtc?.toIso8601String(),
      'deviceSecretToken': deviceSecretToken,
      'deviceId': deviceId,
      'isFirstDevice': isFirstDevice,
    };
  }
}

class DeviceChallengeResponseDto {
  final bool requiresDeviceVerification;
  final String challengeId;
  final String? message;
  final String? resendAvailableAtUtc;

  const DeviceChallengeResponseDto({
    required this.requiresDeviceVerification,
    required this.challengeId,
    this.message,
    this.resendAvailableAtUtc,
  });

  factory DeviceChallengeResponseDto.fromJson(Map<String, dynamic> json) {
    return DeviceChallengeResponseDto(
      requiresDeviceVerification: json['requiresDeviceVerification'] as bool? ?? false,
      challengeId: json['challengeId']?.toString() ?? '',
      message: json['message'] as String?,
      resendAvailableAtUtc: json['resendAvailableAtUtc'] as String?,
    );
  }
}

class IdentityCurrentUserDto {
  final String userId;
  final bool isEnabled;
  final bool phoneNumberConfirmed;

  const IdentityCurrentUserDto({
    required this.userId,
    required this.isEnabled,
    required this.phoneNumberConfirmed,
  });

  factory IdentityCurrentUserDto.fromJson(Map<String, dynamic> json) {
    return IdentityCurrentUserDto(
      userId: json['userId'] as String,
      isEnabled: json['isEnabled'] as bool? ?? true,
      phoneNumberConfirmed: json['phoneNumberConfirmed'] as bool? ?? false,
    );
  }
}
