// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'hamoola_auth_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class HamoolaAuthLocalizationsEn extends HamoolaAuthLocalizations {
  HamoolaAuthLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get authLoginTitle => 'Sign In';

  @override
  String get authRegisterTitle => 'Create Account';

  @override
  String get authOtpLabel => 'Verification Code';

  @override
  String get regWelcomeTitle => 'Welcome to Hamoola';

  @override
  String get regScreenTitle => 'Create your account';

  @override
  String get regFullNamePlaceholder => 'Full Name';

  @override
  String get regPhonePlaceholder => 'Phone Number';

  @override
  String get regCountryYemen => 'Yemen';

  @override
  String get regTermsAgree => 'I agree to the Terms and Conditions';

  @override
  String get regTermsScreenTitle => 'Terms and Conditions';

  @override
  String get regTermsAgreedBadge => 'Approved';

  @override
  String get regTermsNotAgreedHint =>
      'Tap to review and agree to the Terms and Conditions';

  @override
  String get regSubmitButton => 'Create Account';

  @override
  String get regAlreadyHaveAccount => 'Already have an account?';

  @override
  String get regLoginLink => 'Sign In';

  @override
  String get regTollFree => 'Toll-Free';

  @override
  String get regCustomerService => 'Customer Service';

  @override
  String get regSupportNotConfigured => 'Support contact is not configured yet';

  @override
  String get regValidationNameRequired => 'Please enter your full name.';

  @override
  String get regValidationNameTooShort =>
      'Full name must be at least 3 characters.';

  @override
  String get regValidationNameTooLong =>
      'Full name must not exceed 200 characters.';

  @override
  String get regValidationNameInvalidChars =>
      'Full name must contain valid letters only.';

  @override
  String get regValidationPhoneRequired => 'Please enter your phone number.';

  @override
  String get regValidationPhoneInvalid =>
      'Please enter a valid Yemeni phone number (+967).';

  @override
  String get regValidationTermsRequired =>
      'You must agree to the Terms and Conditions to continue.';

  @override
  String get regSubmissionUnavailable =>
      'Registration submission is not connected to the backend yet.';
}
