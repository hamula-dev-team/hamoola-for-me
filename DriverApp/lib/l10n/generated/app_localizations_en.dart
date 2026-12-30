// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Hamoula Driver';

  @override
  String get appBrandName => 'Hamoula';

  @override
  String get screenLoginLanguageSwitch => 'عربي / EN';

  @override
  String get screenLoginLanguageSwitchSemantics =>
      'Switch language between Arabic and English';

  @override
  String get screenLoginHeroTitle => 'Welcome back to Hamoula';

  @override
  String get screenLoginHeroSubtitle =>
      'Sign in to start your trips and manage transport orders';

  @override
  String get screenLoginPhoneLabel => 'Mobile Number';

  @override
  String get screenLoginPhoneHint => '77X XXX XXX';

  @override
  String get screenLoginCountrySelectorSemantics => 'Select country dial code';

  @override
  String get screenLoginCountrySheetTitle => 'Select Country Code';

  @override
  String get screenLoginCountryYemen => 'Yemen';

  @override
  String get screenLoginCountrySaudi => 'Saudi Arabia';

  @override
  String get screenLoginCountryUae => 'United Arab Emirates';

  @override
  String get screenLoginCountryOman => 'Oman';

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
  String get screenLoginValidationReadyMessage =>
      'Credentials verified. Proceeding to sign in.';

  @override
  String get screenLoginRegisterPrompt => 'Don\'t have an account? ';

  @override
  String get screenLoginRegisterLink => 'Create New Account';

  @override
  String get screenLoginSupportDivider => 'Or contact support';

  @override
  String get screenLoginSupportTollFree => 'Toll-Free Number';

  @override
  String get screenLoginSupportWhatsapp => 'WhatsApp';

  @override
  String get screenLoginSupportLaunchFailed =>
      'Unable to open the support channel on this device.';

  @override
  String get screenRegisterHeroTitle => 'Welcome to Hamoula';

  @override
  String get screenRegisterHeroSubtitle => 'Create your driver account now';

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
      'By creating a Hamoula Driver account, you confirm that your personal identity details, driving credentials, and mobile number are accurate and belong to you. Transport assignments, trip execution, and carrier settlements are subject to Hamoula verification, road safety standards, and platform policies.';

  @override
  String get screenRegisterTermsModalAcceptBtn => 'Agree & Close';

  @override
  String get screenRegisterTermsModalCloseBtn => 'Close';

  @override
  String get screenRegisterSubmitBtn => 'Create Account';

  @override
  String get screenRegisterValidationReadyMessage =>
      'All details are valid. Proceeding to create your driver account.';

  @override
  String get screenRegisterLoginPrompt => 'Already have an account? ';

  @override
  String get screenRegisterLoginLink => 'Sign In';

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
      'Enter your new account password and confirm it to continue';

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
  String get screenHomePlaceholderTitle => 'Driver Home';

  @override
  String get screenHomeGreetingPrefix => 'Hello, ';

  @override
  String get screenHomeDefaultDriverName => 'Ahmed Mohammed';

  @override
  String get screenHomeNotificationsSemantics => 'Notifications';

  @override
  String get screenHomeNotificationsEmpty => 'No new notifications right now.';

  @override
  String get screenHomeUnverifiedTitle => 'Your account is not verified yet';

  @override
  String get screenHomeUnverifiedBody =>
      'Complete your identity and driver\'s license details to receive transport orders and start your trips.';

  @override
  String get screenHomeUnverifiedBtn => 'Verify Your Account Now';

  @override
  String get screenHomeUnderReviewTitle => 'Verification Request Under Review';

  @override
  String get screenHomeUnderReviewBody =>
      'Your identity and driver\'s license details are currently under review. We will notify you once activated.';

  @override
  String get screenHomeActionAvailableOrders => 'Available Orders';

  @override
  String get screenHomeActionMyTrips => 'My Active Trips';

  @override
  String get screenHomeActivityTitle => 'Activity Summary';

  @override
  String get screenHomeEmptyTitle => 'No trips currently';

  @override
  String get screenHomeEmptySubtitle =>
      'Your latest trips and their statuses will appear here';

  @override
  String get screenHomeUnverifiedGuardTitle => 'Account Verification Required';

  @override
  String get screenHomeUnverifiedGuardBody =>
      'Please complete your identity and driver\'s license verification first to browse and accept transport orders.';

  @override
  String get screenHomeUnverifiedGuardUnderReviewBody =>
      'Your verification request is currently under review. You can accept transport orders once approved.';

  @override
  String get screenHomeUnverifiedGuardVerifyBtn => 'Verify Now';

  @override
  String get screenHomeUnverifiedGuardLaterBtn => 'Later';

  @override
  String get screenHomeVerifiedOrdersReady =>
      'Opening available transport orders.';

  @override
  String get navTabHome => 'Home';

  @override
  String get navTabTrips => 'My Trips';

  @override
  String get navTabWallet => 'Wallet';

  @override
  String get navTabAccount => 'My Account';

  @override
  String get screenTripsEmptySubtitle =>
      'Your active and completed trips will appear here once started.';

  @override
  String get screenWalletBalanceLabel => 'Available Balance';

  @override
  String get screenWalletBalanceZero => '0.00 YER';

  @override
  String get screenWalletEmptySubtitle =>
      'Your trip earnings and financial transactions will appear here.';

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
  String get screenVerifyDriverTitle => 'Driver Verification';

  @override
  String get screenVerifyDriverSubtitle =>
      'Select your driver type and complete uploading your identity and license details to activate transport orders.';

  @override
  String get screenVerifyDriverBackBtn => 'Back to Home';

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
  String get errorValidationPhoneRequired => 'Please enter your mobile number.';

  @override
  String get errorValidationFieldRequired => 'This field is required.';

  @override
  String get errorValidationNameTooShort => 'Enter at least 2 characters.';

  @override
  String get errorValidationNameTooLong =>
      'Name must not exceed 50 characters.';

  @override
  String get errorValidationTermsRequired =>
      'Please agree to the Terms & Conditions to continue.';

  @override
  String get errorValidationYemenPhoneInvalid =>
      'Enter a valid 9-digit Yemeni number starting with 70, 71, 73, 77, or 78.';

  @override
  String get errorValidationPhoneInvalid =>
      'Enter a valid mobile number (8 to 12 digits).';

  @override
  String get errorValidationPasswordRequired => 'Please enter your password.';

  @override
  String get errorValidationPasswordTooShort =>
      'Password must be at least 6 characters.';

  @override
  String get errorValidationPasswordStrength =>
      'Password must be at least 8 characters using English letters or numbers.';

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
  String get bannerConnectivityOfflineTitle => 'No internet connection';

  @override
  String get bannerConnectivityOfflineSubtitle =>
      'Your work stays saved. Updates will resume once connected.';

  @override
  String get bannerConnectivityRestoredMessage =>
      'Internet connection restored.';

  @override
  String get reauthSheetTitle => 'Session Expired';

  @override
  String get reauthSheetSubtitle =>
      'Enter your password to verify your identity and continue without losing your current work.';

  @override
  String get reauthSheetPhoneLabel => 'Registered Mobile Number';

  @override
  String get reauthSheetPasswordLabel => 'Password';

  @override
  String get reauthSheetPasswordHint => 'Enter your password';

  @override
  String get reauthSheetVerifyBtn => 'Verify & Continue';

  @override
  String get reauthSheetSignOutBtn => 'Sign Out';

  @override
  String get reauthSheetSuccessMessage => 'Session restored successfully.';

  @override
  String get screenHomeRejectedTitle => 'Driver Verification Rejected';

  @override
  String get screenHomeRejectedTapHint =>
      'Tap here to view details in Notifications';

  @override
  String screenHomeApprovedGreeting(String firstName) {
    return 'Welcome $firstName, your account is verified';
  }

  @override
  String get screenHomeRejectedBodyFallback =>
      'Please review your details and attachments, then resubmit.';

  @override
  String get screenHomeRejectedBtn => 'Edit & Resubmit';

  @override
  String get screenAccountStatusRejected => 'Rejected';

  @override
  String get screenVerifyDriverFormTitle => 'Driver Verification';

  @override
  String get screenVerifyDriverStepIdentity => 'Step 1: Personal Identity';

  @override
  String get screenVerifyDriverStepLicense =>
      'Step 2: Driver License & Guarantee';

  @override
  String get screenVerifyDriverTypeLabel => 'Driver Type';

  @override
  String get screenVerifyDriverTypeIndependent => 'Independent Driver';

  @override
  String get screenVerifyDriverTypeFleet => 'Fleet Driver';

  @override
  String get screenVerifyDriverFirstNameLabel => 'First Name';

  @override
  String get screenVerifyDriverSecondNameLabel => 'Father\'s Name';

  @override
  String get screenVerifyDriverThirdNameLabel => 'Grandfather\'s Name';

  @override
  String get screenVerifyDriverLastNameLabel => 'Last Name';

  @override
  String get screenVerifyDriverNationalityLabel => 'Nationality';

  @override
  String get screenVerifyDriverIdNumberLabel => 'National ID Number';

  @override
  String get screenVerifyDriverIssuingAuthLabel => 'Issuing Authority';

  @override
  String get screenVerifyDriverIssueDateLabel => 'ID Issue Date';

  @override
  String get screenVerifyDriverExpiryDateLabel => 'ID Expiry Date';

  @override
  String get screenVerifyDriverBirthPlaceLabel => 'Place of Birth';

  @override
  String get screenVerifyDriverBirthDateLabel => 'Date of Birth';

  @override
  String get screenVerifyDriverLicenseNumberLabel => 'Driver License Number';

  @override
  String get screenVerifyDriverLicenseCategoryLabel => 'License Category';

  @override
  String get screenVerifyDriverLicenseExpiryLabel => 'License Expiry Date';

  @override
  String get screenVerifyDriverIdFrontLabel => 'National ID (Front)';

  @override
  String get screenVerifyDriverIdBackLabel => 'National ID (Back)';

  @override
  String get screenVerifyDriverSelfieLabel => 'Selfie with National ID';

  @override
  String get screenVerifyDriverLicenseFrontLabel => 'Driver License (Front)';

  @override
  String get screenVerifyDriverLicenseBackLabel => 'Driver License (Back)';

  @override
  String get screenVerifyDriverGuaranteeLabel =>
      'Commercial Guarantee (Required for Independent)';

  @override
  String get screenVerifyDriverSubmitBtn => 'Submit Verification';

  @override
  String get screenVerifyDriverResubmitBtn => 'Resubmit Verification';

  @override
  String get screenVerifyDriverLockedNote =>
      'Your driver verification request is currently under review.';

  @override
  String get screenVerifyDriverApprovedNote =>
      'Your account is verified. You can submit a document renewal update if needed.';

  @override
  String get screenVerifyDriverSubmitSuccess =>
      'Driver verification request submitted for review.';

  @override
  String get errorValidationDriverRequiredField =>
      'Please complete this required field.';

  @override
  String get errorValidationDriverExpiredDate =>
      'The selected expiry date cannot be in the past.';

  @override
  String get errorValidationDriverLicenseTooLong =>
      'License number must not exceed 12 characters.';

  @override
  String get errorValidationDriverAttachmentRequired =>
      'Please attach this required document.';

  @override
  String get errorValidationDriverNoChanges =>
      'No changes were made to the data or attachments.';

  @override
  String get dialogOfflineMessage => 'You are offline';

  @override
  String get dialogAcknowledgeBtn => 'OK';

  @override
  String get dialogSignOutConfirmTitle => 'Do you want to sign out?';

  @override
  String get dialogSignOutBackBtn => 'Back';

  @override
  String get dialogSignOutConfirmBtn => 'Confirm';

  @override
  String get dialogBackToHomeBtn => 'Back to Home';

  @override
  String get dialogDataUpdatedSuccess => 'Data updated successfully';

  @override
  String get dialogRequestUnderReview => 'The request is under review';

  @override
  String get screenVerifyUpdateDataBtn => 'Update Data';

  @override
  String get screenVerifyDriverStepType => 'Driver Type';

  @override
  String get screenVerifyDriverStepTypeTitle => 'Choose your driver path';

  @override
  String get screenVerifyDriverTypeIndependentDesc =>
      'Owner-operator or independent driver (requires commercial guarantee).';

  @override
  String get screenVerifyDriverTypeFleetDesc =>
      'Driver working under a transport company or fleet (no commercial guarantee).';

  @override
  String get screenVerifyDriverContinueBtn => 'Continue';

  @override
  String get screenVerifyDriverPreviousBtn => 'Back';

  @override
  String get screenVerifyDriverPhotoAttached => 'Photo attached';

  @override
  String get screenVerifyDriverPhotoTapToUpload =>
      'Tap to choose camera or gallery';

  @override
  String get screenVerifyDriverPhotoSourceTitle => 'Choose image source';

  @override
  String get screenVerifyDriverPhotoSourceCamera => 'Take photo with camera';

  @override
  String get screenVerifyDriverPhotoSourceGallery => 'Choose from gallery';

  @override
  String get screenVerifyDriverLicenseCatHeavy => 'Heavy Truck';

  @override
  String get screenVerifyDriverLicenseCatMedium => 'Medium Truck';

  @override
  String get screenVerifyDriverLicenseCatLight => 'Light Truck';

  @override
  String get screenVerifyDriverStepIdShort => 'Identity';

  @override
  String get screenVerifyDriverStepLicenseShort => 'License';

  @override
  String get screenVerifyDriverDateHint => 'Select date';

  @override
  String get screenVerifyDriverDateDay => 'Day';

  @override
  String get screenVerifyDriverDateMonth => 'Month';

  @override
  String get screenVerifyDriverDateYear => 'Year';

  @override
  String get screenVerifyDriverDateConfirm => 'Confirm';

  @override
  String get screenVerifyDriverDateCancel => 'Cancel';

  @override
  String get screenVerifyDriverLicenseCatPublicWorks => 'Public Works';

  @override
  String get errorValidationDriverInvalidName =>
      'Each name must be between 2 and 50 characters.';

  @override
  String get errorValidationDriverInvalidIdNumber =>
      'ID number must contain only letters, digits, or \'-\'.';

  @override
  String get errorValidationDriverUnderAge =>
      'Driver must be at least 18 years old.';

  @override
  String get errorValidationDriverIssueBeforeBirth =>
      'Issue date must be after birth date and not in the future.';

  @override
  String get errorValidationDriverExpiryBeforeIssue =>
      'Expiry date must be after issue date.';

  @override
  String get screenHomeDefaultDriverRoleName => 'Driver';

  @override
  String get screenAccountPhoneLabel => 'Phone Number';

  @override
  String get screenAccountPhoneCopied => 'Phone number copied';

  @override
  String get screenAccountSectionInfo => 'Account Details';

  @override
  String get screenAccountDriverProfile => 'Driver Profile';

  @override
  String get screenAccountNationalId => 'National ID';

  @override
  String get screenAccountDrivingLicense => 'Driving License';

  @override
  String get screenAccountCommercialGuarantee => 'Commercial Guarantee';

  @override
  String get screenAccountPrivacyTitle => 'Privacy & Security';

  @override
  String get screenAccountChangePassword => 'Change Password';

  @override
  String get screenAccountSessionsMenu => 'Manage Devices';

  @override
  String get screenAccountBiometricLogin => 'Use Biometrics to Sign In';

  @override
  String get screenAccountTerms => 'Terms & Conditions';

  @override
  String get screenAccountPrivacyPolicy => 'Privacy Policy';

  @override
  String get screenAccountPrivacyPolicyBody =>
      'Hamoola keeps your personal data, national ID, and driving license photos strictly confidential and never shares them with external parties. Attachments are isolated and used solely for verification.';

  @override
  String get screenAccountSupportTitle => 'Support & Help';

  @override
  String get screenAccountCustomerService => 'Customer Service';

  @override
  String get screenAccountSocialMedia => 'Social Media';

  @override
  String get screenAccountTollFree => 'Toll-Free Number';

  @override
  String get screenAccountServicePoints => 'Service Points';

  @override
  String get screenAccountCustomization => 'App Customization';

  @override
  String get screenAccountShareApp => 'Share Hamoola App';

  @override
  String get screenAccountFeatureSoon => 'This feature will be available soon.';

  @override
  String get screenAccountDeleteMenu => 'Request Account Deletion';

  @override
  String get screenAccountDeletionTitle => 'Request Account Deletion';

  @override
  String get screenAccountDeletionWarning =>
      'Your operations will be paused immediately upon submitting the request while reviewed by administration.';

  @override
  String get screenAccountDeletionReasonLabel => 'Reason (optional)';

  @override
  String get screenAccountDeletionReasonHint =>
      'Write your reason if desired...';

  @override
  String get screenAccountDeletionPasswordLabel => 'Confirm Current Password';

  @override
  String get screenAccountDeletionSubmitBtn => 'Submit Deletion Request';

  @override
  String get screenAccountDeletionSuccess =>
      'Account deletion request submitted.';

  @override
  String get screenChangePasswordTitle => 'Change Password';

  @override
  String get screenChangePasswordCurrentLabel => 'Current Password';

  @override
  String get screenChangePasswordNewLabel => 'New Password';

  @override
  String get screenChangePasswordConfirmLabel => 'Confirm New Password';

  @override
  String get screenChangePasswordSubmitBtn => 'Save Password';

  @override
  String get screenChangePasswordSuccess => 'Password updated successfully.';

  @override
  String get screenSessionsTitle => 'Manage Devices';

  @override
  String get screenSessionsCurrentBadge => 'Current Device';

  @override
  String get screenSessionsPrimaryBadge => 'Primary Device';

  @override
  String get screenSessionsActiveBadge => 'Active';

  @override
  String get screenSessionsRevokeBtn => 'Remove Device';

  @override
  String get screenDevicesRemoveTitle => 'Remove Device';

  @override
  String get screenDevicesRemoveSubtitle =>
      'Enter your current password to confirm removing this device and ending all of its sessions.';

  @override
  String get screenSessionsRevokeSuccess => 'Device removed successfully.';

  @override
  String get screenSessionsRevokeOthersBtn => 'Sign Out of All Other Devices';

  @override
  String get screenSessionsRevokeOthersSuccess =>
      'Signed out of all other devices while keeping them trusted.';

  @override
  String get screenSessionsSetPrimaryBtn => 'Set as Primary Device';

  @override
  String get screenSessionsSetPrimaryTitle => 'Set Primary Device';

  @override
  String get screenSessionsSetPrimarySubtitle =>
      'Enter your current password to confirm setting this device as your primary device.';

  @override
  String get screenSessionsSetPrimarySuccess =>
      'This device is now set as your primary device.';

  @override
  String screenDevicesLastLoginLabel(String date) {
    return 'Last login: $date';
  }

  @override
  String get screenDevicesPlatformAndroid => 'Android';

  @override
  String get screenDevicesPlatformIos => 'iPhone';

  @override
  String get screenDevicesPlatformWeb => 'Web';

  @override
  String get screenDevicesPlatformUnknown => 'Other Device';

  @override
  String get screenSessionsEmpty => 'No trusted devices found.';

  @override
  String get screenProfileDocSubmitBtn => 'Submit';

  @override
  String get screenProfileDocSaved =>
      'Document details saved to verification request.';

  @override
  String get screenPendingDeletionTitle => 'Account Deletion Pending';

  @override
  String get screenPendingDeletionHeading =>
      'Your Account Is Scheduled for Deletion';

  @override
  String get screenPendingDeletionBody =>
      'Your account deletion request has been submitted. You can cancel this request and restore your account before final approval.';

  @override
  String get screenPendingDeletionCancelBtn => 'Cancel Deletion Request';

  @override
  String get screenPendingDeletionCancelSuccess =>
      'Deletion request cancelled and your account is active again.';

  @override
  String get screenPendingDeletionSignOutBtn => 'Sign Out';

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
      'This account is no longer available for sign-in. You can create a new account at any time.';

  @override
  String get dialogDataFetchErrorMessage => 'Unable to fetch data';

  @override
  String get dialogRetryBtn => 'Try again';

  @override
  String get toastVerificationRejectedGeneral =>
      'Verification request rejected — check notifications';

  @override
  String toastSectionUpdateApproved(String section) {
    return 'Update approved for $section';
  }

  @override
  String toastSectionUpdateRejected(String section) {
    return 'Update rejected for $section — check notifications';
  }

  @override
  String get toastDocumentExpiringSoonGeneral =>
      'One of your documents is expiring soon — check notifications';

  @override
  String get toastDocumentExpiredGeneral =>
      'One of your documents has expired — check notifications';

  @override
  String get screenAccountBadgeApproved => 'Approved';

  @override
  String get screenAccountBadgeExpiringSoon => 'Expiring soon';

  @override
  String get screenAccountBadgeExpired => 'Expired';

  @override
  String get screenAccountUpdateDocumentBtn => 'Update Document';

  @override
  String get screenVerifyDriverAccountTitle => 'Account Verification';

  @override
  String screenVerifyDriverStepOf(int current, int total) {
    return 'Step $current of $total';
  }

  @override
  String get screenVerifyDriverSubmitShortBtn => 'Submit';

  @override
  String get screenVerifyDriverTypeChoiceTitle =>
      'Choose your work nature as a driver';

  @override
  String get screenVerifyDriverTypeIndependentCardDesc =>
      'Work on your own, drive your vehicle, and receive transport requests directly.';

  @override
  String get screenVerifyDriverTypeFleetCardTitle => 'Fleet Company Driver';

  @override
  String get screenVerifyDriverTypeFleetCardDesc =>
      'Work as a driver for a transport company and drive company vehicles.';

  @override
  String get screenVerifyDriverIdentitySectionHeading =>
      'Personal Identity Data';

  @override
  String get screenVerifyDriverFullNameSection => 'Full Name';

  @override
  String get screenVerifyDriverIdDetailsSection => 'ID Card Details';

  @override
  String get screenVerifyDriverDocTypeLabel => 'Document Type';

  @override
  String get screenVerifyDriverDocTypeNationalId => 'National ID';

  @override
  String get screenVerifyDriverIdPhotosSection => 'ID Card Photos';

  @override
  String get screenVerifyDriverIdFrontSubtitle =>
      'Take a clear front photo of your ID';

  @override
  String get screenVerifyDriverIdBackSubtitle =>
      'Take a clear back photo of your ID';

  @override
  String get screenVerifyDriverSelfieSubtitle =>
      'Take a clear selfie holding your ID card';

  @override
  String get screenVerifyDriverLicenseSectionHeading =>
      'Driving License Details';

  @override
  String get screenVerifyDriverLicenseFrontSubtitle =>
      'Tap to attach front license photo';

  @override
  String get screenVerifyDriverLicenseBackSubtitle =>
      'Tap to attach back license photo';

  @override
  String get screenVerifyDriverGuaranteeTitle =>
      'Commercial Guarantee Document';

  @override
  String get screenVerifyDriverGuaranteeSubtitle =>
      'Tap to attach commercial guarantee';

  @override
  String get screenVerifyDriverPhotoReplaceBtn => 'Replace';

  @override
  String get screenVerifyDriverPhotoDeleteBtn => 'Delete';

  @override
  String get screenVerifyDriverPhotoLoadError => 'Unable to load photo';

  @override
  String get commonCountryYemen => 'Yemen';

  @override
  String get screenOtpDeviceVerificationHeading => 'Verify Device';

  @override
  String get screenOtpDeviceVerificationCta => 'Verify & Sign In';

  @override
  String errorRateLimitWithSeconds(int seconds) {
    return 'Too many attempts. Please wait $seconds seconds and try again.';
  }

  @override
  String get errorRateLimitGeneric =>
      'Too many attempts. Please wait a moment and try again.';
}
