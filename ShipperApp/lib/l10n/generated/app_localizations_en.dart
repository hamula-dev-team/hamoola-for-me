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
  String get screenHomeDefaultShipperName => 'Ahmed Mohammed';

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
  String get navTabHome => 'Home';

  @override
  String get navTabShipments => 'My Shipments';

  @override
  String get navTabWallet => 'Wallet';

  @override
  String get navTabAccount => 'My Account';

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
}
