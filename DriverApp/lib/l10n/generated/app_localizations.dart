import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
  ];

  /// Application title used by the OS task switcher.
  ///
  /// In en, this message translates to:
  /// **'Hamoula Driver'**
  String get appTitle;

  /// Brand name displayed next to the Hamoula logo in the header.
  ///
  /// In en, this message translates to:
  /// **'Hamoula'**
  String get appBrandName;

  /// Language toggle pill button label on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'عربي / EN'**
  String get screenLoginLanguageSwitch;

  /// Accessibility label for the language toggle pill on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Switch language between Arabic and English'**
  String get screenLoginLanguageSwitchSemantics;

  /// Main hero heading on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Welcome back to Hamoula'**
  String get screenLoginHeroTitle;

  /// Hero subtitle on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Sign in to start your trips and manage transport orders'**
  String get screenLoginHeroSubtitle;

  /// Floating label for mobile number field on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Mobile Number'**
  String get screenLoginPhoneLabel;

  /// Placeholder hint for Yemeni mobile number field on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'77X XXX XXX'**
  String get screenLoginPhoneHint;

  /// Accessibility label for the country code selector on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Select country dial code'**
  String get screenLoginCountrySelectorSemantics;

  /// Title of the country code modal bottom sheet on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Select Country Code'**
  String get screenLoginCountrySheetTitle;

  /// Country name for Yemen (+967) in the country selector sheet.
  ///
  /// In en, this message translates to:
  /// **'Yemen'**
  String get screenLoginCountryYemen;

  /// Country name for Saudi Arabia (+966) in the country selector sheet.
  ///
  /// In en, this message translates to:
  /// **'Saudi Arabia'**
  String get screenLoginCountrySaudi;

  /// Country name for UAE (+971) in the country selector sheet.
  ///
  /// In en, this message translates to:
  /// **'United Arab Emirates'**
  String get screenLoginCountryUae;

  /// Country name for Oman (+968) in the country selector sheet.
  ///
  /// In en, this message translates to:
  /// **'Oman'**
  String get screenLoginCountryOman;

  /// Floating label for password input field on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get screenLoginPasswordLabel;

  /// Placeholder hint for password input field on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Enter your password'**
  String get screenLoginPasswordHint;

  /// Accessibility label for revealing password on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Show password'**
  String get screenLoginPasswordShowSemantics;

  /// Accessibility label for hiding password on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Hide password'**
  String get screenLoginPasswordHideSemantics;

  /// Forgot password link below password field on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Forgot Password?'**
  String get screenLoginForgotPassword;

  /// Primary CTA button text on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Sign In'**
  String get screenLoginSubmitBtn;

  /// Confirmation message shown when LoginScreen form passes sequential validation.
  ///
  /// In en, this message translates to:
  /// **'Credentials verified. Proceeding to sign in.'**
  String get screenLoginValidationReadyMessage;

  /// Prompt text before Create New Account link on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Don\'t have an account? '**
  String get screenLoginRegisterPrompt;

  /// Clickable registration link on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Create New Account'**
  String get screenLoginRegisterLink;

  /// Divider label above the two support cards on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Or contact support'**
  String get screenLoginSupportDivider;

  /// Label on the toll-free phone support card on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Toll-Free Number'**
  String get screenLoginSupportTollFree;

  /// Label on the WhatsApp support card on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp'**
  String get screenLoginSupportWhatsapp;

  /// Feedback shown when launching phone dialer or WhatsApp fails.
  ///
  /// In en, this message translates to:
  /// **'Unable to open the support channel on this device.'**
  String get screenLoginSupportLaunchFailed;

  /// Main hero heading on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Welcome to Hamoula'**
  String get screenRegisterHeroTitle;

  /// Hero subtitle on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Create your driver account now'**
  String get screenRegisterHeroSubtitle;

  /// Section header above the 2x2 name fields grid on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Enter your name as shown on your ID'**
  String get screenRegisterIdentitySectionTitle;

  /// Floating label for first name field on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'First Name'**
  String get screenRegisterFirstNameLabel;

  /// Placeholder hint for first name field on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'First Name'**
  String get screenRegisterFirstNameHint;

  /// Floating label for second name field on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Second Name'**
  String get screenRegisterSecondNameLabel;

  /// Placeholder hint for second name field on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Second Name'**
  String get screenRegisterSecondNameHint;

  /// Floating label for third name field on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Third Name'**
  String get screenRegisterThirdNameLabel;

  /// Placeholder hint for third name field on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Third Name'**
  String get screenRegisterThirdNameHint;

  /// Floating label for last/family name field on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Last Name'**
  String get screenRegisterLastNameLabel;

  /// Placeholder hint for last/family name field on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Last Name / Family Name'**
  String get screenRegisterLastNameHint;

  /// Prefix text before the clickable terms link on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'I agree to the '**
  String get screenRegisterTermsPrefix;

  /// Clickable terms link text on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Terms & Conditions'**
  String get screenRegisterTermsLink;

  /// Accessibility label for the circular agreement toggle on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Agree to Terms and Conditions'**
  String get screenRegisterTermsToggleSemantics;

  /// Title of the Terms & Conditions preview modal on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Terms & Conditions'**
  String get screenRegisterTermsModalTitle;

  /// Terms summary body inside the Terms & Conditions preview modal on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'By creating a Hamoula Driver account, you confirm that your personal identity details, driving credentials, and mobile number are accurate and belong to you. Transport assignments, trip execution, and carrier settlements are subject to Hamoula verification, road safety standards, and platform policies.'**
  String get screenRegisterTermsModalBody;

  /// Primary action button inside the Terms & Conditions modal.
  ///
  /// In en, this message translates to:
  /// **'Agree & Close'**
  String get screenRegisterTermsModalAcceptBtn;

  /// Secondary close button inside the Terms & Conditions modal.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get screenRegisterTermsModalCloseBtn;

  /// Primary CTA button text on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Create Account'**
  String get screenRegisterSubmitBtn;

  /// Confirmation message shown when Driver RegisterScreen passes sequential validation.
  ///
  /// In en, this message translates to:
  /// **'All details are valid. Proceeding to create your driver account.'**
  String get screenRegisterValidationReadyMessage;

  /// Prompt text before Sign In link on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Already have an account? '**
  String get screenRegisterLoginPrompt;

  /// Clickable Sign In navigation link on Driver RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Sign In'**
  String get screenRegisterLoginLink;

  /// Hero heading on Driver OtpVerificationScreen for registration.
  ///
  /// In en, this message translates to:
  /// **'Verify Mobile Number'**
  String get screenOtpRegistrationHeading;

  /// Hero heading on Driver OtpVerificationScreen for password reset.
  ///
  /// In en, this message translates to:
  /// **'Reset Password'**
  String get screenOtpPasswordResetHeading;

  /// Subtitle on Driver OtpVerificationScreen below the hero heading.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-digit verification code sent to your number'**
  String get screenOtpSubtitle;

  /// Non-clickable countdown text while the 5-minute OTP resend timer is active.
  ///
  /// In en, this message translates to:
  /// **'Resend code in {time}'**
  String screenOtpResendCountdown(String time);

  /// Interactive resend button shown on Driver OtpVerificationScreen when timer ends.
  ///
  /// In en, this message translates to:
  /// **'Resend Code'**
  String get screenOtpResendBtn;

  /// Feedback shown after tapping Resend Code on Driver OtpVerificationScreen.
  ///
  /// In en, this message translates to:
  /// **'A new verification code has been sent.'**
  String get screenOtpResendSuccess;

  /// Primary CTA button text on Driver OtpVerificationScreen for registration.
  ///
  /// In en, this message translates to:
  /// **'Verify Code'**
  String get screenOtpRegistrationCta;

  /// Primary CTA button text on Driver OtpVerificationScreen for password reset.
  ///
  /// In en, this message translates to:
  /// **'Verify & Continue'**
  String get screenOtpPasswordResetCta;

  /// Single validation error shown when fewer than 6 OTP digits are entered.
  ///
  /// In en, this message translates to:
  /// **'Please enter the complete 6-digit verification code'**
  String get screenOtpIncompleteError;

  /// Accessibility label for each of the 6 OTP digit boxes.
  ///
  /// In en, this message translates to:
  /// **'Verification code digit {index}'**
  String screenOtpDigitSemantics(int index);

  /// Heading on Driver SetPasswordScreen when creating a new account.
  ///
  /// In en, this message translates to:
  /// **'Set Password'**
  String get screenSetPasswordCreateHeading;

  /// Subtitle on Driver SetPasswordScreen when creating a new account.
  ///
  /// In en, this message translates to:
  /// **'Create a strong password to protect your Hamoula account'**
  String get screenSetPasswordCreateSubtitle;

  /// CTA button on Driver SetPasswordScreen when creating a new account.
  ///
  /// In en, this message translates to:
  /// **'Save & Continue'**
  String get screenSetPasswordCreateCta;

  /// Heading on Driver SetPasswordScreen when resetting password.
  ///
  /// In en, this message translates to:
  /// **'Set New Password'**
  String get screenSetPasswordResetHeading;

  /// Subtitle on Driver SetPasswordScreen when resetting password.
  ///
  /// In en, this message translates to:
  /// **'Enter your new account password and confirm it to continue'**
  String get screenSetPasswordResetSubtitle;

  /// CTA button on Driver SetPasswordScreen when resetting password.
  ///
  /// In en, this message translates to:
  /// **'Save New Password'**
  String get screenSetPasswordResetCta;

  /// Floating label for the password field on Driver SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get screenSetPasswordLabel;

  /// Placeholder hint for the password field on Driver SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Enter your password'**
  String get screenSetPasswordHint;

  /// Floating label for the confirm password field on Driver SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Confirm Password'**
  String get screenSetPasswordConfirmLabel;

  /// Placeholder hint for the confirm password field on Driver SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Re-enter your password'**
  String get screenSetPasswordConfirmHint;

  /// Password strength helper hint on Driver SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'• At least 8 characters (letters and numbers)'**
  String get screenSetPasswordHelper;

  /// Confirmation message shown after resetting driver password.
  ///
  /// In en, this message translates to:
  /// **'Your new password has been saved. Please sign in.'**
  String get screenSetPasswordResetSuccess;

  /// Title on the temporary Driver /home placeholder screen.
  ///
  /// In en, this message translates to:
  /// **'Driver Home'**
  String get screenHomePlaceholderTitle;

  /// Greeting prefix shown before the driver name on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Hello, '**
  String get screenHomeGreetingPrefix;

  /// Default driver name shown in HomeScreen greeting when none is set.
  ///
  /// In en, this message translates to:
  /// **'Ahmed Mohammed'**
  String get screenHomeDefaultDriverName;

  /// Accessibility label for the notification bell button on Driver HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get screenHomeNotificationsSemantics;

  /// Feedback shown when tapping the notification bell while empty.
  ///
  /// In en, this message translates to:
  /// **'No new notifications right now.'**
  String get screenHomeNotificationsEmpty;

  /// Title of the unverified driver card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Your account is not verified yet'**
  String get screenHomeUnverifiedTitle;

  /// Body description of the unverified driver card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Complete your identity and driver\'s license details to receive transport orders and start your trips.'**
  String get screenHomeUnverifiedBody;

  /// Primary action button inside the unverified driver card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Verify Your Account Now'**
  String get screenHomeUnverifiedBtn;

  /// Title of the under-review driver status card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Verification Request Under Review'**
  String get screenHomeUnderReviewTitle;

  /// Body description of the under-review driver status card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Your identity and driver\'s license details are currently under review. We will notify you once activated.'**
  String get screenHomeUnderReviewBody;

  /// Quick action card label for available transport orders on Driver HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Available Orders'**
  String get screenHomeActionAvailableOrders;

  /// Quick action card label for active trips on Driver HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'My Active Trips'**
  String get screenHomeActionMyTrips;

  /// Section title above the activity summary card on Driver HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Activity Summary'**
  String get screenHomeActivityTitle;

  /// Empty state title inside the activity summary card on Driver HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'No trips currently'**
  String get screenHomeEmptyTitle;

  /// Empty state subtitle inside the activity summary card on Driver HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Your latest trips and their statuses will appear here'**
  String get screenHomeEmptySubtitle;

  /// Modal title shown when tapping Available Orders while unverified.
  ///
  /// In en, this message translates to:
  /// **'Account Verification Required'**
  String get screenHomeUnverifiedGuardTitle;

  /// Modal body shown when tapping Available Orders while UNVERIFIED.
  ///
  /// In en, this message translates to:
  /// **'Please complete your identity and driver\'s license verification first to browse and accept transport orders.'**
  String get screenHomeUnverifiedGuardBody;

  /// Modal body shown when tapping Available Orders while UNDER_REVIEW.
  ///
  /// In en, this message translates to:
  /// **'Your verification request is currently under review. You can accept transport orders once approved.'**
  String get screenHomeUnverifiedGuardUnderReviewBody;

  /// Primary CTA button in the unverified orders guard modal.
  ///
  /// In en, this message translates to:
  /// **'Verify Now'**
  String get screenHomeUnverifiedGuardVerifyBtn;

  /// Dismiss button in the unverified orders guard modal.
  ///
  /// In en, this message translates to:
  /// **'Later'**
  String get screenHomeUnverifiedGuardLaterBtn;

  /// Feedback shown when an ACTIVE driver taps Available Orders.
  ///
  /// In en, this message translates to:
  /// **'Opening available transport orders.'**
  String get screenHomeVerifiedOrdersReady;

  /// Bottom navigation label for the Home tab.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navTabHome;

  /// Bottom navigation label for the My Trips tab.
  ///
  /// In en, this message translates to:
  /// **'My Trips'**
  String get navTabTrips;

  /// Bottom navigation label for the Wallet tab.
  ///
  /// In en, this message translates to:
  /// **'Wallet'**
  String get navTabWallet;

  /// Bottom navigation label for the My Account tab.
  ///
  /// In en, this message translates to:
  /// **'My Account'**
  String get navTabAccount;

  /// Empty state subtitle on the My Trips tab.
  ///
  /// In en, this message translates to:
  /// **'Your active and completed trips will appear here once started.'**
  String get screenTripsEmptySubtitle;

  /// Label above the wallet balance on the Wallet tab.
  ///
  /// In en, this message translates to:
  /// **'Available Balance'**
  String get screenWalletBalanceLabel;

  /// Default zero balance display on the Wallet tab.
  ///
  /// In en, this message translates to:
  /// **'0.00 YER'**
  String get screenWalletBalanceZero;

  /// Empty state subtitle on the Wallet tab.
  ///
  /// In en, this message translates to:
  /// **'Your trip earnings and financial transactions will appear here.'**
  String get screenWalletEmptySubtitle;

  /// Language row label inside the My Account tab.
  ///
  /// In en, this message translates to:
  /// **'App Language'**
  String get screenAccountLanguageLabel;

  /// Verification status row label inside the My Account tab.
  ///
  /// In en, this message translates to:
  /// **'Account Status'**
  String get screenAccountStatusLabel;

  /// Account status text for UNVERIFIED.
  ///
  /// In en, this message translates to:
  /// **'Unverified'**
  String get screenAccountStatusUnverified;

  /// Account status text for UNDER_REVIEW.
  ///
  /// In en, this message translates to:
  /// **'Under Review'**
  String get screenAccountStatusUnderReview;

  /// Account status text for ACTIVE.
  ///
  /// In en, this message translates to:
  /// **'Verified & Active'**
  String get screenAccountStatusActive;

  /// Sign out button inside the My Account tab.
  ///
  /// In en, this message translates to:
  /// **'Sign Out'**
  String get screenAccountSignOutBtn;

  /// Title on the /verify-driver placeholder screen.
  ///
  /// In en, this message translates to:
  /// **'Driver Verification'**
  String get screenVerifyDriverTitle;

  /// Subtitle on the /verify-driver placeholder screen.
  ///
  /// In en, this message translates to:
  /// **'Select your driver type and complete uploading your identity and license details to activate transport orders.'**
  String get screenVerifyDriverSubtitle;

  /// Button to return to HomeScreen from /verify-driver.
  ///
  /// In en, this message translates to:
  /// **'Back to Home'**
  String get screenVerifyDriverBackBtn;

  /// Title on the PasswordReset placeholder screen.
  ///
  /// In en, this message translates to:
  /// **'Reset Password'**
  String get screenPasswordResetTitle;

  /// Subtitle on the PasswordReset placeholder screen.
  ///
  /// In en, this message translates to:
  /// **'We will send a verification code (OTP) to reset your password.'**
  String get screenPasswordResetSubtitle;

  /// Displays the prefilled mobile number passed from LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Target mobile number: {phone}'**
  String screenPasswordResetPhonePreview(String phone);

  /// Prompt shown on PasswordReset screen when no phone number was entered.
  ///
  /// In en, this message translates to:
  /// **'Enter your registered mobile number to receive an OTP.'**
  String get screenPasswordResetNoPhoneHint;

  /// Button to return to LoginScreen from PasswordReset screen.
  ///
  /// In en, this message translates to:
  /// **'Back to Sign In'**
  String get screenPasswordResetBackToLoginBtn;

  /// Validation error when mobile number is empty.
  ///
  /// In en, this message translates to:
  /// **'Please enter your mobile number.'**
  String get errorValidationPhoneRequired;

  /// Generic required field validation error.
  ///
  /// In en, this message translates to:
  /// **'This field is required.'**
  String get errorValidationFieldRequired;

  /// Validation error when an identity name part is shorter than 2 characters.
  ///
  /// In en, this message translates to:
  /// **'Enter at least 2 characters.'**
  String get errorValidationNameTooShort;

  /// Validation error when user taps Create Account without accepting terms.
  ///
  /// In en, this message translates to:
  /// **'Please agree to the Terms & Conditions to continue.'**
  String get errorValidationTermsRequired;

  /// Validation error for invalid Yemeni mobile number when +967 is selected.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid 9-digit Yemeni number starting with 70, 71, 73, 77, or 78.'**
  String get errorValidationYemenPhoneInvalid;

  /// Validation error for non-Yemen mobile number format.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid mobile number (8 to 12 digits).'**
  String get errorValidationPhoneInvalid;

  /// Validation error when password input is empty.
  ///
  /// In en, this message translates to:
  /// **'Please enter your password.'**
  String get errorValidationPasswordRequired;

  /// Validation error when password is shorter than 6 characters.
  ///
  /// In en, this message translates to:
  /// **'Password must be at least 6 characters.'**
  String get errorValidationPasswordTooShort;

  /// Validation error when new password does not meet 8+ char alphanumeric rule.
  ///
  /// In en, this message translates to:
  /// **'Password must be at least 8 characters and include letters and numbers.'**
  String get errorValidationPasswordStrength;

  /// Validation error when confirm password field is empty.
  ///
  /// In en, this message translates to:
  /// **'Please confirm your password.'**
  String get errorValidationConfirmPasswordRequired;

  /// Validation error when confirm password does not match password.
  ///
  /// In en, this message translates to:
  /// **'Passwords do not match.'**
  String get errorValidationPasswordsDoNotMatch;

  /// Centralized offline network error message.
  ///
  /// In en, this message translates to:
  /// **'No internet connection. Please check your network and try again.'**
  String get errorNetworkOffline;

  /// Centralized network timeout error message.
  ///
  /// In en, this message translates to:
  /// **'The request timed out. Please try again.'**
  String get errorNetworkTimeout;

  /// Centralized HTTP 401 unauthorized error message.
  ///
  /// In en, this message translates to:
  /// **'Your session has expired. Please sign in again.'**
  String get errorHttpUnauthorized;

  /// Centralized HTTP 403 forbidden error message.
  ///
  /// In en, this message translates to:
  /// **'You do not have permission to perform this action.'**
  String get errorHttpForbidden;

  /// Centralized HTTP 404 not found error message.
  ///
  /// In en, this message translates to:
  /// **'The requested resource could not be found.'**
  String get errorHttpNotFound;

  /// Centralized HTTP 409 conflict error message.
  ///
  /// In en, this message translates to:
  /// **'A data conflict occurred. Please refresh and try again.'**
  String get errorHttpConflict;

  /// Centralized HTTP 500 server error message.
  ///
  /// In en, this message translates to:
  /// **'A server error occurred. Please try again shortly.'**
  String get errorHttpServerError;

  /// Centralized fallback unknown error message.
  ///
  /// In en, this message translates to:
  /// **'An unexpected error occurred. Please try again.'**
  String get errorUnknown;

  /// Banner title shown at top of DriverApp when device loses connectivity.
  ///
  /// In en, this message translates to:
  /// **'No internet connection'**
  String get bannerConnectivityOfflineTitle;

  /// Banner subtitle explaining saved work stays safe while offline.
  ///
  /// In en, this message translates to:
  /// **'Your work stays saved. Updates will resume once connected.'**
  String get bannerConnectivityOfflineSubtitle;

  /// Feedback shown when network connectivity returns.
  ///
  /// In en, this message translates to:
  /// **'Internet connection restored.'**
  String get bannerConnectivityRestoredMessage;

  /// Title of the in-context re-authentication modal sheet when session cannot refresh silently.
  ///
  /// In en, this message translates to:
  /// **'Session Expired'**
  String get reauthSheetTitle;

  /// Subtitle inside the in-context re-authentication modal sheet.
  ///
  /// In en, this message translates to:
  /// **'Enter your password to verify your identity and continue without losing your current work.'**
  String get reauthSheetSubtitle;

  /// Read-only label displaying the user phone number inside re-authentication modal.
  ///
  /// In en, this message translates to:
  /// **'Registered Mobile Number'**
  String get reauthSheetPhoneLabel;

  /// Password field label inside the re-authentication modal.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get reauthSheetPasswordLabel;

  /// Password placeholder hint inside the re-authentication modal.
  ///
  /// In en, this message translates to:
  /// **'Enter your password'**
  String get reauthSheetPasswordHint;

  /// Primary confirm CTA inside the re-authentication modal.
  ///
  /// In en, this message translates to:
  /// **'Verify & Continue'**
  String get reauthSheetVerifyBtn;

  /// Secondary non-blocking sign out button inside the re-authentication modal.
  ///
  /// In en, this message translates to:
  /// **'Sign Out'**
  String get reauthSheetSignOutBtn;

  /// Success message shown after re-authentication completes.
  ///
  /// In en, this message translates to:
  /// **'Session restored successfully.'**
  String get reauthSheetSuccessMessage;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
