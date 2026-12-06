/// Network constants and endpoint definitions for Hamoola backend
abstract final class ApiConstants {
  /// Default base URL pointing to Hamoola Backend API.
  /// Can be overridden at runtime or via environment variables.
  static String baseUrl = const String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:5223',
  );

  // --- Identity Endpoints ---
  static const String identityLogin = '/api/identity/auth/login';
  static const String identityRefresh = '/api/identity/auth/refresh';
  static const String identityLogout = '/api/identity/auth/logout';
  static const String identityMe = '/api/identity/auth/me';
  static const String unifiedMe = '/api/me';
  static const String identityCurrentSession = '/api/identity/sessions/current';
  static const String identityVerifyDeviceChallenge = '/api/identity/auth/device-challenge/verify';
  static const String identityResendDeviceChallenge = '/api/identity/auth/device-challenge/resend';
  static String identitySetPrimaryDevice(String deviceId) => '/api/identity/devices/$deviceId/set-primary';
  static const String identityPasswordRecoveryStart = '/api/identity/password/recovery/start';
  static const String identityPasswordRecoveryVerify = '/api/identity/password/recovery/verify';
  static const String identityPasswordRecoveryComplete = '/api/identity/password/recovery/complete';
  static String devOtp(String phone) => '/api/dev/otp/$phone';

  static const String defaultTermsVersion = String.fromEnvironment(
    'TERMS_VERSION',
    defaultValue: 'local-test-v1',
  );

  // --- User Management - Registration Endpoints ---
  static const String registrationAccountTypes = '/api/user-management/account-types';
  static const String registrationValidatePhone = '/api/user-management/registrations/phone/validate';
  static const String startRegistration = '/api/user-management/registrations';
  static String verifyRegistrationOtp(String bindingId) =>
      '/api/user-management/registrations/$bindingId/otp/verify';
  static String resendRegistrationOtp(String bindingId) =>
      '/api/user-management/registrations/$bindingId/otp/resend';
  static String completeRegistration(String bindingId) =>
      '/api/user-management/registrations/$bindingId/complete';
  static String getRegistrationStatus(String bindingId) =>
      '/api/user-management/registrations/$bindingId';

  // --- User Management - Profile & Verification Endpoints ---
  static const String myProfile = '/api/user-management/profiles/me';
  static const String myProfileDraft =
      '/api/user-management/profiles/me/draft';
  static const String myProfileDraftIdentity =
      '/api/user-management/profiles/me/draft/identity';
  static const String myProfileDraftSpecialized =
      '/api/user-management/profiles/me/draft/specialized';
  static const String resumeProfileDraft =
      '/api/user-management/profiles/me/draft/resume';
  static const String profileDraftReadiness =
      '/api/user-management/profiles/me/draft/readiness';
  static const String submitProfileDraft =
      '/api/user-management/profiles/me/draft/submit';
  static const String profileDraftDocuments =
      '/api/user-management/profiles/me/draft/documents';
  static String uploadProfileDraftDocument([String documentType = '']) =>
      profileDraftDocuments;
  static String replaceProfileDraftDocument(String documentId) =>
      '/api/user-management/profiles/me/draft/documents/$documentId';
  static String getProfileDraftDocumentContent(String documentId) =>
      '/api/user-management/profiles/me/draft/documents/$documentId/stream';
  static String deleteProfileDraftDocument(String documentId) =>
      '/api/user-management/profiles/me/draft/documents/$documentId';
  static String uploadProfileDocument(String documentType) =>
      '/api/user-management/profiles/me/documents/$documentType';
  static String getProfileDocumentContent(String documentId) =>
      '/api/user-management/profiles/me/documents/$documentId/content';
  static String deleteProfileDocument(String documentId) =>
      '/api/user-management/profiles/me/documents/$documentId';
  static const String verificationRequirements = '/api/user-management/verifications/requirements';
  static const String submitVerification = '/api/user-management/verifications';
  static const String myVerificationStatus = '/api/user-management/verifications/me';
  static String getVerificationById(String verificationId) =>
      '/api/user-management/verifications/$verificationId';

  // --- User Management - Driver License & Operational Eligibility ---
  static const String driverLicenseDraft =
      '/api/user-management/drivers/me/draft/license';
  static const String driverLicenseReadiness =
      '/api/user-management/drivers/me/draft/license/readiness';
  static const String driverLicenseDocuments =
      '/api/user-management/drivers/me/draft/license/documents';
  static String replaceDriverLicenseDocument(String documentId) =>
      '/api/user-management/drivers/me/draft/license/documents/$documentId';
  static String deleteDriverLicenseDocument(String documentId) =>
      '/api/user-management/drivers/me/draft/license/documents/$documentId';
  static String getDriverLicenseDocumentStream(String documentId) =>
      '/api/user-management/drivers/me/draft/license/documents/$documentId/stream';
  static const String submitDriverLicenseDraft =
      '/api/user-management/drivers/me/draft/license/submit';
  static const String driverOperationalEligibility =
      '/api/user-management/drivers/me/operational-eligibility';

  // --- User Management - Individual Merchant Commercial Draft ---
  static const String merchantCommercialDraft =
      '/api/user-management/merchants/me/draft/commercial';
  static const String merchantIndividualCommercialDraft =
      '/api/user-management/merchants/me/draft/commercial/individual';
  static const String merchantCommercialDocuments =
      '/api/user-management/merchants/me/draft/commercial/documents';
  static String deleteMerchantCommercialDocument(String documentId) =>
      '/api/user-management/merchants/me/draft/commercial/documents/$documentId';
  static const String merchantCommercialReadiness =
      '/api/user-management/merchants/me/draft/commercial/readiness';
  static const String submitMerchantCommercialDraft =
      '/api/user-management/merchants/me/draft/commercial/submit';
  static String userManagementDocumentStream(String documentId) =>
      '/api/user-management/documents/$documentId';

  // --- Transport Resources - Driver Vehicles & Drafts ---
  static const String driverVehicles =
      '/api/transport-resources/drivers/me/vehicles';
  static const String driverVehicleDrafts =
      '/api/transport-resources/drivers/me/vehicle-drafts';
  static String driverVehicleDraft(String draftId) =>
      '/api/transport-resources/drivers/me/vehicle-drafts/$draftId';
  static String driverVehicleDraftReadiness(String draftId) =>
      '/api/transport-resources/drivers/me/vehicle-drafts/$draftId/readiness';
  static String driverVehicleDraftDocuments(String draftId) =>
      '/api/transport-resources/drivers/me/vehicle-drafts/$draftId/documents';
  static String replaceDriverVehicleDraftDocument(
    String draftId,
    String documentId,
  ) =>
      '/api/transport-resources/drivers/me/vehicle-drafts/$draftId/documents/$documentId';
  static String deleteDriverVehicleDraftDocument(
    String draftId,
    String documentId,
  ) =>
      '/api/transport-resources/drivers/me/vehicle-drafts/$draftId/documents/$documentId';
  static String getDriverVehicleDraftDocumentStream(
    String draftId,
    String documentId,
  ) =>
      '/api/transport-resources/drivers/me/vehicle-drafts/$draftId/documents/$documentId/stream';
  static String submitDriverVehicleDraft(String draftId) =>
      '/api/transport-resources/drivers/me/vehicle-drafts/$draftId/submit';

  // --- Standard Header Keys ---
  static const String headerContentType = 'Content-Type';
  static const String headerAccept = 'Accept';
  static const String headerAuthorization = 'Authorization';
  static const String headerRegistrationAccessToken = 'X-Registration-Access-Token';
  static const String headerClientChannel = 'X-Hamoola-Client-Channel';
  static const String clientChannelMobile = 'Mobile';
  static const String headerDeviceId = 'X-Device-Id';
  static const String headerDeviceName = 'X-Device-Name';
  static const String headerDevicePlatform = 'X-Device-Platform';
  static const String headerDeviceToken = 'X-Device-Token';
  static const String contentTypeJson = 'application/json';
}
