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

  /// No description provided for @errorValidationNameTooLong.
  ///
  /// In en, this message translates to:
  /// **'Name must not exceed 50 characters.'**
  String get errorValidationNameTooLong;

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
  /// **'Password must be at least 8 characters using English letters or numbers.'**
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

  /// Title on home banner when driver verification was rejected.
  ///
  /// In en, this message translates to:
  /// **'Driver Verification Rejected'**
  String get screenHomeRejectedTitle;

  /// No description provided for @screenHomeRejectedTapHint.
  ///
  /// In en, this message translates to:
  /// **'Tap here to view details in Notifications'**
  String get screenHomeRejectedTapHint;

  /// No description provided for @screenHomeApprovedGreeting.
  ///
  /// In en, this message translates to:
  /// **'Welcome {firstName}, your account is verified'**
  String screenHomeApprovedGreeting(String firstName);

  /// Fallback body on home banner when rejection reason is empty.
  ///
  /// In en, this message translates to:
  /// **'Please review your details and attachments, then resubmit.'**
  String get screenHomeRejectedBodyFallback;

  /// CTA button on home banner when rejected.
  ///
  /// In en, this message translates to:
  /// **'Edit & Resubmit'**
  String get screenHomeRejectedBtn;

  /// Rejected status label in account view.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get screenAccountStatusRejected;

  /// Title for driver verification form.
  ///
  /// In en, this message translates to:
  /// **'Driver Verification'**
  String get screenVerifyDriverFormTitle;

  /// Step 1 header.
  ///
  /// In en, this message translates to:
  /// **'Step 1: Personal Identity'**
  String get screenVerifyDriverStepIdentity;

  /// Step 2 header.
  ///
  /// In en, this message translates to:
  /// **'Step 2: Driver License & Guarantee'**
  String get screenVerifyDriverStepLicense;

  /// Driver type selector label.
  ///
  /// In en, this message translates to:
  /// **'Driver Type'**
  String get screenVerifyDriverTypeLabel;

  /// Independent driver option.
  ///
  /// In en, this message translates to:
  /// **'Independent Driver'**
  String get screenVerifyDriverTypeIndependent;

  /// Fleet driver option.
  ///
  /// In en, this message translates to:
  /// **'Fleet Driver'**
  String get screenVerifyDriverTypeFleet;

  /// First name label.
  ///
  /// In en, this message translates to:
  /// **'First Name'**
  String get screenVerifyDriverFirstNameLabel;

  /// Second name label.
  ///
  /// In en, this message translates to:
  /// **'Father\'s Name'**
  String get screenVerifyDriverSecondNameLabel;

  /// Third name label.
  ///
  /// In en, this message translates to:
  /// **'Grandfather\'s Name'**
  String get screenVerifyDriverThirdNameLabel;

  /// Last name label.
  ///
  /// In en, this message translates to:
  /// **'Last Name'**
  String get screenVerifyDriverLastNameLabel;

  /// Nationality label.
  ///
  /// In en, this message translates to:
  /// **'Nationality'**
  String get screenVerifyDriverNationalityLabel;

  /// National ID number label.
  ///
  /// In en, this message translates to:
  /// **'National ID Number'**
  String get screenVerifyDriverIdNumberLabel;

  /// Issuing authority label.
  ///
  /// In en, this message translates to:
  /// **'Issuing Authority'**
  String get screenVerifyDriverIssuingAuthLabel;

  /// ID issue date label.
  ///
  /// In en, this message translates to:
  /// **'ID Issue Date'**
  String get screenVerifyDriverIssueDateLabel;

  /// ID expiry date label.
  ///
  /// In en, this message translates to:
  /// **'ID Expiry Date'**
  String get screenVerifyDriverExpiryDateLabel;

  /// Place of birth label.
  ///
  /// In en, this message translates to:
  /// **'Place of Birth'**
  String get screenVerifyDriverBirthPlaceLabel;

  /// Date of birth label.
  ///
  /// In en, this message translates to:
  /// **'Date of Birth'**
  String get screenVerifyDriverBirthDateLabel;

  /// License number label.
  ///
  /// In en, this message translates to:
  /// **'Driver License Number'**
  String get screenVerifyDriverLicenseNumberLabel;

  /// License category label.
  ///
  /// In en, this message translates to:
  /// **'License Category'**
  String get screenVerifyDriverLicenseCategoryLabel;

  /// License expiry date label.
  ///
  /// In en, this message translates to:
  /// **'License Expiry Date'**
  String get screenVerifyDriverLicenseExpiryLabel;

  /// ID front photo label.
  ///
  /// In en, this message translates to:
  /// **'National ID (Front)'**
  String get screenVerifyDriverIdFrontLabel;

  /// ID back photo label.
  ///
  /// In en, this message translates to:
  /// **'National ID (Back)'**
  String get screenVerifyDriverIdBackLabel;

  /// Selfie photo label.
  ///
  /// In en, this message translates to:
  /// **'Selfie with National ID'**
  String get screenVerifyDriverSelfieLabel;

  /// Driver license front photo label.
  ///
  /// In en, this message translates to:
  /// **'Driver License (Front)'**
  String get screenVerifyDriverLicenseFrontLabel;

  /// Driver license back photo label.
  ///
  /// In en, this message translates to:
  /// **'Driver License (Back)'**
  String get screenVerifyDriverLicenseBackLabel;

  /// Commercial guarantee photo label.
  ///
  /// In en, this message translates to:
  /// **'Commercial Guarantee (Required for Independent)'**
  String get screenVerifyDriverGuaranteeLabel;

  /// Submit button.
  ///
  /// In en, this message translates to:
  /// **'Submit Verification'**
  String get screenVerifyDriverSubmitBtn;

  /// Resubmit button.
  ///
  /// In en, this message translates to:
  /// **'Resubmit Verification'**
  String get screenVerifyDriverResubmitBtn;

  /// Locked for review notice.
  ///
  /// In en, this message translates to:
  /// **'Your driver verification request is currently under review.'**
  String get screenVerifyDriverLockedNote;

  /// Already verified notice.
  ///
  /// In en, this message translates to:
  /// **'Your account is verified. You can submit a document renewal update if needed.'**
  String get screenVerifyDriverApprovedNote;

  /// Submit success message.
  ///
  /// In en, this message translates to:
  /// **'Driver verification request submitted for review.'**
  String get screenVerifyDriverSubmitSuccess;

  /// Sequential validation required field message.
  ///
  /// In en, this message translates to:
  /// **'Please complete this required field.'**
  String get errorValidationDriverRequiredField;

  /// Sequential validation expired date message.
  ///
  /// In en, this message translates to:
  /// **'The selected expiry date cannot be in the past.'**
  String get errorValidationDriverExpiredDate;

  /// No description provided for @errorValidationDriverLicenseTooLong.
  ///
  /// In en, this message translates to:
  /// **'License number must not exceed 12 characters.'**
  String get errorValidationDriverLicenseTooLong;

  /// Sequential validation missing attachment message.
  ///
  /// In en, this message translates to:
  /// **'Please attach this required document.'**
  String get errorValidationDriverAttachmentRequired;

  /// No changes to submit error.
  ///
  /// In en, this message translates to:
  /// **'No changes were made to the data or attachments.'**
  String get errorValidationDriverNoChanges;

  /// Rule 20 offline modal message.
  ///
  /// In en, this message translates to:
  /// **'You are offline'**
  String get dialogOfflineMessage;

  /// Rule 20 single acknowledgement button.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get dialogAcknowledgeBtn;

  /// No description provided for @dialogSignOutConfirmTitle.
  ///
  /// In en, this message translates to:
  /// **'Do you want to sign out?'**
  String get dialogSignOutConfirmTitle;

  /// No description provided for @dialogSignOutBackBtn.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get dialogSignOutBackBtn;

  /// No description provided for @dialogSignOutConfirmBtn.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get dialogSignOutConfirmBtn;

  /// No description provided for @dialogBackToHomeBtn.
  ///
  /// In en, this message translates to:
  /// **'Back to Home'**
  String get dialogBackToHomeBtn;

  /// No description provided for @dialogDataUpdatedSuccess.
  ///
  /// In en, this message translates to:
  /// **'Data updated successfully'**
  String get dialogDataUpdatedSuccess;

  /// No description provided for @dialogRequestUnderReview.
  ///
  /// In en, this message translates to:
  /// **'The request is under review'**
  String get dialogRequestUnderReview;

  /// No description provided for @screenVerifyUpdateDataBtn.
  ///
  /// In en, this message translates to:
  /// **'Update Data'**
  String get screenVerifyUpdateDataBtn;

  /// Stepper label for driver type selection.
  ///
  /// In en, this message translates to:
  /// **'Driver Type'**
  String get screenVerifyDriverStepType;

  /// Heading for driver type step.
  ///
  /// In en, this message translates to:
  /// **'Choose your driver path'**
  String get screenVerifyDriverStepTypeTitle;

  /// Description for independent driver option.
  ///
  /// In en, this message translates to:
  /// **'Owner-operator or independent driver (requires commercial guarantee).'**
  String get screenVerifyDriverTypeIndependentDesc;

  /// Description for fleet driver option.
  ///
  /// In en, this message translates to:
  /// **'Driver working under a transport company or fleet (no commercial guarantee).'**
  String get screenVerifyDriverTypeFleetDesc;

  /// Wizard next step button.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get screenVerifyDriverContinueBtn;

  /// Wizard previous step button.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get screenVerifyDriverPreviousBtn;

  /// Status label when photo is attached.
  ///
  /// In en, this message translates to:
  /// **'Photo attached'**
  String get screenVerifyDriverPhotoAttached;

  /// Prompt on empty photo upload card.
  ///
  /// In en, this message translates to:
  /// **'Tap to choose camera or gallery'**
  String get screenVerifyDriverPhotoTapToUpload;

  /// Bottom sheet title for photo source.
  ///
  /// In en, this message translates to:
  /// **'Choose image source'**
  String get screenVerifyDriverPhotoSourceTitle;

  /// Camera option.
  ///
  /// In en, this message translates to:
  /// **'Take photo with camera'**
  String get screenVerifyDriverPhotoSourceCamera;

  /// Gallery option.
  ///
  /// In en, this message translates to:
  /// **'Choose from gallery'**
  String get screenVerifyDriverPhotoSourceGallery;

  /// Heavy truck license category.
  ///
  /// In en, this message translates to:
  /// **'Heavy Truck'**
  String get screenVerifyDriverLicenseCatHeavy;

  /// Medium truck license category.
  ///
  /// In en, this message translates to:
  /// **'Medium Truck'**
  String get screenVerifyDriverLicenseCatMedium;

  /// Light truck license category.
  ///
  /// In en, this message translates to:
  /// **'Light Truck'**
  String get screenVerifyDriverLicenseCatLight;

  /// Short stepper label for identity step.
  ///
  /// In en, this message translates to:
  /// **'Identity'**
  String get screenVerifyDriverStepIdShort;

  /// Short stepper label for license step.
  ///
  /// In en, this message translates to:
  /// **'License'**
  String get screenVerifyDriverStepLicenseShort;

  /// Placeholder text for empty date field.
  ///
  /// In en, this message translates to:
  /// **'Select date'**
  String get screenVerifyDriverDateHint;

  /// Day wheel column header.
  ///
  /// In en, this message translates to:
  /// **'Day'**
  String get screenVerifyDriverDateDay;

  /// Month wheel column header.
  ///
  /// In en, this message translates to:
  /// **'Month'**
  String get screenVerifyDriverDateMonth;

  /// Year wheel column header.
  ///
  /// In en, this message translates to:
  /// **'Year'**
  String get screenVerifyDriverDateYear;

  /// Date picker confirm button.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get screenVerifyDriverDateConfirm;

  /// Date picker cancel button.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get screenVerifyDriverDateCancel;

  /// Public works license category.
  ///
  /// In en, this message translates to:
  /// **'Public Works'**
  String get screenVerifyDriverLicenseCatPublicWorks;

  /// Name length validation.
  ///
  /// In en, this message translates to:
  /// **'Each name must be between 2 and 50 characters.'**
  String get errorValidationDriverInvalidName;

  /// ID number format validation.
  ///
  /// In en, this message translates to:
  /// **'ID number must contain only letters, digits, or \'-\'.'**
  String get errorValidationDriverInvalidIdNumber;

  /// Minimum legal age validation.
  ///
  /// In en, this message translates to:
  /// **'Driver must be at least 18 years old.'**
  String get errorValidationDriverUnderAge;

  /// Issue date vs birth date validation.
  ///
  /// In en, this message translates to:
  /// **'Issue date must be after birth date and not in the future.'**
  String get errorValidationDriverIssueBeforeBirth;

  /// Expiry date vs issue date validation.
  ///
  /// In en, this message translates to:
  /// **'Expiry date must be after issue date.'**
  String get errorValidationDriverExpiryBeforeIssue;

  /// Default fallback label on Driver Account hero card.
  ///
  /// In en, this message translates to:
  /// **'Driver'**
  String get screenHomeDefaultDriverRoleName;

  /// Phone number label on Account hero card.
  ///
  /// In en, this message translates to:
  /// **'Phone Number'**
  String get screenAccountPhoneLabel;

  /// SnackBar when phone number is copied.
  ///
  /// In en, this message translates to:
  /// **'Phone number copied'**
  String get screenAccountPhoneCopied;

  /// Section title above Driver Profile accordion.
  ///
  /// In en, this message translates to:
  /// **'Account Details'**
  String get screenAccountSectionInfo;

  /// Driver Profile accordion header.
  ///
  /// In en, this message translates to:
  /// **'Driver Profile'**
  String get screenAccountDriverProfile;

  /// National ID menu item inside Driver Profile.
  ///
  /// In en, this message translates to:
  /// **'National ID'**
  String get screenAccountNationalId;

  /// Driving License menu item inside Driver Profile.
  ///
  /// In en, this message translates to:
  /// **'Driving License'**
  String get screenAccountDrivingLicense;

  /// Commercial Guarantee menu item inside Driver Profile.
  ///
  /// In en, this message translates to:
  /// **'Commercial Guarantee'**
  String get screenAccountCommercialGuarantee;

  /// Privacy & Security accordion header.
  ///
  /// In en, this message translates to:
  /// **'Privacy & Security'**
  String get screenAccountPrivacyTitle;

  /// Change password menu item.
  ///
  /// In en, this message translates to:
  /// **'Change Password'**
  String get screenAccountChangePassword;

  /// Manage devices menu item.
  ///
  /// In en, this message translates to:
  /// **'Manage Devices'**
  String get screenAccountSessionsMenu;

  /// Biometric login toggle.
  ///
  /// In en, this message translates to:
  /// **'Use Biometrics to Sign In'**
  String get screenAccountBiometricLogin;

  /// Terms & Conditions menu item.
  ///
  /// In en, this message translates to:
  /// **'Terms & Conditions'**
  String get screenAccountTerms;

  /// Privacy Policy menu item.
  ///
  /// In en, this message translates to:
  /// **'Privacy Policy'**
  String get screenAccountPrivacyPolicy;

  /// Privacy Policy sheet body.
  ///
  /// In en, this message translates to:
  /// **'Hamoola keeps your personal data, national ID, and driving license photos strictly confidential and never shares them with external parties. Attachments are isolated and used solely for verification.'**
  String get screenAccountPrivacyPolicyBody;

  /// Support & Help accordion header.
  ///
  /// In en, this message translates to:
  /// **'Support & Help'**
  String get screenAccountSupportTitle;

  /// Customer service menu item.
  ///
  /// In en, this message translates to:
  /// **'Customer Service'**
  String get screenAccountCustomerService;

  /// Social media menu item.
  ///
  /// In en, this message translates to:
  /// **'Social Media'**
  String get screenAccountSocialMedia;

  /// Toll-free menu item.
  ///
  /// In en, this message translates to:
  /// **'Toll-Free Number'**
  String get screenAccountTollFree;

  /// Service points menu item.
  ///
  /// In en, this message translates to:
  /// **'Service Points'**
  String get screenAccountServicePoints;

  /// Customization accordion header.
  ///
  /// In en, this message translates to:
  /// **'App Customization'**
  String get screenAccountCustomization;

  /// Share app menu item.
  ///
  /// In en, this message translates to:
  /// **'Share Hamoola App'**
  String get screenAccountShareApp;

  /// Coming soon snackbar message.
  ///
  /// In en, this message translates to:
  /// **'This feature will be available soon.'**
  String get screenAccountFeatureSoon;

  /// Account deletion action label.
  ///
  /// In en, this message translates to:
  /// **'Request Account Deletion'**
  String get screenAccountDeleteMenu;

  /// Account deletion screen title.
  ///
  /// In en, this message translates to:
  /// **'Request Account Deletion'**
  String get screenAccountDeletionTitle;

  /// Account deletion warning text.
  ///
  /// In en, this message translates to:
  /// **'Your operations will be paused immediately upon submitting the request while reviewed by administration.'**
  String get screenAccountDeletionWarning;

  /// Deletion reason label.
  ///
  /// In en, this message translates to:
  /// **'Reason (optional)'**
  String get screenAccountDeletionReasonLabel;

  /// Deletion reason hint.
  ///
  /// In en, this message translates to:
  /// **'Write your reason if desired...'**
  String get screenAccountDeletionReasonHint;

  /// Current password confirmation label.
  ///
  /// In en, this message translates to:
  /// **'Confirm Current Password'**
  String get screenAccountDeletionPasswordLabel;

  /// Submit deletion request button.
  ///
  /// In en, this message translates to:
  /// **'Submit Deletion Request'**
  String get screenAccountDeletionSubmitBtn;

  /// Deletion request success message.
  ///
  /// In en, this message translates to:
  /// **'Account deletion request submitted.'**
  String get screenAccountDeletionSuccess;

  /// Change password screen title.
  ///
  /// In en, this message translates to:
  /// **'Change Password'**
  String get screenChangePasswordTitle;

  /// Current password field label.
  ///
  /// In en, this message translates to:
  /// **'Current Password'**
  String get screenChangePasswordCurrentLabel;

  /// New password field label.
  ///
  /// In en, this message translates to:
  /// **'New Password'**
  String get screenChangePasswordNewLabel;

  /// Confirm new password field label.
  ///
  /// In en, this message translates to:
  /// **'Confirm New Password'**
  String get screenChangePasswordConfirmLabel;

  /// Save password button.
  ///
  /// In en, this message translates to:
  /// **'Save Password'**
  String get screenChangePasswordSubmitBtn;

  /// Password updated message.
  ///
  /// In en, this message translates to:
  /// **'Password updated successfully.'**
  String get screenChangePasswordSuccess;

  /// Manage devices screen title.
  ///
  /// In en, this message translates to:
  /// **'Manage Devices'**
  String get screenSessionsTitle;

  /// Badge for current device.
  ///
  /// In en, this message translates to:
  /// **'Current Device'**
  String get screenSessionsCurrentBadge;

  /// Badge for primary device.
  ///
  /// In en, this message translates to:
  /// **'Primary Device'**
  String get screenSessionsPrimaryBadge;

  /// Badge for device with an active session.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get screenSessionsActiveBadge;

  /// Remove trusted device button.
  ///
  /// In en, this message translates to:
  /// **'Remove Device'**
  String get screenSessionsRevokeBtn;

  /// Remove trusted device dialog title.
  ///
  /// In en, this message translates to:
  /// **'Remove Device'**
  String get screenDevicesRemoveTitle;

  /// Remove trusted device dialog subtitle.
  ///
  /// In en, this message translates to:
  /// **'Enter your current password to confirm removing this device and ending all of its sessions.'**
  String get screenDevicesRemoveSubtitle;

  /// Device removed message.
  ///
  /// In en, this message translates to:
  /// **'Device removed successfully.'**
  String get screenSessionsRevokeSuccess;

  /// Sign out of all other devices button.
  ///
  /// In en, this message translates to:
  /// **'Sign Out of All Other Devices'**
  String get screenSessionsRevokeOthersBtn;

  /// Signed out of other devices message.
  ///
  /// In en, this message translates to:
  /// **'Signed out of all other devices while keeping them trusted.'**
  String get screenSessionsRevokeOthersSuccess;

  /// Set current device as primary button.
  ///
  /// In en, this message translates to:
  /// **'Set as Primary Device'**
  String get screenSessionsSetPrimaryBtn;

  /// Set primary device dialog title.
  ///
  /// In en, this message translates to:
  /// **'Set Primary Device'**
  String get screenSessionsSetPrimaryTitle;

  /// Set primary device dialog subtitle.
  ///
  /// In en, this message translates to:
  /// **'Enter your current password to confirm setting this device as your primary device.'**
  String get screenSessionsSetPrimarySubtitle;

  /// Primary device updated message.
  ///
  /// In en, this message translates to:
  /// **'This device is now set as your primary device.'**
  String get screenSessionsSetPrimarySuccess;

  /// Last login timestamp label on device card.
  ///
  /// In en, this message translates to:
  /// **'Last login: {date}'**
  String screenDevicesLastLoginLabel(String date);

  /// Android platform label.
  ///
  /// In en, this message translates to:
  /// **'Android'**
  String get screenDevicesPlatformAndroid;

  /// iOS platform label.
  ///
  /// In en, this message translates to:
  /// **'iPhone'**
  String get screenDevicesPlatformIos;

  /// Web platform label.
  ///
  /// In en, this message translates to:
  /// **'Web'**
  String get screenDevicesPlatformWeb;

  /// Fallback platform label.
  ///
  /// In en, this message translates to:
  /// **'Other Device'**
  String get screenDevicesPlatformUnknown;

  /// Empty trusted devices message.
  ///
  /// In en, this message translates to:
  /// **'No trusted devices found.'**
  String get screenSessionsEmpty;

  /// Submit button on driver profile document screen.
  ///
  /// In en, this message translates to:
  /// **'Submit'**
  String get screenProfileDocSubmitBtn;

  /// Success message after submitting driver profile document.
  ///
  /// In en, this message translates to:
  /// **'Document details saved to verification request.'**
  String get screenProfileDocSaved;

  /// Pending deletion screen title.
  ///
  /// In en, this message translates to:
  /// **'Account Deletion Pending'**
  String get screenPendingDeletionTitle;

  /// Pending deletion heading.
  ///
  /// In en, this message translates to:
  /// **'Your Account Is Scheduled for Deletion'**
  String get screenPendingDeletionHeading;

  /// Pending deletion explanation text.
  ///
  /// In en, this message translates to:
  /// **'Your account deletion request has been submitted. You can cancel this request and restore your account before final approval.'**
  String get screenPendingDeletionBody;

  /// Button to cancel pending account deletion.
  ///
  /// In en, this message translates to:
  /// **'Cancel Deletion Request'**
  String get screenPendingDeletionCancelBtn;

  /// Success message after cancelling deletion.
  ///
  /// In en, this message translates to:
  /// **'Deletion request cancelled and your account is active again.'**
  String get screenPendingDeletionCancelSuccess;

  /// Sign out button on pending deletion screen.
  ///
  /// In en, this message translates to:
  /// **'Sign Out'**
  String get screenPendingDeletionSignOutBtn;

  /// Back to login button on security block screen.
  ///
  /// In en, this message translates to:
  /// **'Back to Sign In'**
  String get screenSecurityBlockBackToLogin;

  /// Forgot password button on locked security block screen.
  ///
  /// In en, this message translates to:
  /// **'Forgot Password?'**
  String get screenSecurityBlockForgotPassword;

  /// Create new account button on deleted security block screen.
  ///
  /// In en, this message translates to:
  /// **'Create New Account'**
  String get screenSecurityBlockCreateAccount;

  /// Locked security block title.
  ///
  /// In en, this message translates to:
  /// **'Sign-In Temporarily Restricted'**
  String get screenSecurityBlockLockedTitle;

  /// Locked security block subtitle.
  ///
  /// In en, this message translates to:
  /// **'Sign-in attempts have been temporarily paused for security. Please try again later or reset your password.'**
  String get screenSecurityBlockLockedSubtitle;

  /// Remaining lockout countdown in minutes.
  ///
  /// In en, this message translates to:
  /// **'Time remaining: {minutes} min'**
  String screenSecurityBlockLockedCountdown(int minutes);

  /// Banned security block title.
  ///
  /// In en, this message translates to:
  /// **'Account Restricted'**
  String get screenSecurityBlockBannedTitle;

  /// Banned security block subtitle.
  ///
  /// In en, this message translates to:
  /// **'Access to this account has been restricted. Please contact support for assistance.'**
  String get screenSecurityBlockBannedSubtitle;

  /// Suspended security block title.
  ///
  /// In en, this message translates to:
  /// **'Portal Access Suspended'**
  String get screenSecurityBlockSuspendedTitle;

  /// Suspended security block subtitle.
  ///
  /// In en, this message translates to:
  /// **'Access to this portal is temporarily suspended. Please contact support.'**
  String get screenSecurityBlockSuspendedSubtitle;

  /// Revoked security block title.
  ///
  /// In en, this message translates to:
  /// **'Portal Access Revoked'**
  String get screenSecurityBlockRevokedTitle;

  /// Revoked security block subtitle.
  ///
  /// In en, this message translates to:
  /// **'This account is no longer authorized to access this portal.'**
  String get screenSecurityBlockRevokedSubtitle;

  /// Deleted security block title.
  ///
  /// In en, this message translates to:
  /// **'Account Inactive'**
  String get screenSecurityBlockDeletedTitle;

  /// Deleted security block subtitle.
  ///
  /// In en, this message translates to:
  /// **'This account is no longer available for sign-in. You can create a new account at any time.'**
  String get screenSecurityBlockDeletedSubtitle;

  /// Rule 17 centered modal message when initial data fetch fails offline.
  ///
  /// In en, this message translates to:
  /// **'Unable to fetch data'**
  String get dialogDataFetchErrorMessage;

  /// Rule 17 dismiss-only retry button label on offline and data-fetch failure modals.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get dialogRetryBtn;

  /// One-time general home toast when verification is rejected.
  ///
  /// In en, this message translates to:
  /// **'Verification request rejected — check notifications'**
  String get toastVerificationRejectedGeneral;

  /// One-time home toast when a post-approval section update is approved.
  ///
  /// In en, this message translates to:
  /// **'Update approved for {section}'**
  String toastSectionUpdateApproved(String section);

  /// One-time general home toast when a post-approval section update is rejected.
  ///
  /// In en, this message translates to:
  /// **'Update rejected for {section} — check notifications'**
  String toastSectionUpdateRejected(String section);

  /// One-time general home toast when a document is expiring soon.
  ///
  /// In en, this message translates to:
  /// **'One of your documents is expiring soon — check notifications'**
  String get toastDocumentExpiringSoonGeneral;

  /// One-time general home toast when a document has expired.
  ///
  /// In en, this message translates to:
  /// **'One of your documents has expired — check notifications'**
  String get toastDocumentExpiredGeneral;

  /// Concise approved badge in Driver Profile.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get screenAccountBadgeApproved;

  /// Concise expiring soon badge in Driver Profile.
  ///
  /// In en, this message translates to:
  /// **'Expiring soon'**
  String get screenAccountBadgeExpiringSoon;

  /// Concise expired badge in Driver Profile.
  ///
  /// In en, this message translates to:
  /// **'Expired'**
  String get screenAccountBadgeExpired;

  /// Action button to update an expiring, expired, or retry-rejected document.
  ///
  /// In en, this message translates to:
  /// **'Update Document'**
  String get screenAccountUpdateDocumentBtn;

  /// AppBar title on VerifyDriverScreen.
  ///
  /// In en, this message translates to:
  /// **'Account Verification'**
  String get screenVerifyDriverAccountTitle;

  /// Wizard step progress indicator.
  ///
  /// In en, this message translates to:
  /// **'Step {current} of {total}'**
  String screenVerifyDriverStepOf(int current, int total);

  /// Primary submit button label on VerifyDriverScreen.
  ///
  /// In en, this message translates to:
  /// **'Submit'**
  String get screenVerifyDriverSubmitShortBtn;

  /// Heading for driver type selection step.
  ///
  /// In en, this message translates to:
  /// **'Choose your work nature as a driver'**
  String get screenVerifyDriverTypeChoiceTitle;

  /// Description for independent driver card.
  ///
  /// In en, this message translates to:
  /// **'Work on your own, drive your vehicle, and receive transport requests directly.'**
  String get screenVerifyDriverTypeIndependentCardDesc;

  /// Title for fleet driver card.
  ///
  /// In en, this message translates to:
  /// **'Fleet Company Driver'**
  String get screenVerifyDriverTypeFleetCardTitle;

  /// Description for fleet driver card.
  ///
  /// In en, this message translates to:
  /// **'Work as a driver for a transport company and drive company vehicles.'**
  String get screenVerifyDriverTypeFleetCardDesc;

  /// Heading for personal identity step.
  ///
  /// In en, this message translates to:
  /// **'Personal Identity Data'**
  String get screenVerifyDriverIdentitySectionHeading;

  /// Section card title for full name.
  ///
  /// In en, this message translates to:
  /// **'Full Name'**
  String get screenVerifyDriverFullNameSection;

  /// Section card title for ID card details.
  ///
  /// In en, this message translates to:
  /// **'ID Card Details'**
  String get screenVerifyDriverIdDetailsSection;

  /// Read-only document type label.
  ///
  /// In en, this message translates to:
  /// **'Document Type'**
  String get screenVerifyDriverDocTypeLabel;

  /// Read-only document type value for national ID.
  ///
  /// In en, this message translates to:
  /// **'National ID'**
  String get screenVerifyDriverDocTypeNationalId;

  /// Section card title for ID card photos.
  ///
  /// In en, this message translates to:
  /// **'ID Card Photos'**
  String get screenVerifyDriverIdPhotosSection;

  /// Subtitle for front ID photo slot.
  ///
  /// In en, this message translates to:
  /// **'Take a clear front photo of your ID'**
  String get screenVerifyDriverIdFrontSubtitle;

  /// Subtitle for back ID photo slot.
  ///
  /// In en, this message translates to:
  /// **'Take a clear back photo of your ID'**
  String get screenVerifyDriverIdBackSubtitle;

  /// Subtitle for selfie with ID photo slot.
  ///
  /// In en, this message translates to:
  /// **'Take a clear selfie holding your ID card'**
  String get screenVerifyDriverSelfieSubtitle;

  /// Heading for driving license step.
  ///
  /// In en, this message translates to:
  /// **'Driving License Details'**
  String get screenVerifyDriverLicenseSectionHeading;

  /// Subtitle for front license photo slot.
  ///
  /// In en, this message translates to:
  /// **'Tap to attach front license photo'**
  String get screenVerifyDriverLicenseFrontSubtitle;

  /// Subtitle for back license photo slot.
  ///
  /// In en, this message translates to:
  /// **'Tap to attach back license photo'**
  String get screenVerifyDriverLicenseBackSubtitle;

  /// Title for commercial guarantee photo slot.
  ///
  /// In en, this message translates to:
  /// **'Commercial Guarantee Document'**
  String get screenVerifyDriverGuaranteeTitle;

  /// Subtitle for commercial guarantee photo slot.
  ///
  /// In en, this message translates to:
  /// **'Tap to attach commercial guarantee'**
  String get screenVerifyDriverGuaranteeSubtitle;

  /// Button label to replace an attached photo.
  ///
  /// In en, this message translates to:
  /// **'Replace'**
  String get screenVerifyDriverPhotoReplaceBtn;

  /// Button label to delete an attached photo.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get screenVerifyDriverPhotoDeleteBtn;

  /// Fallback text when protected photo stream fails to load.
  ///
  /// In en, this message translates to:
  /// **'Unable to load photo'**
  String get screenVerifyDriverPhotoLoadError;

  /// Fallback country/nationality label for Yemen.
  ///
  /// In en, this message translates to:
  /// **'Yemen'**
  String get commonCountryYemen;

  /// Heading on OTP verification screen when verifying a new device.
  ///
  /// In en, this message translates to:
  /// **'Verify Device'**
  String get screenOtpDeviceVerificationHeading;

  /// Primary CTA button on OTP verification screen for device verification.
  ///
  /// In en, this message translates to:
  /// **'Verify & Sign In'**
  String get screenOtpDeviceVerificationCta;

  /// Rate limit message when HTTP 429 includes Retry-After seconds.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Please wait {seconds} seconds and try again.'**
  String errorRateLimitWithSeconds(int seconds);

  /// Rate limit message when HTTP 429 does not include a valid Retry-After header.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Please wait a moment and try again.'**
  String get errorRateLimitGeneric;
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
