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
}
