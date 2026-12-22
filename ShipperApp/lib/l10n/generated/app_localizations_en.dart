// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Hamoula Shipper';

  @override
  String get appBrandName => 'Hamoula';

  @override
  String get screenRegisterLanguageSwitch => 'عربي / EN';

  @override
  String get screenRegisterLanguageSwitchSemantics =>
      'Switch language between Arabic and English';

  @override
  String get screenRegisterHeroTitle => 'Welcome to Hamoula';

  @override
  String get screenRegisterHeroSubtitle => 'Create your account now';

  @override
  String get screenRegisterIdentitySectionTitle =>
      'Enter your name as shown on your ID';

  @override
  String get screenRegisterFirstNameLabel => 'First Name';

  @override
  String get screenRegisterFirstNameHint => 'First Name';

  @override
  String get screenRegisterSecondNameLabel => 'Second Name';

  @override
  String get screenRegisterSecondNameHint => 'Second Name';

  @override
  String get screenRegisterThirdNameLabel => 'Third Name';

  @override
  String get screenRegisterThirdNameHint => 'Third Name';

  @override
  String get screenRegisterLastNameLabel => 'Last Name';

  @override
  String get screenRegisterLastNameHint => 'Last Name / Family Name';

  @override
  String get screenRegisterPhoneLabel => 'Mobile Number';

  @override
  String get screenRegisterPhoneHint => '77X XXX XXX';

  @override
  String get screenRegisterCountrySelectorSemantics =>
      'Select country dial code';

  @override
  String get screenRegisterCountrySheetTitle => 'Select Country Code';

  @override
  String get screenRegisterCountryYemen => 'Yemen';

  @override
  String get screenRegisterCountrySaudi => 'Saudi Arabia';

  @override
  String get screenRegisterCountryUae => 'United Arab Emirates';

  @override
  String get screenRegisterCountryOman => 'Oman';

  @override
  String get screenRegisterTermsPrefix => 'I agree to the ';

  @override
  String get screenRegisterTermsLink => 'Terms & Conditions';

  @override
  String get screenRegisterTermsToggleSemantics =>
      'Agree to Terms and Conditions';

  @override
  String get screenRegisterTermsModalTitle => 'Terms & Conditions';

  @override
  String get screenRegisterTermsModalBody =>
      'By creating a Hamoula Shipper account, you confirm that your identity details and mobile number are accurate and belong to you. Shipments, carrier bookings, and electronic waybills are subject to Hamoula platform verification, safety standards, and applicable transport regulations.';

  @override
  String get screenRegisterTermsModalAcceptBtn => 'Agree & Close';

  @override
  String get screenRegisterTermsModalCloseBtn => 'Close';

  @override
  String get screenRegisterSubmitBtn => 'Create Account';

  @override
  String get screenRegisterValidationReadyMessage =>
      'All details are valid. Proceeding to create your account.';

  @override
  String get screenRegisterLoginPrompt => 'Already have an account? ';

  @override
  String get screenRegisterLoginLink => 'Sign In';

  @override
  String get screenRegisterSupportDivider => 'Or contact support';

  @override
  String get screenRegisterSupportTollFree => 'Toll-Free Number';

  @override
  String get screenRegisterSupportWhatsapp => 'WhatsApp';

  @override
  String get screenRegisterSupportLaunchFailed =>
      'Unable to open the support channel on this device.';

  @override
  String get screenLoginHeroTitle => 'Welcome back to Hamoula';

  @override
  String get screenLoginHeroSubtitle =>
      'Sign in to continue and manage your shipments';

  @override
  String get screenLoginPasswordLabel => 'Password';

  @override
  String get screenLoginPasswordHint => 'Enter your password';

  @override
  String get screenLoginPasswordShowSemantics => 'Show password';

  @override
  String get screenLoginPasswordHideSemantics => 'Hide password';

  @override
  String get screenLoginForgotPassword => 'Forgot Password?';

  @override
  String get screenLoginSubmitBtn => 'Sign In';

  @override
  String get screenLoginRegisterPrompt => 'Don\'t have an account? ';

  @override
  String get screenLoginRegisterLink => 'Create New Account';

  @override
  String get screenLoginValidationReadyMessage =>
      'Credentials verified. Proceeding to sign in.';

  @override
  String get screenPasswordResetTitle => 'Reset Password';

  @override
  String get screenPasswordResetSubtitle =>
      'We will send a verification code (OTP) to reset your password.';

  @override
  String screenPasswordResetPhonePreview(String phone) {
    return 'Target mobile number: $phone';
  }

  @override
  String get screenPasswordResetNoPhoneHint =>
      'Enter your registered mobile number to receive an OTP.';

  @override
  String get screenPasswordResetBackToLoginBtn => 'Back to Sign In';

  @override
  String get screenOtpRegistrationHeading => 'Verify Mobile Number';

  @override
  String get screenOtpPasswordResetHeading => 'Reset Password';

  @override
  String get screenOtpSubtitle =>
      'Enter the 6-digit verification code sent to your number';

  @override
  String screenOtpResendCountdown(String time) {
    return 'Resend code in $time';
  }

  @override
  String get screenOtpResendBtn => 'Resend Code';

  @override
  String get screenOtpResendSuccess => 'A new verification code has been sent.';

  @override
  String get screenOtpRegistrationCta => 'Verify Code';

  @override
  String get screenOtpPasswordResetCta => 'Verify & Continue';

  @override
  String get screenOtpIncompleteError =>
      'Please enter the complete 6-digit verification code';

  @override
  String get screenOtpVerifiedSuccess => 'Verification code confirmed.';

  @override
  String screenOtpDigitSemantics(int index) {
    return 'Verification code digit $index';
  }

  @override
  String get screenSetPasswordCreateHeading => 'Set Password';

  @override
  String get screenSetPasswordCreateSubtitle =>
      'Create a strong password to protect your Hamoula account';

  @override
  String get screenSetPasswordCreateCta => 'Save & Continue';

  @override
  String get screenSetPasswordResetHeading => 'Set New Password';

  @override
  String get screenSetPasswordResetSubtitle =>
      'Enter a new password for your account and confirm it to continue';

  @override
  String get screenSetPasswordResetCta => 'Save New Password';

  @override
  String get screenSetPasswordLabel => 'Password';

  @override
  String get screenSetPasswordHint => 'Enter your password';

  @override
  String get screenSetPasswordConfirmLabel => 'Confirm Password';

  @override
  String get screenSetPasswordConfirmHint => 'Re-enter your password';

  @override
  String get screenSetPasswordHelper =>
      '• At least 8 characters (letters and numbers)';

  @override
  String get screenSetPasswordResetSuccess =>
      'Your new password has been saved. Please sign in.';

  @override
  String get screenHomeGreetingPrefix => 'Hello, ';

  @override
  String get screenHomeDefaultShipperName => 'Shipper Partner';

  @override
  String get screenHomeNotificationsSemantics => 'Notifications';

  @override
  String get screenHomeNotificationsEmpty => 'No new notifications right now.';

  @override
  String get screenHomeUnverifiedTitle => 'Your account is not verified yet';

  @override
  String get screenHomeUnverifiedBody =>
      'Complete your personal identity details to create shipment requests and receive offers.';

  @override
  String get screenHomeUnverifiedBtn => 'Verify Your Account Now';

  @override
  String get screenHomeUnderReviewTitle => 'Verification Request Under Review';

  @override
  String get screenHomeUnderReviewBody =>
      'Your identity verification request is currently under review. You will be notified once activated.';

  @override
  String get screenHomeActionNewShipment => 'New Shipment Request';

  @override
  String get screenHomeActionMyShipments => 'My Active Shipments';

  @override
  String get screenHomeActivityTitle => 'Activity Summary';

  @override
  String get screenHomeEmptyTitle => 'No shipments currently';

  @override
  String get screenHomeEmptySubtitle =>
      'Your latest shipments and their live statuses will appear here';

  @override
  String get screenHomeUnverifiedGuardTitle => 'Account Verification Required';

  @override
  String get screenHomeUnverifiedGuardBody =>
      'Please verify your personal identity first to create shipment requests and receive carrier offers.';

  @override
  String get screenHomeUnverifiedGuardUnderReviewBody =>
      'Your verification request is under review. You will be able to create shipment requests as soon as it is approved.';

  @override
  String get screenHomeUnverifiedGuardVerifyBtn => 'Verify Now';

  @override
  String get screenHomeUnverifiedGuardLaterBtn => 'Later';

  @override
  String get screenHomeVerifiedCreateReady =>
      'Opening new shipment request flow.';

  @override
  String get screenHomeShellNavHome => 'Home';

  @override
  String get screenHomeShellNavShipments => 'My Shipments';

  @override
  String get screenHomeShellNavWallet => 'Wallet';

  @override
  String get screenHomeShellNavAccount => 'My Account';

  @override
  String get screenShipmentsEmptySubtitle =>
      'Active and past shipments will be listed here once created.';

  @override
  String get screenWalletBalanceLabel => 'Available Balance';

  @override
  String get screenWalletBalanceZero => '0.00 YER';

  @override
  String get screenWalletEmptySubtitle =>
      'Your shipment payments and wallet transactions will appear here.';

  @override
  String get screenAccountLanguageLabel => 'App Language';

  @override
  String get screenAccountStatusLabel => 'Account Status';

  @override
  String get screenAccountStatusUnverified => 'Unverified';

  @override
  String get screenAccountStatusUnderReview => 'Under Review';

  @override
  String get screenAccountStatusActive => 'Verified & Active';

  @override
  String get screenAccountSignOutBtn => 'Sign Out';

  @override
  String get screenAccountRoleShipper => 'Shipper';

  @override
  String get screenAccountPhoneLabel => 'Phone Number';

  @override
  String get screenAccountPhoneCopied => 'Phone number copied';

  @override
  String get screenAccountSectionInfo => 'Account Info';

  @override
  String get screenAccountShipperProfile => 'Shipper Profile';

  @override
  String get screenAccountAddressLocation => 'Address & Location';

  @override
  String get screenAccountSectionOps => 'Hamoula Operations';

  @override
  String get screenAccountMyLoads => 'My Loads';

  @override
  String get screenAccountMyWallet => 'My Wallet';

  @override
  String get screenAccountPrivacyTitle => 'Privacy & Security';

  @override
  String get screenAccountChangePassword => 'Change Password';

  @override
  String get screenAccountBiometricLogin => 'Use biometric sign-in';

  @override
  String get screenAccountBiometricPayment => 'Use biometric payment approval';

  @override
  String get screenAccountTerms => 'Terms & Conditions';

  @override
  String get screenAccountPrivacyPolicy => 'Privacy Policy';

  @override
  String get screenAccountSupportTitle => 'Support & Help';

  @override
  String get screenAccountCustomerService => 'Customer Support';

  @override
  String get screenAccountSocialMedia => 'Social Channels';

  @override
  String get screenAccountTollFree => 'Toll-Free Support';

  @override
  String get screenAccountServicePoints => 'Service Points';

  @override
  String get screenAccountCustomization => 'App Preferences';

  @override
  String get screenAccountShareApp => 'Share Hamoula App';

  @override
  String get screenAccountFeatureSoon =>
      'This feature will be available shortly.';

  @override
  String get screenAccountPrivacyPolicyBody =>
      'Hamoula protects your personal identity records and verification images under strict confidentiality. Uploaded documents are used solely for identity verification and never exposed publicly.';

  @override
  String get screenVerifyAccountTitle => 'Account Verification';

  @override
  String get screenVerifySectionHeading => 'Personal Identity Details';

  @override
  String get screenVerifyFullNameCardTitle => 'Full Name';

  @override
  String get screenVerifyIdCardSectionTitle => 'National ID Details';

  @override
  String get screenVerifyDocTypeLabel => 'Document Type';

  @override
  String get screenVerifyDocTypeValue => 'National ID';

  @override
  String get screenVerifyNationalityLabel => 'Nationality';

  @override
  String get screenVerifyNationalityPlaceholder => 'Select Nationality';

  @override
  String get screenVerifyIdNumberHint => 'National ID Number';

  @override
  String get screenVerifyIssuingAuthorityHint => 'Issuing Authority';

  @override
  String get screenVerifyIssueDateLabel => 'Issue Date';

  @override
  String get screenVerifyExpiryDateLabel => 'Expiry Date';

  @override
  String get screenVerifyPlaceOfBirthHint => 'Place of Birth';

  @override
  String get screenVerifyBirthDateLabel => 'Date of Birth';

  @override
  String get screenVerifyPhotosSectionTitle => 'National ID Photos';

  @override
  String get screenVerifyPhotoFrontTitle => 'ID Card Front Photo';

  @override
  String get screenVerifyPhotoFrontHint =>
      'Capture a clear front photo of your ID card';

  @override
  String get screenVerifyPhotoBackTitle => 'ID Card Back Photo';

  @override
  String get screenVerifyPhotoBackHint =>
      'Capture a clear back photo of your ID card';

  @override
  String get screenVerifyPhotoSelfieTitle => 'Selfie with ID Card';

  @override
  String get screenVerifyPhotoSelfieHint =>
      'Take a clear photo of your face while holding the ID card';

  @override
  String get screenVerifyPhotoAttachedLabel =>
      'Photo selected — tap to replace';

  @override
  String get screenVerifyPhotoSourceTitle => 'Choose Photo Source';

  @override
  String get screenVerifyPhotoSourceCamera => 'Take Photo with Camera';

  @override
  String get screenVerifyPhotoSourceGallery => 'Choose from Gallery';

  @override
  String get screenVerifyPhotoPickError =>
      'Could not process the selected photo. Please choose a valid image and try again.';

  @override
  String get screenVerifyPhotoProcessingLabel => 'Optimizing photo...';

  @override
  String get screenVerifyLockedUnderReviewBanner =>
      'Your verification request is currently under review and cannot be edited until review completes.';

  @override
  String get screenVerifyApprovedBanner =>
      'Your personal identity has been approved and your account is verified.';

  @override
  String get screenVerifyRejectedBannerTitle => 'Updates Required';

  @override
  String get screenVerifySubmitBtn => 'Submit';

  @override
  String get screenVerifySubmittedToast =>
      'Identity verification submitted for review.';

  @override
  String get screenVerifyPhotoRequiredError =>
      'Please attach this photo to continue.';

  @override
  String get screenVerifyNationalityYemen => 'Yemen';

  @override
  String get screenVerifyNationalitySaudi => 'Saudi Arabia';

  @override
  String get screenVerifyNationalityUae => 'United Arab Emirates';

  @override
  String get screenVerifyNationalityOman => 'Oman';

  @override
  String get screenVerifyIdentityTitle => 'Identity Verification';

  @override
  String get screenVerifyIdentitySubtitle =>
      'Upload your personal identity details here to activate shipment creation.';

  @override
  String get screenVerifyIdentityBackBtn => 'Back to Home';

  @override
  String get errorValidationFieldRequired => 'This field is required.';

  @override
  String get errorValidationNameTooShort => 'Enter at least 2 characters.';

  @override
  String get errorValidationPhoneRequired => 'Please enter your mobile number.';

  @override
  String get errorValidationYemenPhoneInvalid =>
      'Enter a valid 9-digit Yemeni number starting with 70, 71, 73, 77, or 78.';

  @override
  String get errorValidationPhoneInvalid =>
      'Enter a valid mobile number (8 to 12 digits).';

  @override
  String get errorValidationTermsRequired =>
      'Please agree to the Terms & Conditions to continue.';

  @override
  String get errorValidationPasswordRequired => 'Please enter your password.';

  @override
  String get errorValidationPasswordTooShort =>
      'Password must be at least 6 characters.';

  @override
  String get errorValidationPasswordStrength =>
      'Password must be at least 8 characters and include letters and numbers.';

  @override
  String get errorValidationConfirmPasswordRequired =>
      'Please confirm your password.';

  @override
  String get errorValidationPasswordsDoNotMatch => 'Passwords do not match.';

  @override
  String get errorNetworkOffline =>
      'No internet connection. Please check your network and try again.';

  @override
  String get errorNetworkTimeout => 'The request timed out. Please try again.';

  @override
  String get errorHttpUnauthorized =>
      'Your session has expired. Please sign in again.';

  @override
  String get errorHttpForbidden =>
      'You do not have permission to perform this action.';

  @override
  String get errorHttpNotFound => 'The requested resource could not be found.';

  @override
  String get errorHttpConflict =>
      'A data conflict occurred. Please refresh and try again.';

  @override
  String get errorHttpServerError =>
      'A server error occurred. Please try again shortly.';

  @override
  String get errorUnknown => 'An unexpected error occurred. Please try again.';

  @override
  String get screenConnectivityBannerOfflineTitle => 'No internet connection';

  @override
  String get screenConnectivityBannerOfflineSubtitle =>
      'Your work stays saved. Updates will resume once connected.';

  @override
  String get screenConnectivityBannerRestoredMessage =>
      'Internet connection restored.';

  @override
  String get screenReauthSheetTitle => 'Session Expired';

  @override
  String get screenReauthSheetSubtitle =>
      'Enter your password to verify your identity and continue without losing your current work.';

  @override
  String get screenReauthSheetPhoneLabel => 'Registered Mobile Number';

  @override
  String get screenReauthSheetPasswordLabel => 'Password';

  @override
  String get screenReauthSheetPasswordHint => 'Enter your password';

  @override
  String get screenReauthSheetVerifyBtn => 'Verify & Continue';

  @override
  String get screenReauthSheetSignOutBtn => 'Sign Out';

  @override
  String get screenReauthSheetSuccessMessage =>
      'Session restored successfully.';

  @override
  String get screenLoginSessionExpiredNotice =>
      'Your session has expired. Please sign in again to continue.';

  @override
  String get screenPasswordResetSendOtpBtn => 'Send Verification Code';

  @override
  String screenOtpDevPreviewHint(String code) {
    return 'Development verification code: $code';
  }

  @override
  String screenOtpSubtitleDynamic(int count) {
    return 'Enter the $count-digit verification code sent to your mobile number';
  }

  @override
  String screenOtpIncompleteErrorDynamic(int count) {
    return 'Please enter the complete $count-digit verification code';
  }

  @override
  String get screenAccountCustomerCodeLabel => 'Customer Code';

  @override
  String get screenAccountCustomerCodeCopied => 'Customer code copied';

  @override
  String get screenRegisterTermsLoadingError =>
      'Unable to load active terms right now; please check your connection and try again.';

  @override
  String errorValidationPasswordMinLengthDynamic(int min) {
    return 'Password must be at least $min characters and include uppercase, lowercase letters, and a digit.';
  }

  @override
  String get screenOtpDeviceTitle => 'Verify New Device';

  @override
  String get screenOtpDeviceSubtitle =>
      'A sign-in from a new device was detected. Enter the verification code sent to your phone.';

  @override
  String get screenAccountSessionsMenu => 'Active Sessions & Devices';

  @override
  String get screenAccountDeleteMenu => 'Delete Account';

  @override
  String get screenSecurityBlockBackToLogin => 'Back to Sign In';

  @override
  String get screenSecurityBlockForgotPassword => 'Forgot Password?';

  @override
  String get screenSecurityBlockCreateAccount => 'Create New Account';

  @override
  String get screenSecurityBlockLockedTitle => 'Sign-In Temporarily Restricted';

  @override
  String get screenSecurityBlockLockedSubtitle =>
      'Sign-in attempts have been temporarily paused for security. Please try again later or reset your password.';

  @override
  String screenSecurityBlockLockedCountdown(int minutes) {
    return 'Time remaining: $minutes min';
  }

  @override
  String get screenSecurityBlockBannedTitle => 'Account Restricted';

  @override
  String get screenSecurityBlockBannedSubtitle =>
      'Access to this account has been restricted. Please contact support for assistance.';

  @override
  String get screenSecurityBlockSuspendedTitle => 'Portal Access Suspended';

  @override
  String get screenSecurityBlockSuspendedSubtitle =>
      'Access to this portal is temporarily suspended. Please contact support.';

  @override
  String get screenSecurityBlockRevokedTitle => 'Portal Access Revoked';

  @override
  String get screenSecurityBlockRevokedSubtitle =>
      'This account is no longer authorized to access this portal.';

  @override
  String get screenSecurityBlockDeletedTitle => 'Account Inactive';

  @override
  String get screenSecurityBlockDeletedSubtitle =>
      'This account is no longer available for sign-in. You can create a new account anytime.';

  @override
  String get screenPendingDeletionBadge => 'Pending Deletion';

  @override
  String get screenPendingDeletionTitle => 'Account Deletion Under Review';

  @override
  String get screenPendingDeletionSubtitle =>
      'Your account deletion request has been received and is under administrative review. You may cancel the request to restore access immediately.';

  @override
  String get screenPendingDeletionCancelBtn =>
      'Cancel Deletion & Restore Account';

  @override
  String get screenPendingDeletionSignOutBtn => 'Sign Out';

  @override
  String get screenChangePasswordTitle => 'Change Password';

  @override
  String get screenChangePasswordSubtitle =>
      'Use a strong password to protect your account.';

  @override
  String get screenChangePasswordCurrentLabel => 'Current Password';

  @override
  String get screenChangePasswordNewLabel => 'New Password';

  @override
  String get screenChangePasswordConfirmLabel => 'Confirm New Password';

  @override
  String get screenChangePasswordSubmitBtn => 'Save New Password';

  @override
  String get screenChangePasswordSuccess => 'Your password has been updated.';

  @override
  String get screenSessionsTitle => 'Active Sessions & Devices';

  @override
  String get screenSessionsSubtitle =>
      'Your primary device is protected and cannot be revoked directly; you may promote this device to primary.';

  @override
  String get screenSessionsEmpty => 'No active sessions found.';

  @override
  String get screenSessionsPrimaryBadge => 'Primary Device';

  @override
  String get screenSessionsSecondaryBadge => 'Secondary Device';

  @override
  String get screenSessionsCurrentBadge => 'Current Session';

  @override
  String get screenSessionsRevokeBtn => 'Revoke Session';

  @override
  String get screenSessionsRevokeOthersBtn => 'Revoke All Secondary Sessions';

  @override
  String get screenSessionsPromoteBtn => 'Set This Device as Primary';

  @override
  String get screenSessionsPromoteTitle => 'Set Primary Device';

  @override
  String get screenSessionsPromoteSubtitle =>
      'Enter your current password to promote this device as your primary device.';

  @override
  String get screenSessionsCancelBtn => 'Cancel';

  @override
  String get screenSessionsConfirmBtn => 'Confirm';

  @override
  String get screenAccountDeletionTitle => 'Request Account Deletion';

  @override
  String get screenAccountDeletionWarning =>
      'Operations will be paused immediately upon submission pending admin review until cancelled or permanently approved.';

  @override
  String get screenAccountDeletionReasonLabel => 'Deletion Reason (Optional)';

  @override
  String get screenAccountDeletionReasonHint =>
      'Share your reason if you wish...';

  @override
  String get screenAccountDeletionPasswordLabel => 'Confirm Current Password';

  @override
  String get screenAccountDeletionSubmitBtn => 'Submit Deletion Request';

  @override
  String get screenAccountDeletionSuccess =>
      'Your account deletion request has been submitted.';

  @override
  String get errorValidationActionSuccessFallback =>
      'Action completed successfully.';
}
