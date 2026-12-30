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
  /// **'Hamoula Shipper'**
  String get appTitle;

  /// Brand name displayed next to the Hamoula logo in the header.
  ///
  /// In en, this message translates to:
  /// **'Hamoula'**
  String get appBrandName;

  /// Language toggle pill button label on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'عربي / EN'**
  String get screenRegisterLanguageSwitch;

  /// Accessibility label for the language toggle pill on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Switch language between Arabic and English'**
  String get screenRegisterLanguageSwitchSemantics;

  /// Main hero heading on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Welcome to Hamoula'**
  String get screenRegisterHeroTitle;

  /// Hero subtitle on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Create your account now'**
  String get screenRegisterHeroSubtitle;

  /// Section header above the 2x2 name fields grid on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Enter your name as shown on your ID'**
  String get screenRegisterIdentitySectionTitle;

  /// Floating label for first name field on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'First Name'**
  String get screenRegisterFirstNameLabel;

  /// Placeholder hint for first name field on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'First Name'**
  String get screenRegisterFirstNameHint;

  /// Floating label for second name field on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Second Name'**
  String get screenRegisterSecondNameLabel;

  /// Placeholder hint for second name field on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Second Name'**
  String get screenRegisterSecondNameHint;

  /// Floating label for third name field on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Third Name'**
  String get screenRegisterThirdNameLabel;

  /// Placeholder hint for third name field on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Third Name'**
  String get screenRegisterThirdNameHint;

  /// Floating label for surname/family name field on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Last Name'**
  String get screenRegisterLastNameLabel;

  /// Placeholder hint for surname/family name field on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Last Name / Family Name'**
  String get screenRegisterLastNameHint;

  /// Floating label for mobile number field on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Mobile Number'**
  String get screenRegisterPhoneLabel;

  /// Placeholder hint for Yemeni mobile number field on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'77X XXX XXX'**
  String get screenRegisterPhoneHint;

  /// Accessibility label for the country code selector on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Select country dial code'**
  String get screenRegisterCountrySelectorSemantics;

  /// Title of the country code modal bottom sheet on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Select Country Code'**
  String get screenRegisterCountrySheetTitle;

  /// Country name for Yemen (+967) in the country selector sheet.
  ///
  /// In en, this message translates to:
  /// **'Yemen'**
  String get screenRegisterCountryYemen;

  /// Country name for Saudi Arabia (+966) in the country selector sheet.
  ///
  /// In en, this message translates to:
  /// **'Saudi Arabia'**
  String get screenRegisterCountrySaudi;

  /// Country name for UAE (+971) in the country selector sheet.
  ///
  /// In en, this message translates to:
  /// **'United Arab Emirates'**
  String get screenRegisterCountryUae;

  /// Country name for Oman (+968) in the country selector sheet.
  ///
  /// In en, this message translates to:
  /// **'Oman'**
  String get screenRegisterCountryOman;

  /// Prefix text before the clickable terms link on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'I agree to the '**
  String get screenRegisterTermsPrefix;

  /// Clickable terms link text on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Terms & Conditions'**
  String get screenRegisterTermsLink;

  /// Accessibility label for the circular agreement toggle on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Agree to Terms and Conditions'**
  String get screenRegisterTermsToggleSemantics;

  /// Title of the Terms & Conditions preview modal opened from RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Terms & Conditions'**
  String get screenRegisterTermsModalTitle;

  /// Summary body inside the Terms & Conditions preview modal on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'By creating a Hamoula Shipper account, you confirm that your identity details and mobile number are accurate and belong to you. Shipments, carrier bookings, and electronic waybills are subject to Hamoula platform verification, safety standards, and applicable transport regulations.'**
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

  /// Primary CTA button text on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Create Account'**
  String get screenRegisterSubmitBtn;

  /// Confirmation message shown when RegisterScreen form passes client validation.
  ///
  /// In en, this message translates to:
  /// **'All details are valid. Proceeding to create your account.'**
  String get screenRegisterValidationReadyMessage;

  /// Prefix prompt before the Login link on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Already have an account? '**
  String get screenRegisterLoginPrompt;

  /// Clickable Login navigation link on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Sign In'**
  String get screenRegisterLoginLink;

  /// Divider label above the two support cards on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Or contact support'**
  String get screenRegisterSupportDivider;

  /// Label on the toll-free phone support card on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Toll-Free Number'**
  String get screenRegisterSupportTollFree;

  /// Label on the WhatsApp support card on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp'**
  String get screenRegisterSupportWhatsapp;

  /// Feedback shown when launching phone dialer or WhatsApp fails on RegisterScreen.
  ///
  /// In en, this message translates to:
  /// **'Unable to open the support channel on this device.'**
  String get screenRegisterSupportLaunchFailed;

  /// Main hero heading on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Welcome back to Hamoula'**
  String get screenLoginHeroTitle;

  /// Hero subtitle on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Sign in to continue and manage your shipments'**
  String get screenLoginHeroSubtitle;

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

  /// Forgot password action link below the password field on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Forgot Password?'**
  String get screenLoginForgotPassword;

  /// Primary CTA button text on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Sign In'**
  String get screenLoginSubmitBtn;

  /// Prompt text before Create New Account link on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Don\'t have an account? '**
  String get screenLoginRegisterPrompt;

  /// Clickable registration navigation link on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Create New Account'**
  String get screenLoginRegisterLink;

  /// Confirmation message shown when LoginScreen form passes sequential validation.
  ///
  /// In en, this message translates to:
  /// **'Credentials verified. Proceeding to sign in.'**
  String get screenLoginValidationReadyMessage;

  /// Title on the PasswordResetScreen (PASSWORD_RESET OTP flow).
  ///
  /// In en, this message translates to:
  /// **'Reset Password'**
  String get screenPasswordResetTitle;

  /// Subtitle on the PasswordResetScreen.
  ///
  /// In en, this message translates to:
  /// **'We will send a verification code (OTP) to reset your password.'**
  String get screenPasswordResetSubtitle;

  /// Displays the prefilled mobile number passed from LoginScreen to PasswordResetScreen.
  ///
  /// In en, this message translates to:
  /// **'Target mobile number: {phone}'**
  String screenPasswordResetPhonePreview(String phone);

  /// Prompt shown on PasswordResetScreen when no phone number was entered beforehand.
  ///
  /// In en, this message translates to:
  /// **'Enter your registered mobile number to receive an OTP.'**
  String get screenPasswordResetNoPhoneHint;

  /// Button to return to LoginScreen from PasswordResetScreen.
  ///
  /// In en, this message translates to:
  /// **'Back to Sign In'**
  String get screenPasswordResetBackToLoginBtn;

  /// Hero heading on OtpVerificationScreen when verifying registration.
  ///
  /// In en, this message translates to:
  /// **'Verify Mobile Number'**
  String get screenOtpRegistrationHeading;

  /// Hero heading on OtpVerificationScreen when verifying password reset.
  ///
  /// In en, this message translates to:
  /// **'Reset Password'**
  String get screenOtpPasswordResetHeading;

  /// Subtitle on OtpVerificationScreen below the hero heading.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-digit verification code sent to your number'**
  String get screenOtpSubtitle;

  /// Non-clickable countdown text while the 5-minute OTP resend timer is active.
  ///
  /// In en, this message translates to:
  /// **'Resend code in {time}'**
  String screenOtpResendCountdown(String time);

  /// Interactive resend button shown on OtpVerificationScreen when countdown reaches 00:00.
  ///
  /// In en, this message translates to:
  /// **'Resend Code'**
  String get screenOtpResendBtn;

  /// Feedback shown after tapping Resend Code on OtpVerificationScreen.
  ///
  /// In en, this message translates to:
  /// **'A new verification code has been sent.'**
  String get screenOtpResendSuccess;

  /// Primary CTA button text on OtpVerificationScreen for registration flow.
  ///
  /// In en, this message translates to:
  /// **'Verify Code'**
  String get screenOtpRegistrationCta;

  /// Primary CTA button text on OtpVerificationScreen for password reset flow.
  ///
  /// In en, this message translates to:
  /// **'Verify & Continue'**
  String get screenOtpPasswordResetCta;

  /// Single validation error shown when fewer than 6 OTP digits are entered.
  ///
  /// In en, this message translates to:
  /// **'Please enter the complete 6-digit verification code'**
  String get screenOtpIncompleteError;

  /// Confirmation feedback when all 6 OTP digits are submitted.
  ///
  /// In en, this message translates to:
  /// **'Verification code confirmed.'**
  String get screenOtpVerifiedSuccess;

  /// Accessibility label for each of the 6 OTP digit input boxes.
  ///
  /// In en, this message translates to:
  /// **'Verification code digit {index}'**
  String screenOtpDigitSemantics(int index);

  /// Heading on SetPasswordScreen when creating a new account.
  ///
  /// In en, this message translates to:
  /// **'Set Password'**
  String get screenSetPasswordCreateHeading;

  /// Subtitle on SetPasswordScreen when creating a new account.
  ///
  /// In en, this message translates to:
  /// **'Create a strong password to protect your Hamoula account'**
  String get screenSetPasswordCreateSubtitle;

  /// CTA button on SetPasswordScreen when creating a new account.
  ///
  /// In en, this message translates to:
  /// **'Save & Continue'**
  String get screenSetPasswordCreateCta;

  /// Heading on SetPasswordScreen when resetting password.
  ///
  /// In en, this message translates to:
  /// **'Set New Password'**
  String get screenSetPasswordResetHeading;

  /// Subtitle on SetPasswordScreen when resetting password.
  ///
  /// In en, this message translates to:
  /// **'Enter a new password for your account and confirm it to continue'**
  String get screenSetPasswordResetSubtitle;

  /// CTA button on SetPasswordScreen when resetting password.
  ///
  /// In en, this message translates to:
  /// **'Save New Password'**
  String get screenSetPasswordResetCta;

  /// Label for the password field on SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get screenSetPasswordLabel;

  /// Placeholder hint for the password field on SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Enter your password'**
  String get screenSetPasswordHint;

  /// Label for the confirm password field on SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Confirm Password'**
  String get screenSetPasswordConfirmLabel;

  /// Placeholder hint for the confirm password field on SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Re-enter your password'**
  String get screenSetPasswordConfirmHint;

  /// Password strength helper text on SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'• At least 8 characters (letters and numbers)'**
  String get screenSetPasswordHelper;

  /// Confirmation message shown after saving a new password in reset flow.
  ///
  /// In en, this message translates to:
  /// **'Your new password has been saved. Please sign in.'**
  String get screenSetPasswordResetSuccess;

  /// Greeting prefix shown before the shipper name in HomeScreen top bar.
  ///
  /// In en, this message translates to:
  /// **'Hello, '**
  String get screenHomeGreetingPrefix;

  /// Default shipper name displayed in HomeScreen greeting when none is set.
  ///
  /// In en, this message translates to:
  /// **'Shipper'**
  String get screenHomeDefaultShipperName;

  /// Accessibility label for the notification bell button on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get screenHomeNotificationsSemantics;

  /// Feedback shown when tapping the notification bell while empty.
  ///
  /// In en, this message translates to:
  /// **'No new notifications right now.'**
  String get screenHomeNotificationsEmpty;

  /// Title of the unverified account banner card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Your account is not verified yet'**
  String get screenHomeUnverifiedTitle;

  /// Body description of the unverified account banner card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Complete your personal identity details to create shipment requests and receive offers.'**
  String get screenHomeUnverifiedBody;

  /// Primary action button inside the unverified account banner card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Verify Your Account Now'**
  String get screenHomeUnverifiedBtn;

  /// Title of the under-review status card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Verification Request Under Review'**
  String get screenHomeUnderReviewTitle;

  /// Body description of the under-review status card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Your identity verification request is currently under review. You will be notified once activated.'**
  String get screenHomeUnderReviewBody;

  /// Quick action card label for creating a new shipment on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'New Shipment Request'**
  String get screenHomeActionNewShipment;

  /// Quick action card label for viewing active shipments on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'My Active Shipments'**
  String get screenHomeActionMyShipments;

  /// Section title above the activity summary card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Activity Summary'**
  String get screenHomeActivityTitle;

  /// Empty state title inside the activity summary card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'No shipments currently'**
  String get screenHomeEmptyTitle;

  /// Empty state subtitle inside the activity summary card on HomeScreen.
  ///
  /// In en, this message translates to:
  /// **'Your latest shipments and their live statuses will appear here'**
  String get screenHomeEmptySubtitle;

  /// Dialog title shown when tapping New Shipment Request while unverified.
  ///
  /// In en, this message translates to:
  /// **'Account Verification Required'**
  String get screenHomeUnverifiedGuardTitle;

  /// Dialog message shown when tapping New Shipment Request while UNVERIFIED.
  ///
  /// In en, this message translates to:
  /// **'Please verify your personal identity first to create shipment requests and receive carrier offers.'**
  String get screenHomeUnverifiedGuardBody;

  /// Dialog message shown when tapping New Shipment Request while UNDER_REVIEW.
  ///
  /// In en, this message translates to:
  /// **'Your verification request is under review. You will be able to create shipment requests as soon as it is approved.'**
  String get screenHomeUnverifiedGuardUnderReviewBody;

  /// Primary CTA in the unverified shipment guard dialog.
  ///
  /// In en, this message translates to:
  /// **'Verify Now'**
  String get screenHomeUnverifiedGuardVerifyBtn;

  /// Dismiss button in the unverified shipment guard dialog.
  ///
  /// In en, this message translates to:
  /// **'Later'**
  String get screenHomeUnverifiedGuardLaterBtn;

  /// Feedback shown when an ACTIVE shipper taps New Shipment Request.
  ///
  /// In en, this message translates to:
  /// **'Opening new shipment request flow.'**
  String get screenHomeVerifiedCreateReady;

  /// Bottom navigation label for the Home tab.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navTabHome;

  /// Bottom navigation label for the My Shipments tab.
  ///
  /// In en, this message translates to:
  /// **'My Shipments'**
  String get navTabShipments;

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

  /// Empty state subtitle on the My Shipments tab.
  ///
  /// In en, this message translates to:
  /// **'Active and past shipments will be listed here once created.'**
  String get screenShipmentsEmptySubtitle;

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
  /// **'Your shipment payments and wallet transactions will appear here.'**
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

  /// Account status badge text for UNVERIFIED.
  ///
  /// In en, this message translates to:
  /// **'Unverified'**
  String get screenAccountStatusUnverified;

  /// Account status badge text for UNDER_REVIEW.
  ///
  /// In en, this message translates to:
  /// **'Under Review'**
  String get screenAccountStatusUnderReview;

  /// Account status badge text for ACTIVE.
  ///
  /// In en, this message translates to:
  /// **'Verified & Active'**
  String get screenAccountStatusActive;

  /// Sign out button inside the My Account tab.
  ///
  /// In en, this message translates to:
  /// **'Sign Out'**
  String get screenAccountSignOutBtn;

  /// Title on the /verify-identity placeholder screen.
  ///
  /// In en, this message translates to:
  /// **'Identity Verification'**
  String get screenVerifyIdentityTitle;

  /// Subtitle on the /verify-identity placeholder screen.
  ///
  /// In en, this message translates to:
  /// **'Upload your personal identity details here to activate shipment creation.'**
  String get screenVerifyIdentitySubtitle;

  /// Button to return to HomeScreen from /verify-identity.
  ///
  /// In en, this message translates to:
  /// **'Back to Home'**
  String get screenVerifyIdentityBackBtn;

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

  /// Validation error when mobile number is empty.
  ///
  /// In en, this message translates to:
  /// **'Please enter your mobile number.'**
  String get errorValidationPhoneRequired;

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

  /// Validation error when user taps Create Account without accepting terms.
  ///
  /// In en, this message translates to:
  /// **'Please agree to the Terms & Conditions to continue.'**
  String get errorValidationTermsRequired;

  /// Validation error when password input is empty on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Please enter your password.'**
  String get errorValidationPasswordRequired;

  /// Validation error when password is shorter than 6 characters on LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Password must be at least 6 characters.'**
  String get errorValidationPasswordTooShort;

  /// Validation error when new password on SetPasswordScreen does not meet strength rules.
  ///
  /// In en, this message translates to:
  /// **'Password must be at least 8 characters using English letters or numbers.'**
  String get errorValidationPasswordStrength;

  /// Validation error when confirm password field is empty on SetPasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Please confirm your password.'**
  String get errorValidationConfirmPasswordRequired;

  /// Validation error when confirm password does not match password on SetPasswordScreen.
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

  /// Centralized HTTP 429 rate limit error message.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Please wait a moment and try again.'**
  String get errorRateLimited;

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

  /// Header title on MyShipmentsScreen.
  ///
  /// In en, this message translates to:
  /// **'My Shipments'**
  String get screenShipmentsTitle;

  /// Header subtitle on MyShipmentsScreen.
  ///
  /// In en, this message translates to:
  /// **'Manage and track all your shipments'**
  String get screenShipmentsSubtitle;

  /// Primary CTA button to create a new shipment.
  ///
  /// In en, this message translates to:
  /// **'+ Request Shipment'**
  String get screenShipmentsRequestBtn;

  /// Accessibility label for search button on MyShipmentsScreen.
  ///
  /// In en, this message translates to:
  /// **'Search shipments'**
  String get screenShipmentsSearchSemantics;

  /// Title on the amber Drafts Portal card.
  ///
  /// In en, this message translates to:
  /// **'Shipment Drafts'**
  String get screenShipmentsDraftsPortalTitle;

  /// Subtitle showing unpublished drafts count on Drafts Portal card.
  ///
  /// In en, this message translates to:
  /// **'{count} unpublished drafts'**
  String screenShipmentsDraftsPortalCount(int count);

  /// All status filter chip.
  ///
  /// In en, this message translates to:
  /// **'All ({count})'**
  String screenShipmentsFilterAll(int count);

  /// In market status filter chip.
  ///
  /// In en, this message translates to:
  /// **'In Market ({count})'**
  String screenShipmentsFilterInMarket(int count);

  /// Awaiting escrow status filter chip.
  ///
  /// In en, this message translates to:
  /// **'Awaiting Escrow ({count})'**
  String screenShipmentsFilterAwaitingEscrow(int count);

  /// Preparing status filter chip.
  ///
  /// In en, this message translates to:
  /// **'Preparing ({count})'**
  String screenShipmentsFilterPreparing(int count);

  /// In transit status filter chip.
  ///
  /// In en, this message translates to:
  /// **'In Transit ({count})'**
  String screenShipmentsFilterInTransit(int count);

  /// Completed status filter chip.
  ///
  /// In en, this message translates to:
  /// **'Completed ({count})'**
  String screenShipmentsFilterCompleted(int count);

  /// Search placeholder on MyShipmentsScreen.
  ///
  /// In en, this message translates to:
  /// **'Search by cargo or shipment number...'**
  String get screenShipmentsSearchHint;

  /// Shipment card header title.
  ///
  /// In en, this message translates to:
  /// **'Shipment #{number}'**
  String screenShipmentsCardTitle(String number);

  /// Distance pill label.
  ///
  /// In en, this message translates to:
  /// **'{km} km'**
  String screenShipmentsDistanceLabel(int km);

  /// Weight summary in tons.
  ///
  /// In en, this message translates to:
  /// **'{weight} Ton'**
  String screenShipmentsWeightTonsLabel(String weight);

  /// Status pill for in market shipments.
  ///
  /// In en, this message translates to:
  /// **'In Market'**
  String get screenShipmentsStatusInMarket;

  /// Status pill for awaiting escrow.
  ///
  /// In en, this message translates to:
  /// **'Awaiting Escrow'**
  String get screenShipmentsStatusAwaitingEscrow;

  /// Status pill for preparing shipments.
  ///
  /// In en, this message translates to:
  /// **'Preparing'**
  String get screenShipmentsStatusPreparing;

  /// Status pill for in transit.
  ///
  /// In en, this message translates to:
  /// **'In Transit'**
  String get screenShipmentsStatusInTransit;

  /// Status pill for completed.
  ///
  /// In en, this message translates to:
  /// **'Completed'**
  String get screenShipmentsStatusCompleted;

  /// Contextual banner for offers count.
  ///
  /// In en, this message translates to:
  /// **'● {count} new price offers'**
  String screenShipmentsBannerNewOffers(int count);

  /// Contextual banner for escrow timer.
  ///
  /// In en, this message translates to:
  /// **'⏱ Remaining to confirm escrow: {time}h'**
  String screenShipmentsBannerEscrowTimer(String time);

  /// Contextual banner for preparing state.
  ///
  /// In en, this message translates to:
  /// **'Driver assigned · Heading to load'**
  String get screenShipmentsBannerPreparing;

  /// Contextual banner for transit progress.
  ///
  /// In en, this message translates to:
  /// **'Truck en route - remaining: {km} km'**
  String screenShipmentsBannerTransitRemaining(int km);

  /// Action button on awaiting offers card.
  ///
  /// In en, this message translates to:
  /// **'Review Offers'**
  String get screenShipmentsActionReviewOffers;

  /// Action button on awaiting escrow card.
  ///
  /// In en, this message translates to:
  /// **'Confirm Escrow'**
  String get screenShipmentsActionConfirmEscrow;

  /// Action button on in-transit card.
  ///
  /// In en, this message translates to:
  /// **'Track Trip'**
  String get screenShipmentsActionTrackTrip;

  /// Action button on completed card.
  ///
  /// In en, this message translates to:
  /// **'View Details'**
  String get screenShipmentsActionViewDetails;

  /// Feedback when tapping a shipment card action.
  ///
  /// In en, this message translates to:
  /// **'Opened preview for shipment #{number}'**
  String screenShipmentsActionPreviewMessage(String number);

  /// Empty state title when filter or search yields no results.
  ///
  /// In en, this message translates to:
  /// **'No matching shipments'**
  String get screenShipmentsEmptyFilteredTitle;

  /// Empty state subtitle when filter or search yields no results.
  ///
  /// In en, this message translates to:
  /// **'Try changing the status filter or search query'**
  String get screenShipmentsEmptyFilteredSubtitle;

  /// Button to reset active shipment filters and search.
  ///
  /// In en, this message translates to:
  /// **'Reset Filter'**
  String get screenShipmentsResetFilterBtn;

  /// Empty state title when user has zero shipments.
  ///
  /// In en, this message translates to:
  /// **'No shipments yet'**
  String get screenShipmentsEmptyAllTitle;

  /// Empty state subtitle when user has zero shipments.
  ///
  /// In en, this message translates to:
  /// **'Start by requesting your first shipment to receive carrier offers'**
  String get screenShipmentsEmptyAllSubtitle;

  /// Error state title on MyShipmentsScreen.
  ///
  /// In en, this message translates to:
  /// **'Unable to load shipments'**
  String get screenShipmentsErrorTitle;

  /// Error state subtitle on MyShipmentsScreen.
  ///
  /// In en, this message translates to:
  /// **'A connection error occurred. Please try again.'**
  String get screenShipmentsErrorSubtitle;

  /// Offline banner shown when connectivity is unavailable.
  ///
  /// In en, this message translates to:
  /// **'You are offline · You can continue working on local drafts'**
  String get screenShipmentsOfflineBanner;

  /// AppBar title on ShipmentDraftsScreen.
  ///
  /// In en, this message translates to:
  /// **'Shipment Drafts'**
  String get screenDraftsTitle;

  /// Subtitle under Shipment Drafts AppBar title.
  ///
  /// In en, this message translates to:
  /// **'Manage and edit unpublished drafts'**
  String get screenDraftsSubtitle;

  /// Search hint on ShipmentDraftsScreen.
  ///
  /// In en, this message translates to:
  /// **'Search by cargo name or shipment number...'**
  String get screenDraftsSearchHint;

  /// Accessibility label for filter icon button on drafts screen.
  ///
  /// In en, this message translates to:
  /// **'Filter drafts'**
  String get screenDraftsFilterSemantics;

  /// Draft filter chip All.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get screenDraftsFilterAll;

  /// Draft filter chip Saved Locally.
  ///
  /// In en, this message translates to:
  /// **'Saved Locally'**
  String get screenDraftsFilterSavedLocally;

  /// Draft filter chip Official Drafts.
  ///
  /// In en, this message translates to:
  /// **'Official Drafts'**
  String get screenDraftsFilterOfficialDrafts;

  /// Draft filter chip Pending Edits.
  ///
  /// In en, this message translates to:
  /// **'Pending Edits'**
  String get screenDraftsFilterPendingEdits;

  /// Button to reset draft filter and search.
  ///
  /// In en, this message translates to:
  /// **'Reset'**
  String get screenDraftsResetFilterBtn;

  /// Title when no drafts match active filter or search.
  ///
  /// In en, this message translates to:
  /// **'No matching drafts'**
  String get screenDraftsNoMatchTitle;

  /// Subtitle when no drafts match active filter or search.
  ///
  /// In en, this message translates to:
  /// **'Try changing the filter or search query'**
  String get screenDraftsNoMatchSubtitle;

  /// Soft error banner when offline on drafts screen.
  ///
  /// In en, this message translates to:
  /// **'Offline · Local drafts available'**
  String get screenDraftsOfflineBanner;

  /// Error card title when official drafts fail to load.
  ///
  /// In en, this message translates to:
  /// **'Unable to connect to server'**
  String get screenDraftsServerErrorTitle;

  /// Section title for local unsent drafts.
  ///
  /// In en, this message translates to:
  /// **'Saved Locally ({count})'**
  String screenDraftsLocalSectionTitle(int count);

  /// Section title for official drafts.
  ///
  /// In en, this message translates to:
  /// **'Official Drafts'**
  String get screenDraftsOfficialSectionTitle;

  /// Badge on local-only draft card.
  ///
  /// In en, this message translates to:
  /// **'Saved Locally'**
  String get screenDraftsLocalBadge;

  /// Badge on official draft card.
  ///
  /// In en, this message translates to:
  /// **'Official Draft'**
  String get screenDraftsOfficialBadge;

  /// Badge on official draft with local edits.
  ///
  /// In en, this message translates to:
  /// **'Pending Edits'**
  String get screenDraftsUnsentEditsBadge;

  /// Alert badge when official draft cargo category was disabled.
  ///
  /// In en, this message translates to:
  /// **'Category Disabled'**
  String get screenDraftsCategoryDisabledBadge;

  /// Title for a local draft without cargo details.
  ///
  /// In en, this message translates to:
  /// **'Empty Draft'**
  String get screenDraftsEmptyDraftTitle;

  /// Fallback city label when destination or origin is unset.
  ///
  /// In en, this message translates to:
  /// **'Unspecified'**
  String get screenDraftsCityUnspecified;

  /// Route summary line on draft cards.
  ///
  /// In en, this message translates to:
  /// **'{origin} → {destination}'**
  String screenDraftsRouteSummary(String origin, String destination);

  /// Timestamp label for local draft edits.
  ///
  /// In en, this message translates to:
  /// **'Last edited: {time}'**
  String screenDraftsLastLocalEdit(String time);

  /// Timestamp and version label for official draft saves.
  ///
  /// In en, this message translates to:
  /// **'Last saved: {time} · Version {version}'**
  String screenDraftsLastOfficialSave(String time, int version);

  /// Relative time label for edits under 1 minute.
  ///
  /// In en, this message translates to:
  /// **'Just now'**
  String get screenDraftsTimeJustNow;

  /// Relative time label in minutes.
  ///
  /// In en, this message translates to:
  /// **'{minutes}m ago'**
  String screenDraftsTimeMinutesAgo(int minutes);

  /// Relative time label in hours.
  ///
  /// In en, this message translates to:
  /// **'{hours}h ago'**
  String screenDraftsTimeHoursAgo(int hours);

  /// Relative time label for edits from yesterday or earlier.
  ///
  /// In en, this message translates to:
  /// **'Yesterday'**
  String get screenDraftsTimeYesterday;

  /// Version label on official draft card.
  ///
  /// In en, this message translates to:
  /// **'Version {version}'**
  String screenDraftsVersionLabel(int version);

  /// Title on bottom sheet when tapping an official draft with pending local edits.
  ///
  /// In en, this message translates to:
  /// **'Pending Local Edits'**
  String get screenDraftPendingSheetTitle;

  /// Concise button to resume editing local changes.
  ///
  /// In en, this message translates to:
  /// **'Continue Editing'**
  String get screenDraftPendingContinueEditBtn;

  /// Concise button to view/adopt system copy.
  ///
  /// In en, this message translates to:
  /// **'System Copy'**
  String get screenDraftPendingSystemCopyBtn;

  /// Concise button to discard local edits.
  ///
  /// In en, this message translates to:
  /// **'Discard Edits'**
  String get screenDraftPendingDiscardBtn;

  /// Button to resume local draft.
  ///
  /// In en, this message translates to:
  /// **'Open Draft'**
  String get screenDraftsResumeBtn;

  /// Button to open official draft.
  ///
  /// In en, this message translates to:
  /// **'View Draft'**
  String get screenDraftsOpenBtn;

  /// Button to delete a draft.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get screenDraftsDeleteBtn;

  /// Delete confirmation dialog title.
  ///
  /// In en, this message translates to:
  /// **'Delete draft?'**
  String get screenDraftsDeleteConfirmTitle;

  /// Delete confirmation dialog body.
  ///
  /// In en, this message translates to:
  /// **'This draft will be permanently removed and cannot be recovered.'**
  String get screenDraftsDeleteConfirmBody;

  /// Delete confirmation body for official system drafts.
  ///
  /// In en, this message translates to:
  /// **'This draft will be permanently deleted from the system and cannot be recovered.'**
  String get screenDraftsDeleteOfficialConfirmBody;

  /// Confirmation message after deleting a draft.
  ///
  /// In en, this message translates to:
  /// **'Draft deleted successfully'**
  String get screenDraftsDeleteSuccessToast;

  /// Confirm delete button.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get screenDraftsDeleteConfirmBtn;

  /// Cancel delete button.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get screenDraftsCancelBtn;

  /// Title on confirmation sheet when tapping a local draft.
  ///
  /// In en, this message translates to:
  /// **'Resume Local Draft'**
  String get screenDraftsLocalActionTitle;

  /// Body on confirmation sheet when tapping a local draft.
  ///
  /// In en, this message translates to:
  /// **'This draft is stored only on your device and has not been submitted yet.'**
  String get screenDraftsLocalActionBody;

  /// Action button to restore a local draft into editor.
  ///
  /// In en, this message translates to:
  /// **'Restore Draft'**
  String get screenDraftsRestoreBtn;

  /// Action button to discard and delete a local draft.
  ///
  /// In en, this message translates to:
  /// **'Discard & Delete'**
  String get screenDraftsDiscardDeleteBtn;

  /// Title on conflict sheet when opening an official draft with unsent local changes.
  ///
  /// In en, this message translates to:
  /// **'Pending Local Edits Found'**
  String get screenDraftsConflictTitle;

  /// Body explaining pending local edits conflict resolution.
  ///
  /// In en, this message translates to:
  /// **'This official draft has unsent changes stored on your device. How would you like to proceed?'**
  String get screenDraftsConflictBody;

  /// Keep local changes and open editor.
  ///
  /// In en, this message translates to:
  /// **'Restore Local Edits'**
  String get screenDraftsRestoreLocalEditsBtn;

  /// Discard local changes and open clean official version.
  ///
  /// In en, this message translates to:
  /// **'Adopt Server Version'**
  String get screenDraftsAdoptServerBtn;

  /// Discard local edits and remain on drafts screen.
  ///
  /// In en, this message translates to:
  /// **'Discard Local Edits'**
  String get screenDraftsDiscardLocalBtn;

  /// Feedback after discarding pending local edits.
  ///
  /// In en, this message translates to:
  /// **'Pending local edits discarded'**
  String get screenDraftsDiscardLocalToast;

  /// Pagination Previous button.
  ///
  /// In en, this message translates to:
  /// **'Previous'**
  String get screenDraftsPrevPageBtn;

  /// Pagination Next button.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get screenDraftsNextPageBtn;

  /// Pagination indicator label.
  ///
  /// In en, this message translates to:
  /// **'Page {current} of {total}'**
  String screenDraftsPageIndicator(int current, int total);

  /// Empty drafts screen title.
  ///
  /// In en, this message translates to:
  /// **'No drafts yet'**
  String get screenDraftsEmptyTitle;

  /// Empty drafts screen subtitle.
  ///
  /// In en, this message translates to:
  /// **'You can save any shipment request as a draft to complete and publish later'**
  String get screenDraftsEmptySubtitle;

  /// Primary CTA in empty drafts state.
  ///
  /// In en, this message translates to:
  /// **'+ Create New Draft'**
  String get screenDraftsCreateNewBtn;

  /// Fallback title for empty draft card.
  ///
  /// In en, this message translates to:
  /// **'Shipment in progress'**
  String get screenDraftsUntitledCargo;

  /// AppBar title on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Draft Details'**
  String get screenDraftDetailsTitle;

  /// AppBar title on DraftDetailsScreen when shipment number exists.
  ///
  /// In en, this message translates to:
  /// **'Draft #{number}'**
  String screenDraftDetailsNumberTitle(String number);

  /// AppBar title on EditDraftScreen.
  ///
  /// In en, this message translates to:
  /// **'Edit Draft'**
  String get screenEditDraftTitle;

  /// Concise Save action button label.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get screenDraftActionSave;

  /// Concise Edit action button label.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get screenDraftActionEdit;

  /// Concise Delete action button label.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get screenDraftActionDelete;

  /// Concise Publish action button label.
  ///
  /// In en, this message translates to:
  /// **'Publish'**
  String get screenDraftActionPublish;

  /// Concise Cancel action button label.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get screenDraftActionCancel;

  /// Concise Next action button label.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get screenDraftActionNext;

  /// Concise Previous action button label.
  ///
  /// In en, this message translates to:
  /// **'Previous'**
  String get screenDraftActionPrevious;

  /// Status card heading for local draft.
  ///
  /// In en, this message translates to:
  /// **'● Saved Locally · Version {version}'**
  String screenDraftDetailsLocalStatus(int version);

  /// Status card subtitle for local draft.
  ///
  /// In en, this message translates to:
  /// **'Last saved: {time} · Not published to market yet'**
  String screenDraftDetailsLocalSubtitle(String time);

  /// Status card heading for official draft.
  ///
  /// In en, this message translates to:
  /// **'Official Draft · Version {version}'**
  String screenDraftDetailsOfficialStatus(int version);

  /// Status card subtitle for official draft.
  ///
  /// In en, this message translates to:
  /// **'Last saved: {time}'**
  String screenDraftDetailsOfficialSubtitle(String time);

  /// Amber banner when official draft has unsent local changes.
  ///
  /// In en, this message translates to:
  /// **'There are unsaved local edits not synced to the server'**
  String get screenDraftDetailsPendingBanner;

  /// Amber warning when draft cargo category is disabled.
  ///
  /// In en, this message translates to:
  /// **'This category has been disabled by administration; please select an alternative category before publishing'**
  String get screenDraftDetailsDisabledCategoryBanner;

  /// Auto-save indicator when changes are saved locally.
  ///
  /// In en, this message translates to:
  /// **'● Saved Locally'**
  String get screenEditDraftSavedLocallyStatus;

  /// Auto-save indicator when there are unsaved changes.
  ///
  /// In en, this message translates to:
  /// **'Unsaved changes'**
  String get screenEditDraftUnsavedChangesStatus;

  /// Summary card 1 title on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Cargo Details'**
  String get screenDraftDetailsCargoTitle;

  /// Placeholder when cargo details are empty in draft details.
  ///
  /// In en, this message translates to:
  /// **'Cargo details have not been entered yet'**
  String get screenDraftDetailsCargoEmpty;

  /// Category line on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Category: {category}'**
  String screenDraftDetailsCategoryLine(String category);

  /// Items summary line on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Quantity: {items}'**
  String screenDraftDetailsItemsSummaryLine(String items);

  /// Weight line on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Total Weight: {weight}'**
  String screenDraftDetailsTotalWeightLine(String weight);

  /// Declared cargo value line on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Declared Value: {value}'**
  String screenDraftDetailsDeclaredValueLine(String value);

  /// Summary card 2 title on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Route & Contacts'**
  String get screenDraftDetailsRouteTitle;

  /// Origin address line on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Loading Location: {location}'**
  String screenDraftDetailsOriginLabel(String location);

  /// Destination address line on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Unloading Location: {location}'**
  String screenDraftDetailsDestLabel(String location);

  /// Distance summary line on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Estimated Distance: {km} km'**
  String screenDraftDetailsApproxDistance(int km);

  /// Summary card 3 title on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Operations & Pricing'**
  String get screenDraftDetailsOpsTitle;

  /// Loading schedule line on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Loading Date: {date}'**
  String screenDraftDetailsLoadingScheduleLine(String date);

  /// Pricing and currency line on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Pricing: {mode} · {currency}'**
  String screenDraftDetailsPricingSummaryLine(String mode, String currency);

  /// Summary card 4 title on DraftDetailsScreen.
  ///
  /// In en, this message translates to:
  /// **'Attachments ({count})'**
  String screenDraftDetailsAttachmentsTitle(int count);

  /// Placeholder when draft has zero attachments.
  ///
  /// In en, this message translates to:
  /// **'No attachments'**
  String get screenDraftDetailsAttachmentsEmpty;

  /// Feedback when draft passes publish readiness validation.
  ///
  /// In en, this message translates to:
  /// **'Draft is ready for publishing'**
  String get screenDraftDetailsPublishReadyToast;

  /// Feedback when trying to publish an incomplete draft.
  ///
  /// In en, this message translates to:
  /// **'Please complete required fields via Edit before publishing'**
  String get screenDraftDetailsPublishIncompleteError;

  /// Title when requested draft could not be located.
  ///
  /// In en, this message translates to:
  /// **'Draft not found'**
  String get screenDraftDetailsNotFoundTitle;

  /// Title of delete confirmation bottom sheet.
  ///
  /// In en, this message translates to:
  /// **'Delete Draft'**
  String get screenDraftDeleteSheetTitle;

  /// Body warning of delete confirmation bottom sheet.
  ///
  /// In en, this message translates to:
  /// **'Are you sure you want to permanently delete this draft? This action cannot be undone.'**
  String get screenDraftDeleteSheetBody;

  /// Title of version conflict bottom sheet.
  ///
  /// In en, this message translates to:
  /// **'Draft Revision Conflict'**
  String get screenDraftConflictSheetTitle;

  /// Body of version conflict bottom sheet.
  ///
  /// In en, this message translates to:
  /// **'This draft was updated on the server from another session. Choose whether to update your copy or keep your edits.'**
  String get screenDraftConflictSheetBody;

  /// Button to update draft with latest server version.
  ///
  /// In en, this message translates to:
  /// **'Update Copy'**
  String get screenDraftConflictRefreshBtn;

  /// Button to keep local edits and force save.
  ///
  /// In en, this message translates to:
  /// **'Keep My Edits'**
  String get screenDraftConflictKeepMineBtn;

  /// Toast after refreshing draft from server copy.
  ///
  /// In en, this message translates to:
  /// **'Draft updated to latest server copy'**
  String get screenDraftConflictUpdatedToast;

  /// AppBar title on CreateShipmentScreen.
  ///
  /// In en, this message translates to:
  /// **'New Shipment Request'**
  String get screenCreateShipmentTitle;

  /// AppBar title when viewing official draft in read-only mode.
  ///
  /// In en, this message translates to:
  /// **'Draft Preview'**
  String get screenCreateShipmentPreviewTitle;

  /// Action button to switch from read-only preview to edit mode.
  ///
  /// In en, this message translates to:
  /// **'Edit Draft'**
  String get screenCreateShipmentEditDraftBtn;

  /// Status strip label when draft is opened in read-only preview mode.
  ///
  /// In en, this message translates to:
  /// **'Read-only preview mode'**
  String get screenCreateShipmentReadOnlyBanner;

  /// Top AppBar Save as Draft action button.
  ///
  /// In en, this message translates to:
  /// **'Save as Draft'**
  String get screenCreateShipmentSaveDraftBtn;

  /// Auto-save status strip text when saved locally.
  ///
  /// In en, this message translates to:
  /// **'Saved locally'**
  String get screenCreateShipmentSavedLocally;

  /// Auto-save status strip text while saving.
  ///
  /// In en, this message translates to:
  /// **'Saving locally...'**
  String get screenCreateShipmentSavingLocally;

  /// Feedback after saving draft.
  ///
  /// In en, this message translates to:
  /// **'Draft saved successfully'**
  String get screenCreateShipmentDraftSavedToast;

  /// Step 1 tab label.
  ///
  /// In en, this message translates to:
  /// **'1. Cargo'**
  String get screenCreateShipmentStepCargo;

  /// Step 2 tab label.
  ///
  /// In en, this message translates to:
  /// **'2. Locations'**
  String get screenCreateShipmentStepLocations;

  /// Step 3 tab label.
  ///
  /// In en, this message translates to:
  /// **'3. Operations'**
  String get screenCreateShipmentStepOperations;

  /// Step 4 tab label.
  ///
  /// In en, this message translates to:
  /// **'4. Attachments'**
  String get screenCreateShipmentStepAttachments;

  /// Bottom bar Previous button.
  ///
  /// In en, this message translates to:
  /// **'Previous'**
  String get screenCreateShipmentPrevBtn;

  /// Bottom bar Cancel button on Step 1.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get screenCreateShipmentCancelBtn;

  /// Bottom bar Next button on Step 1.
  ///
  /// In en, this message translates to:
  /// **'Next: Locations'**
  String get screenCreateShipmentNextLocationsBtn;

  /// Bottom bar Next button on Step 2.
  ///
  /// In en, this message translates to:
  /// **'Continue to Operations'**
  String get screenCreateShipmentNextOperationsBtn;

  /// Bottom bar Next button on Step 3.
  ///
  /// In en, this message translates to:
  /// **'Next: Attachments'**
  String get screenCreateShipmentNextAttachmentsBtn;

  /// Bottom bar final Save & Review button on Step 4.
  ///
  /// In en, this message translates to:
  /// **'Save & Review Shipment'**
  String get screenCreateShipmentSaveReviewBtn;

  /// Confirmation snackbar when all steps validate.
  ///
  /// In en, this message translates to:
  /// **'Shipment saved and ready for review'**
  String get screenCreateShipmentReadySuccess;

  /// Step 1 category card title.
  ///
  /// In en, this message translates to:
  /// **'Cargo Category'**
  String get screenCreateShipmentCargoCategoryTitle;

  /// Cargo category option.
  ///
  /// In en, this message translates to:
  /// **'Food & Beverages'**
  String get screenCreateShipmentCategoryFood;

  /// Cargo category option.
  ///
  /// In en, this message translates to:
  /// **'Construction Materials'**
  String get screenCreateShipmentCategoryConstruction;

  /// Cargo category option.
  ///
  /// In en, this message translates to:
  /// **'General Commercial Goods'**
  String get screenCreateShipmentCategoryCommercial;

  /// Cargo category option.
  ///
  /// In en, this message translates to:
  /// **'Equipment & Machinery'**
  String get screenCreateShipmentCategoryEquipment;

  /// Cargo category option.
  ///
  /// In en, this message translates to:
  /// **'Other'**
  String get screenCreateShipmentCategoryOther;

  /// Step 1 cargo details card title.
  ///
  /// In en, this message translates to:
  /// **'Cargo Details & Items'**
  String get screenCreateShipmentCargoDetailsTitle;

  /// Cargo description input label.
  ///
  /// In en, this message translates to:
  /// **'Description'**
  String get screenCreateShipmentDescriptionLabel;

  /// Cargo description input hint.
  ///
  /// In en, this message translates to:
  /// **'e.g., Bottled water and packaged juices on pallets'**
  String get screenCreateShipmentDescriptionHint;

  /// Button to add a cargo item.
  ///
  /// In en, this message translates to:
  /// **'+ Add Another Item'**
  String get screenCreateShipmentAddItemBtn;

  /// Modal title to add item.
  ///
  /// In en, this message translates to:
  /// **'Add Cargo Item'**
  String get screenCreateShipmentItemSheetTitle;

  /// Modal title to edit item.
  ///
  /// In en, this message translates to:
  /// **'Edit Cargo Item'**
  String get screenCreateShipmentItemEditSheetTitle;

  /// Item name field label.
  ///
  /// In en, this message translates to:
  /// **'Item Name'**
  String get screenCreateShipmentItemNameLabel;

  /// Item name field hint.
  ///
  /// In en, this message translates to:
  /// **'e.g., Bottled water (cases)'**
  String get screenCreateShipmentItemNameHint;

  /// Item quantity field label.
  ///
  /// In en, this message translates to:
  /// **'Quantity'**
  String get screenCreateShipmentItemQtyLabel;

  /// Item unit selector label.
  ///
  /// In en, this message translates to:
  /// **'Quantity Unit'**
  String get screenCreateShipmentItemUnitLabel;

  /// Save cargo item button.
  ///
  /// In en, this message translates to:
  /// **'Save Item'**
  String get screenCreateShipmentItemSaveBtn;

  /// Carton quantity unit.
  ///
  /// In en, this message translates to:
  /// **'Carton'**
  String get screenCreateShipmentUnitCarton;

  /// Pallet quantity unit.
  ///
  /// In en, this message translates to:
  /// **'Pallet'**
  String get screenCreateShipmentUnitPallet;

  /// Bag quantity unit.
  ///
  /// In en, this message translates to:
  /// **'Bag'**
  String get screenCreateShipmentUnitBag;

  /// Barrel quantity unit.
  ///
  /// In en, this message translates to:
  /// **'Barrel'**
  String get screenCreateShipmentUnitBarrel;

  /// Piece quantity unit.
  ///
  /// In en, this message translates to:
  /// **'Piece'**
  String get screenCreateShipmentUnitPiece;

  /// Other quantity unit.
  ///
  /// In en, this message translates to:
  /// **'Other'**
  String get screenCreateShipmentUnitOther;

  /// Step 1 weight card title.
  ///
  /// In en, this message translates to:
  /// **'Total Weight & Mode'**
  String get screenCreateShipmentTotalWeightTitle;

  /// Total weight field label.
  ///
  /// In en, this message translates to:
  /// **'Weight'**
  String get screenCreateShipmentWeightLabel;

  /// Total weight field hint.
  ///
  /// In en, this message translates to:
  /// **'18.5'**
  String get screenCreateShipmentWeightHint;

  /// Weight unit Ton.
  ///
  /// In en, this message translates to:
  /// **'Ton'**
  String get screenCreateShipmentWeightUnitTon;

  /// Weight unit Kg.
  ///
  /// In en, this message translates to:
  /// **'Kg'**
  String get screenCreateShipmentWeightUnitKg;

  /// Estimated weight toggle pill.
  ///
  /// In en, this message translates to:
  /// **'Estimated Weight'**
  String get screenCreateShipmentWeightEstimated;

  /// Exact weight toggle pill.
  ///
  /// In en, this message translates to:
  /// **'Exact Weight (Scale)'**
  String get screenCreateShipmentWeightExact;

  /// Location search bar placeholder.
  ///
  /// In en, this message translates to:
  /// **'Search city, governorate, or area...'**
  String get screenCreateShipmentLocationSearchHint;

  /// Toggle chip to assign quick city to origin.
  ///
  /// In en, this message translates to:
  /// **'Set as Loading Point'**
  String get screenCreateShipmentAssignOriginChip;

  /// Toggle chip to assign quick city to destination.
  ///
  /// In en, this message translates to:
  /// **'Set as Unloading Point'**
  String get screenCreateShipmentAssignDestChip;

  /// Distance badge on interactive map.
  ///
  /// In en, this message translates to:
  /// **'Distance: ~{km} km'**
  String screenCreateShipmentMapDistance(int km);

  /// Floating map button to use current location.
  ///
  /// In en, this message translates to:
  /// **'Use Current Location'**
  String get screenCreateShipmentLocateMeBtn;

  /// Toast when tapping locate me.
  ///
  /// In en, this message translates to:
  /// **'Loading point updated to your current location'**
  String get screenCreateShipmentLocateMeToast;

  /// Origin location card title.
  ///
  /// In en, this message translates to:
  /// **'Loading Location (Origin)'**
  String get screenCreateShipmentOriginTitle;

  /// Destination location card title.
  ///
  /// In en, this message translates to:
  /// **'Unloading Location (Destination)'**
  String get screenCreateShipmentDestTitle;

  /// Placeholder on empty location card.
  ///
  /// In en, this message translates to:
  /// **'Tap to set detailed address and contact'**
  String get screenCreateShipmentAddressPlaceholder;

  /// Contact summary line inside location card.
  ///
  /// In en, this message translates to:
  /// **'Contact: {name} · {phone}'**
  String screenCreateShipmentContactLabel(String name, String phone);

  /// Button to add intermediate stop.
  ///
  /// In en, this message translates to:
  /// **'+ Add Extra Stop'**
  String get screenCreateShipmentAddStopBtn;

  /// Title of extra stop card.
  ///
  /// In en, this message translates to:
  /// **'Extra Stop #{index}'**
  String screenCreateShipmentExtraStopTitle(int index);

  /// Bottom sheet title for editing a stop.
  ///
  /// In en, this message translates to:
  /// **'Edit Location Details'**
  String get screenCreateShipmentEditLocationTitle;

  /// City selector label in location sheet.
  ///
  /// In en, this message translates to:
  /// **'City'**
  String get screenCreateShipmentCityLabel;

  /// Address field label in location sheet.
  ///
  /// In en, this message translates to:
  /// **'Detailed Address & Landmark'**
  String get screenCreateShipmentAddressLabel;

  /// Contact name field label.
  ///
  /// In en, this message translates to:
  /// **'Contact Person Name'**
  String get screenCreateShipmentContactNameLabel;

  /// Contact phone field label.
  ///
  /// In en, this message translates to:
  /// **'Mobile Number'**
  String get screenCreateShipmentContactPhoneLabel;

  /// Save button inside location sheet.
  ///
  /// In en, this message translates to:
  /// **'Save Location'**
  String get screenCreateShipmentSaveLocationBtn;

  /// Step 3 truck specs card title.
  ///
  /// In en, this message translates to:
  /// **'Required Truck Specifications'**
  String get screenCreateShipmentTruckSpecsTitle;

  /// Truck type dropdown label.
  ///
  /// In en, this message translates to:
  /// **'Truck Type'**
  String get screenCreateShipmentTruckTypeLabel;

  /// Light utility truck option.
  ///
  /// In en, this message translates to:
  /// **'Utility Truck (Light)'**
  String get screenCreateShipmentTruckPickup;

  /// Dyna truck option.
  ///
  /// In en, this message translates to:
  /// **'Light Truck (Dyna)'**
  String get screenCreateShipmentTruckDyna;

  /// Medium lorry truck option.
  ///
  /// In en, this message translates to:
  /// **'Medium Truck (Lorry)'**
  String get screenCreateShipmentTruckMedium;

  /// Heavy six-wheel truck option.
  ///
  /// In en, this message translates to:
  /// **'Heavy Truck'**
  String get screenCreateShipmentTruckHeavy;

  /// Tractor trailer option.
  ///
  /// In en, this message translates to:
  /// **'Tractor Trailer'**
  String get screenCreateShipmentTruckTrailer;

  /// Other truck option.
  ///
  /// In en, this message translates to:
  /// **'Other'**
  String get screenCreateShipmentTruckOther;

  /// Conditional trailer dropdown label.
  ///
  /// In en, this message translates to:
  /// **'Trailer / Body Type'**
  String get screenCreateShipmentTrailerTypeLabel;

  /// Conditional body dropdown label.
  ///
  /// In en, this message translates to:
  /// **'Matching Body Type'**
  String get screenCreateShipmentBodyTypeLabel;

  /// Custom vehicle text input label.
  ///
  /// In en, this message translates to:
  /// **'Custom Vehicle Description'**
  String get screenCreateShipmentCustomVehicleLabel;

  /// Custom vehicle text input hint.
  ///
  /// In en, this message translates to:
  /// **'Describe the required vehicle...'**
  String get screenCreateShipmentCustomVehicleHint;

  /// Trailer body option.
  ///
  /// In en, this message translates to:
  /// **'13.6m Open Flatbed'**
  String get screenCreateShipmentBodyFlatbed;

  /// Trailer body option.
  ///
  /// In en, this message translates to:
  /// **'Refrigerated (Reefer)'**
  String get screenCreateShipmentBodyReefer;

  /// Trailer body option.
  ///
  /// In en, this message translates to:
  /// **'Curtain Sider'**
  String get screenCreateShipmentBodyCurtain;

  /// Trailer body option.
  ///
  /// In en, this message translates to:
  /// **'Tipper / Dump'**
  String get screenCreateShipmentBodyTipper;

  /// Trailer body option.
  ///
  /// In en, this message translates to:
  /// **'Tanker'**
  String get screenCreateShipmentBodyTanker;

  /// Trailer body option.
  ///
  /// In en, this message translates to:
  /// **'Lowbed'**
  String get screenCreateShipmentBodyLowbed;

  /// Body option.
  ///
  /// In en, this message translates to:
  /// **'Closed Box'**
  String get screenCreateShipmentBodyClosedBox;

  /// Body option.
  ///
  /// In en, this message translates to:
  /// **'Open Box'**
  String get screenCreateShipmentBodyOpenBox;

  /// Body option.
  ///
  /// In en, this message translates to:
  /// **'Refrigerated'**
  String get screenCreateShipmentBodyRefrigerated;

  /// Alternative vehicle checkbox label.
  ///
  /// In en, this message translates to:
  /// **'Allow carriers to propose an alternative vehicle'**
  String get screenCreateShipmentAllowAltVehicle;

  /// Step 3 schedule card title.
  ///
  /// In en, this message translates to:
  /// **'Schedule & Delivery'**
  String get screenCreateShipmentScheduleTitle;

  /// Loading date/time field label.
  ///
  /// In en, this message translates to:
  /// **'Loading Date & Time'**
  String get screenCreateShipmentLoadingDateLabel;

  /// Delivery deadline field label.
  ///
  /// In en, this message translates to:
  /// **'Delivery Deadline'**
  String get screenCreateShipmentDeliveryDateLabel;

  /// Step 3 pricing card title.
  ///
  /// In en, this message translates to:
  /// **'Pricing Mode & Currency'**
  String get screenCreateShipmentPricingTitle;

  /// Currency dropdown label.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get screenCreateShipmentCurrencyLabel;

  /// YER currency option.
  ///
  /// In en, this message translates to:
  /// **'Yemeni Rial (YER)'**
  String get screenCreateShipmentCurrencyYer;

  /// SAR currency option.
  ///
  /// In en, this message translates to:
  /// **'Saudi Riyal (SAR)'**
  String get screenCreateShipmentCurrencySar;

  /// USD currency option.
  ///
  /// In en, this message translates to:
  /// **'US Dollar (USD)'**
  String get screenCreateShipmentCurrencyUsd;

  /// Pricing mode dropdown label.
  ///
  /// In en, this message translates to:
  /// **'Pricing Mode'**
  String get screenCreateShipmentPricingModeLabel;

  /// Open bidding option.
  ///
  /// In en, this message translates to:
  /// **'Open Bidding Marketplace'**
  String get screenCreateShipmentPricingOpenBidding;

  /// Fixed price option.
  ///
  /// In en, this message translates to:
  /// **'Fixed Price'**
  String get screenCreateShipmentPricingFixedPrice;

  /// Declared cargo value input label.
  ///
  /// In en, this message translates to:
  /// **'Declared Cargo Value (Optional)'**
  String get screenCreateShipmentDeclaredValueLabel;

  /// Declared cargo value input hint.
  ///
  /// In en, this message translates to:
  /// **'Enter estimated value'**
  String get screenCreateShipmentDeclaredValueHint;

  /// Non-blocking verification banner message in Step 4.
  ///
  /// In en, this message translates to:
  /// **'Publishing to the marketplace requires completing account verification'**
  String get screenCreateShipmentVerifyBannerText;

  /// Verify Now action button in Step 4 banner.
  ///
  /// In en, this message translates to:
  /// **'Verify Now'**
  String get screenCreateShipmentVerifyNowBtn;

  /// Step 4 cargo photos card title.
  ///
  /// In en, this message translates to:
  /// **'Cargo Photos - Required'**
  String get screenCreateShipmentPhotosTitle;

  /// Step 4 photo constraints helper.
  ///
  /// In en, this message translates to:
  /// **'Up to 4 photos · JPG, PNG formats up to 5 MB'**
  String get screenCreateShipmentPhotosHint;

  /// Dashed tile button to add photo.
  ///
  /// In en, this message translates to:
  /// **'Add Photo'**
  String get screenCreateShipmentAddPhotoBtn;

  /// Photo thumbnail label.
  ///
  /// In en, this message translates to:
  /// **'Cargo Photo #{index}'**
  String screenCreateShipmentPhotoSampleName(int index);

  /// Step 4 documents card title.
  ///
  /// In en, this message translates to:
  /// **'Supporting Documents - Optional'**
  String get screenCreateShipmentDocsTitle;

  /// Dropzone title.
  ///
  /// In en, this message translates to:
  /// **'Attach document (manifest, invoice, loading permit...)'**
  String get screenCreateShipmentDocsDropzoneTitle;

  /// Supporting documents constraints helper.
  ///
  /// In en, this message translates to:
  /// **'PDF, JPG formats up to 10 MB'**
  String get screenCreateShipmentDocsHint;

  /// Attached document sample filename.
  ///
  /// In en, this message translates to:
  /// **'Shipment_Manifest_{index}.pdf'**
  String screenCreateShipmentDocSampleName(int index);

  /// Readiness checklist card title.
  ///
  /// In en, this message translates to:
  /// **'Readiness Summary'**
  String get screenCreateShipmentReadinessTitle;

  /// Checklist row when cargo step is complete.
  ///
  /// In en, this message translates to:
  /// **'Cargo details completed'**
  String get screenCreateShipmentReadinessCargoOk;

  /// Checklist row when cargo step is incomplete.
  ///
  /// In en, this message translates to:
  /// **'Cargo details not completed yet'**
  String get screenCreateShipmentReadinessCargoPending;

  /// Checklist row when route step is complete.
  ///
  /// In en, this message translates to:
  /// **'Loading & unloading route selected'**
  String get screenCreateShipmentReadinessRouteOk;

  /// Checklist row when route step is incomplete.
  ///
  /// In en, this message translates to:
  /// **'Route stops not completed yet'**
  String get screenCreateShipmentReadinessRoutePending;

  /// Checklist row when operations step is complete.
  ///
  /// In en, this message translates to:
  /// **'Truck specifications completed'**
  String get screenCreateShipmentReadinessTruckOk;

  /// Checklist row when operations step is incomplete.
  ///
  /// In en, this message translates to:
  /// **'Truck specifications not completed yet'**
  String get screenCreateShipmentReadinessTruckPending;

  /// Sequential validation error for cargo category.
  ///
  /// In en, this message translates to:
  /// **'Please select a cargo category'**
  String get errorCreateShipmentSelectCategory;

  /// Sequential validation error for cargo description/items.
  ///
  /// In en, this message translates to:
  /// **'Please enter a cargo description or add at least one item'**
  String get errorCreateShipmentCargoDetails;

  /// Sequential validation error for total weight.
  ///
  /// In en, this message translates to:
  /// **'Please enter a valid total weight greater than zero'**
  String get errorCreateShipmentWeight;

  /// Sequential validation error for origin stop.
  ///
  /// In en, this message translates to:
  /// **'Please select the loading location'**
  String get errorCreateShipmentOriginStop;

  /// Sequential validation error for destination stop.
  ///
  /// In en, this message translates to:
  /// **'Please select the unloading location'**
  String get errorCreateShipmentDestStop;

  /// Sequential validation error for truck type.
  ///
  /// In en, this message translates to:
  /// **'Please select the required truck type'**
  String get errorCreateShipmentTruckType;

  /// Sequential validation error for trailer/body type.
  ///
  /// In en, this message translates to:
  /// **'Please select the matching trailer or body type'**
  String get errorCreateShipmentTrailerOrBody;

  /// Sequential validation error for custom vehicle description.
  ///
  /// In en, this message translates to:
  /// **'Please describe the custom vehicle'**
  String get errorCreateShipmentCustomVehicle;

  /// Sequential validation error for loading date.
  ///
  /// In en, this message translates to:
  /// **'Please choose the loading date and time'**
  String get errorCreateShipmentLoadingDate;

  /// Sequential validation error for delivery deadline.
  ///
  /// In en, this message translates to:
  /// **'Please choose the delivery deadline'**
  String get errorCreateShipmentDeliveryDate;

  /// Sequential validation error for cargo photos.
  ///
  /// In en, this message translates to:
  /// **'Please attach at least one cargo photo'**
  String get errorCreateShipmentPhotos;

  /// Label for the governorate/region dropdown inside the location stop modal.
  ///
  /// In en, this message translates to:
  /// **'Governorate / Region'**
  String get screenCreateShipmentRegionLabel;

  /// Label for the optional sub-city district dropdown inside the location stop modal.
  ///
  /// In en, this message translates to:
  /// **'District / Zone (Optional)'**
  String get screenCreateShipmentDistrictLabel;

  /// Option representing no specific district selection.
  ///
  /// In en, this message translates to:
  /// **'No specific district'**
  String get screenCreateShipmentNoDistrictOption;

  /// Input label shown when the user selects Other City or Other District.
  ///
  /// In en, this message translates to:
  /// **'Custom City / District Name'**
  String get screenCreateShipmentCustomLocationLabel;

  /// Hint text for custom location name when Other is selected.
  ///
  /// In en, this message translates to:
  /// **'Enter exact town, port, or industrial zone name'**
  String get screenCreateShipmentCustomLocationHint;

  /// Country dropdown label in location stop picker.
  ///
  /// In en, this message translates to:
  /// **'Country'**
  String get screenCreateShipmentCountryLabel;

  /// Toggle label switching between cities/settlements and logistics hubs.
  ///
  /// In en, this message translates to:
  /// **'Location Scope'**
  String get screenCreateShipmentLocationKindLabel;

  /// Option label for cities and settlements.
  ///
  /// In en, this message translates to:
  /// **'Cities & Settlements'**
  String get screenCreateShipmentLocationKindCities;

  /// Option label for major logistics hubs (ports, border crossings, industrial zones).
  ///
  /// In en, this message translates to:
  /// **'Major Logistics Hubs'**
  String get screenCreateShipmentLocationKindHubs;

  /// Dropdown label for selecting a logistics hub.
  ///
  /// In en, this message translates to:
  /// **'Logistics Hub (Port / Crossing / Industrial Zone)'**
  String get screenCreateShipmentLogisticsHubLabel;

  /// Badge label for a seaport/dry port logistics hub.
  ///
  /// In en, this message translates to:
  /// **'Port'**
  String get screenCreateShipmentHubPortBadge;

  /// Badge label for a border crossing logistics hub.
  ///
  /// In en, this message translates to:
  /// **'Border Crossing'**
  String get screenCreateShipmentHubBorderBadge;

  /// Badge label for an industrial zone logistics hub.
  ///
  /// In en, this message translates to:
  /// **'Industrial Zone'**
  String get screenCreateShipmentHubIndustrialBadge;

  /// Toast shown when GPS permission is denied or unavailable on locate-me tap.
  ///
  /// In en, this message translates to:
  /// **'Default city applied because device GPS permission is unavailable'**
  String get screenCreateShipmentLocateFallbackToast;

  /// Bottom navigation label on HomeShellScreen for the Home tab.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get screenHomeShellNavHome;

  /// Bottom navigation label on HomeShellScreen for the My Shipments tab.
  ///
  /// In en, this message translates to:
  /// **'My Shipments'**
  String get screenHomeShellNavShipments;

  /// Bottom navigation label on HomeShellScreen for the Wallet tab.
  ///
  /// In en, this message translates to:
  /// **'Wallet'**
  String get screenHomeShellNavWallet;

  /// Bottom navigation label on HomeShellScreen and AccountTabView for the My Account tab.
  ///
  /// In en, this message translates to:
  /// **'My Account'**
  String get screenHomeShellNavAccount;

  /// Shipper role badge shown under the user name on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Shipper'**
  String get screenAccountRoleShipper;

  /// Label above the registered phone number on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Phone Number'**
  String get screenAccountPhoneLabel;

  /// Toast feedback shown when copying the phone number on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Phone number copied'**
  String get screenAccountPhoneCopied;

  /// Section title above account data rows on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Account Info'**
  String get screenAccountSectionInfo;

  /// Row label opening Shipper identity verification screen on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Shipper Profile'**
  String get screenAccountShipperProfile;

  /// Row label for shipper address and location on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Address & Location'**
  String get screenAccountAddressLocation;

  /// Section title above My Loads and My Wallet rows on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Hamoula Operations'**
  String get screenAccountSectionOps;

  /// Row label opening shipper loads on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'My Loads'**
  String get screenAccountMyLoads;

  /// Row label opening shipper wallet on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'My Wallet'**
  String get screenAccountMyWallet;

  /// Accordion header for Privacy & Security card on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Privacy & Security'**
  String get screenAccountPrivacyTitle;

  /// Row label to change password on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Change Password'**
  String get screenAccountChangePassword;

  /// Switch row label for biometric login on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Use biometric sign-in'**
  String get screenAccountBiometricLogin;

  /// Switch row label for biometric payment approval on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Use biometric payment approval'**
  String get screenAccountBiometricPayment;

  /// Row label opening Terms & Conditions on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Terms & Conditions'**
  String get screenAccountTerms;

  /// Row label opening Privacy Policy on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Privacy Policy'**
  String get screenAccountPrivacyPolicy;

  /// Accordion header for Support & Help card on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Support & Help'**
  String get screenAccountSupportTitle;

  /// Row label for customer support chat/desk on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Customer Support'**
  String get screenAccountCustomerService;

  /// Row label for social channels on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Social Channels'**
  String get screenAccountSocialMedia;

  /// Row label for toll-free phone support on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Toll-Free Support'**
  String get screenAccountTollFree;

  /// Row label for service points on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Service Points'**
  String get screenAccountServicePoints;

  /// Accordion row for app customization and language switching on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'App Preferences'**
  String get screenAccountCustomization;

  /// Row label to share Hamoula app on AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Share Hamoula App'**
  String get screenAccountShareApp;

  /// Informative feedback for upcoming secondary account options.
  ///
  /// In en, this message translates to:
  /// **'This feature will be available shortly.'**
  String get screenAccountFeatureSoon;

  /// Privacy Policy dialog summary body opened from AccountTabView.
  ///
  /// In en, this message translates to:
  /// **'Hamoula protects your personal identity records and verification images under strict confidentiality. Uploaded documents are used solely for identity verification and never exposed publicly.'**
  String get screenAccountPrivacyPolicyBody;

  /// Top AppBar title on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Account Verification'**
  String get screenVerifyAccountTitle;

  /// Main page heading on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Personal Identity Details'**
  String get screenVerifySectionHeading;

  /// Card title for the 4-part name fields on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Full Name'**
  String get screenVerifyFullNameCardTitle;

  /// Card title for card details fields on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'National ID Details'**
  String get screenVerifyIdCardSectionTitle;

  /// Read-only document type label on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Document Type'**
  String get screenVerifyDocTypeLabel;

  /// Fixed National ID document type value on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'National ID'**
  String get screenVerifyDocTypeValue;

  /// Nationality picker label on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Nationality'**
  String get screenVerifyNationalityLabel;

  /// Nationality picker placeholder on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Select Nationality'**
  String get screenVerifyNationalityPlaceholder;

  /// Input hint for National ID number on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'National ID Number'**
  String get screenVerifyIdNumberHint;

  /// Input hint for ID issuing authority on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Issuing Authority'**
  String get screenVerifyIssuingAuthorityHint;

  /// Date picker label for ID issue date on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Issue Date'**
  String get screenVerifyIssueDateLabel;

  /// Date picker label for ID expiry date on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Expiry Date'**
  String get screenVerifyExpiryDateLabel;

  /// Input hint for place of birth on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Place of Birth'**
  String get screenVerifyPlaceOfBirthHint;

  /// Date picker label for date of birth on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Date of Birth'**
  String get screenVerifyBirthDateLabel;

  /// Section title above the 3 ID upload cards on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'National ID Photos'**
  String get screenVerifyPhotosSectionTitle;

  /// Front ID card photo slot title on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'ID Card Front Photo'**
  String get screenVerifyPhotoFrontTitle;

  /// Front ID card photo slot subtitle on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Capture a clear front photo of your ID card'**
  String get screenVerifyPhotoFrontHint;

  /// Back ID card photo slot title on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'ID Card Back Photo'**
  String get screenVerifyPhotoBackTitle;

  /// Back ID card photo slot subtitle on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Capture a clear back photo of your ID card'**
  String get screenVerifyPhotoBackHint;

  /// Selfie with ID card photo slot title on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Selfie with ID Card'**
  String get screenVerifyPhotoSelfieTitle;

  /// Selfie with ID card photo slot subtitle on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Take a clear photo of your face while holding the ID card'**
  String get screenVerifyPhotoSelfieHint;

  /// Status subtitle when a photo is selected in the current VerifyIdentityScreen draft.
  ///
  /// In en, this message translates to:
  /// **'Photo selected — tap to replace'**
  String get screenVerifyPhotoAttachedLabel;

  /// Bottom sheet title asking whether to capture ID photo from camera or gallery on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Choose Photo Source'**
  String get screenVerifyPhotoSourceTitle;

  /// Option to capture a document photo using the camera on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Take Photo with Camera'**
  String get screenVerifyPhotoSourceCamera;

  /// Option to pick a document photo from the photo gallery on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Choose from Gallery'**
  String get screenVerifyPhotoSourceGallery;

  /// Error shown when picking or compressing an identity photo fails on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Could not process the selected photo. Please choose a valid image and try again.'**
  String get screenVerifyPhotoPickError;

  /// Loading label shown while compressing an identity photo on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Optimizing photo...'**
  String get screenVerifyPhotoProcessingLabel;

  /// Primary CTA button text on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Submit'**
  String get screenVerifySubmitBtn;

  /// Success message after submitting identity verification on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Identity verification submitted for review.'**
  String get screenVerifySubmittedToast;

  /// Sequential validation error when an ID photo slot is missing on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Please attach this photo to continue.'**
  String get screenVerifyPhotoRequiredError;

  /// Nationality option Yemen on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Yemen'**
  String get screenVerifyNationalityYemen;

  /// Nationality option Saudi Arabia on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Saudi Arabia'**
  String get screenVerifyNationalitySaudi;

  /// Nationality option UAE on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'United Arab Emirates'**
  String get screenVerifyNationalityUae;

  /// Nationality option Oman on VerifyIdentityScreen.
  ///
  /// In en, this message translates to:
  /// **'Oman'**
  String get screenVerifyNationalityOman;

  /// Banner title shown in ConnectivityBanner when device loses connectivity.
  ///
  /// In en, this message translates to:
  /// **'No internet connection'**
  String get screenConnectivityBannerOfflineTitle;

  /// Banner subtitle in ConnectivityBanner explaining saved work stays safe while offline.
  ///
  /// In en, this message translates to:
  /// **'Your work stays saved. Updates will resume once connected.'**
  String get screenConnectivityBannerOfflineSubtitle;

  /// Feedback shown by ConnectivityBanner when network connectivity returns.
  ///
  /// In en, this message translates to:
  /// **'Internet connection restored.'**
  String get screenConnectivityBannerRestoredMessage;

  /// Title of SessionExpiredReauthSheet when session cannot refresh silently.
  ///
  /// In en, this message translates to:
  /// **'Session Expired'**
  String get screenReauthSheetTitle;

  /// Subtitle inside SessionExpiredReauthSheet.
  ///
  /// In en, this message translates to:
  /// **'Enter your password to verify your identity and continue without losing your current work.'**
  String get screenReauthSheetSubtitle;

  /// Read-only label displaying the user phone number inside SessionExpiredReauthSheet.
  ///
  /// In en, this message translates to:
  /// **'Registered Mobile Number'**
  String get screenReauthSheetPhoneLabel;

  /// Password field label inside SessionExpiredReauthSheet.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get screenReauthSheetPasswordLabel;

  /// Password placeholder hint inside SessionExpiredReauthSheet.
  ///
  /// In en, this message translates to:
  /// **'Enter your password'**
  String get screenReauthSheetPasswordHint;

  /// Primary confirm CTA inside SessionExpiredReauthSheet.
  ///
  /// In en, this message translates to:
  /// **'Verify & Continue'**
  String get screenReauthSheetVerifyBtn;

  /// Secondary non-blocking sign out button inside SessionExpiredReauthSheet.
  ///
  /// In en, this message translates to:
  /// **'Sign Out'**
  String get screenReauthSheetSignOutBtn;

  /// Success message shown after SessionExpiredReauthSheet re-authentication completes.
  ///
  /// In en, this message translates to:
  /// **'Session restored successfully.'**
  String get screenReauthSheetSuccessMessage;

  /// Notice banner displayed on LoginScreen when redirected with reason=session_expired.
  ///
  /// In en, this message translates to:
  /// **'Your session has expired. Please sign in again to continue.'**
  String get screenLoginSessionExpiredNotice;

  /// Primary CTA button on PasswordResetScreen starting OTP dispatch.
  ///
  /// In en, this message translates to:
  /// **'Send Verification Code'**
  String get screenPasswordResetSendOtpBtn;

  /// Hint banner shown only when backend settings return a DEV_PREVIEW code.
  ///
  /// In en, this message translates to:
  /// **'Development verification code: {code}'**
  String screenOtpDevPreviewHint(String code);

  /// Dynamic-length OTP instruction subtitle on OtpVerificationScreen.
  ///
  /// In en, this message translates to:
  /// **'Enter the {count}-digit verification code sent to your mobile number'**
  String screenOtpSubtitleDynamic(int count);

  /// Dynamic-length validation error when OTP boxes are incomplete.
  ///
  /// In en, this message translates to:
  /// **'Please enter the complete {count}-digit verification code'**
  String screenOtpIncompleteErrorDynamic(int count);

  /// Label for unified customer code in AccountTabView hero card.
  ///
  /// In en, this message translates to:
  /// **'Customer Code'**
  String get screenAccountCustomerCodeLabel;

  /// Confirmation message after copying unified customer code.
  ///
  /// In en, this message translates to:
  /// **'Customer code copied'**
  String get screenAccountCustomerCodeCopied;

  /// Error shown when active terms version cannot be fetched from backend.
  ///
  /// In en, this message translates to:
  /// **'Unable to load active terms right now; please check your connection and try again.'**
  String get screenRegisterTermsLoadingError;

  /// Dynamic minimum password length error driven by backend system settings.
  ///
  /// In en, this message translates to:
  /// **'Password must be at least {min} characters and include uppercase, lowercase letters, and a digit.'**
  String errorValidationPasswordMinLengthDynamic(int min);

  /// Title on OtpVerificationScreen when verifying a new device login challenge.
  ///
  /// In en, this message translates to:
  /// **'Verify New Device'**
  String get screenOtpDeviceTitle;

  /// Subtitle on OtpVerificationScreen when verifying a new device login challenge.
  ///
  /// In en, this message translates to:
  /// **'A sign-in from a new device was detected. Enter the verification code sent to your phone.'**
  String get screenOtpDeviceSubtitle;

  /// Menu row label on AccountTabView opening Manage Devices screen.
  ///
  /// In en, this message translates to:
  /// **'Manage Devices'**
  String get screenAccountSessionsMenu;

  /// Menu row label on AccountTabView opening AccountDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Delete Account'**
  String get screenAccountDeleteMenu;

  /// Button label on SecurityBlockScreen returning to LoginScreen.
  ///
  /// In en, this message translates to:
  /// **'Back to Sign In'**
  String get screenSecurityBlockBackToLogin;

  /// Action button on SecurityBlockScreen for locked accounts.
  ///
  /// In en, this message translates to:
  /// **'Forgot Password?'**
  String get screenSecurityBlockForgotPassword;

  /// Action button on SecurityBlockScreen for deleted accounts.
  ///
  /// In en, this message translates to:
  /// **'Create New Account'**
  String get screenSecurityBlockCreateAccount;

  /// Title on SecurityBlockScreen when account is locked.
  ///
  /// In en, this message translates to:
  /// **'Sign-In Temporarily Restricted'**
  String get screenSecurityBlockLockedTitle;

  /// Subtitle on SecurityBlockScreen when account is locked.
  ///
  /// In en, this message translates to:
  /// **'Sign-in attempts have been temporarily paused for security. Please try again later or reset your password.'**
  String get screenSecurityBlockLockedSubtitle;

  /// Countdown badge on SecurityBlockScreen when lockedUntil is known.
  ///
  /// In en, this message translates to:
  /// **'Time remaining: {minutes} min'**
  String screenSecurityBlockLockedCountdown(int minutes);

  /// Title on SecurityBlockScreen when account is banned.
  ///
  /// In en, this message translates to:
  /// **'Account Restricted'**
  String get screenSecurityBlockBannedTitle;

  /// Subtitle on SecurityBlockScreen when account is banned.
  ///
  /// In en, this message translates to:
  /// **'Access to this account has been restricted. Please contact support for assistance.'**
  String get screenSecurityBlockBannedSubtitle;

  /// Title on SecurityBlockScreen when portal account is suspended.
  ///
  /// In en, this message translates to:
  /// **'Portal Access Suspended'**
  String get screenSecurityBlockSuspendedTitle;

  /// Subtitle on SecurityBlockScreen when portal account is suspended.
  ///
  /// In en, this message translates to:
  /// **'Access to this portal is temporarily suspended. Please contact support.'**
  String get screenSecurityBlockSuspendedSubtitle;

  /// Title on SecurityBlockScreen when portal account is revoked.
  ///
  /// In en, this message translates to:
  /// **'Portal Access Revoked'**
  String get screenSecurityBlockRevokedTitle;

  /// Subtitle on SecurityBlockScreen when portal account is revoked.
  ///
  /// In en, this message translates to:
  /// **'This account is no longer authorized to access this portal.'**
  String get screenSecurityBlockRevokedSubtitle;

  /// Title on SecurityBlockScreen when account is deleted.
  ///
  /// In en, this message translates to:
  /// **'Account Inactive'**
  String get screenSecurityBlockDeletedTitle;

  /// Subtitle on SecurityBlockScreen when account is deleted.
  ///
  /// In en, this message translates to:
  /// **'This account is no longer available for sign-in. You can create a new account anytime.'**
  String get screenSecurityBlockDeletedSubtitle;

  /// Status pill on PendingDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Pending Deletion'**
  String get screenPendingDeletionBadge;

  /// Title on PendingDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Account Deletion Under Review'**
  String get screenPendingDeletionTitle;

  /// Subtitle on PendingDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Your account deletion request has been received and is under administrative review. You may cancel the request to restore access immediately.'**
  String get screenPendingDeletionSubtitle;

  /// Primary button on PendingDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Cancel Deletion & Restore Account'**
  String get screenPendingDeletionCancelBtn;

  /// Sign out button on PendingDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Sign Out'**
  String get screenPendingDeletionSignOutBtn;

  /// Title on ChangePasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Change Password'**
  String get screenChangePasswordTitle;

  /// Subtitle on ChangePasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Use a strong password to protect your account.'**
  String get screenChangePasswordSubtitle;

  /// Field label for current password on ChangePasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Current Password'**
  String get screenChangePasswordCurrentLabel;

  /// Field label for new password on ChangePasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'New Password'**
  String get screenChangePasswordNewLabel;

  /// Field label for confirming new password on ChangePasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Confirm New Password'**
  String get screenChangePasswordConfirmLabel;

  /// Submit button on ChangePasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Save New Password'**
  String get screenChangePasswordSubmitBtn;

  /// Success message after changing password on ChangePasswordScreen.
  ///
  /// In en, this message translates to:
  /// **'Your password has been updated.'**
  String get screenChangePasswordSuccess;

  /// Title on Manage Devices screen.
  ///
  /// In en, this message translates to:
  /// **'Manage Devices'**
  String get screenSessionsTitle;

  /// Subtitle on Manage Devices screen.
  ///
  /// In en, this message translates to:
  /// **'Your primary device is protected and cannot be removed directly; you may set this device as primary or remove other devices.'**
  String get screenSessionsSubtitle;

  /// Empty state on Manage Devices screen.
  ///
  /// In en, this message translates to:
  /// **'No trusted devices found.'**
  String get screenSessionsEmpty;

  /// Badge on Manage Devices screen for the primary device.
  ///
  /// In en, this message translates to:
  /// **'Primary Device'**
  String get screenSessionsPrimaryBadge;

  /// Badge on Manage Devices screen for the current device.
  ///
  /// In en, this message translates to:
  /// **'Current Device'**
  String get screenSessionsCurrentDeviceBadge;

  /// Badge on Manage Devices screen when the device has an active session.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get screenSessionsActiveBadge;

  /// Label for the last login timestamp on a trusted device card.
  ///
  /// In en, this message translates to:
  /// **'Last login'**
  String get screenSessionsLastLoginLabel;

  /// Localized Android platform label on Manage Devices screen.
  ///
  /// In en, this message translates to:
  /// **'Android'**
  String get screenSessionsPlatformAndroid;

  /// Localized iOS platform label on Manage Devices screen.
  ///
  /// In en, this message translates to:
  /// **'iPhone'**
  String get screenSessionsPlatformIos;

  /// Localized Web platform label on Manage Devices screen.
  ///
  /// In en, this message translates to:
  /// **'Web'**
  String get screenSessionsPlatformWeb;

  /// Localized fallback platform label on Manage Devices screen.
  ///
  /// In en, this message translates to:
  /// **'Device'**
  String get screenSessionsPlatformOther;

  /// Action button on Manage Devices screen to remove a non-primary device.
  ///
  /// In en, this message translates to:
  /// **'Remove Device'**
  String get screenSessionsRemoveBtn;

  /// Dialog title on Manage Devices screen for removing a trusted device.
  ///
  /// In en, this message translates to:
  /// **'Remove Device'**
  String get screenSessionsRemoveTitle;

  /// Dialog subtitle on Manage Devices screen for removing a trusted device.
  ///
  /// In en, this message translates to:
  /// **'Enter your current password to confirm removing this device from trusted devices.'**
  String get screenSessionsRemoveSubtitle;

  /// Action button on Manage Devices screen to log out from all other devices.
  ///
  /// In en, this message translates to:
  /// **'Log out from all other devices'**
  String get screenSessionsLogoutOthersBtn;

  /// Action button on Manage Devices screen to promote the current device to primary.
  ///
  /// In en, this message translates to:
  /// **'Set as Primary Device'**
  String get screenSessionsPromoteBtn;

  /// Dialog title on Manage Devices screen for primary device promotion.
  ///
  /// In en, this message translates to:
  /// **'Set Primary Device'**
  String get screenSessionsPromoteTitle;

  /// Dialog subtitle on Manage Devices screen for primary device promotion.
  ///
  /// In en, this message translates to:
  /// **'Enter your current password to confirm setting this device as your primary device.'**
  String get screenSessionsPromoteSubtitle;

  /// Cancel button in Manage Devices dialog.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get screenSessionsCancelBtn;

  /// Confirm button in Manage Devices dialog.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get screenSessionsConfirmBtn;

  /// Success message after removing a trusted device.
  ///
  /// In en, this message translates to:
  /// **'Device removed successfully.'**
  String get screenSessionsRemovedSuccess;

  /// Success message after logging out from all other devices.
  ///
  /// In en, this message translates to:
  /// **'Logged out from all other devices successfully.'**
  String get screenSessionsLogoutOthersSuccess;

  /// Success message after promoting the current device to primary.
  ///
  /// In en, this message translates to:
  /// **'This device has been set as your primary device.'**
  String get screenSessionsPromotedSuccess;

  /// Title on AccountDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Request Account Deletion'**
  String get screenAccountDeletionTitle;

  /// Warning banner on AccountDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Operations will be paused immediately upon submission pending admin review until cancelled or permanently approved.'**
  String get screenAccountDeletionWarning;

  /// Optional reason label on AccountDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Deletion Reason (Optional)'**
  String get screenAccountDeletionReasonLabel;

  /// Optional reason placeholder on AccountDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Share your reason if you wish...'**
  String get screenAccountDeletionReasonHint;

  /// Password confirmation label on AccountDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Confirm Current Password'**
  String get screenAccountDeletionPasswordLabel;

  /// Submit button on AccountDeletionScreen.
  ///
  /// In en, this message translates to:
  /// **'Submit Deletion Request'**
  String get screenAccountDeletionSubmitBtn;

  /// Success message after submitting account deletion request.
  ///
  /// In en, this message translates to:
  /// **'Your account deletion request has been submitted.'**
  String get screenAccountDeletionSuccess;

  /// Fallback success feedback when server message is empty.
  ///
  /// In en, this message translates to:
  /// **'Action completed successfully.'**
  String get errorValidationActionSuccessFallback;

  /// Title on home banner when verification was rejected.
  ///
  /// In en, this message translates to:
  /// **'Account Verification Rejected'**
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

  /// Role label for individual shipper.
  ///
  /// In en, this message translates to:
  /// **'Individual Shipper'**
  String get screenAccountTypeIndividual;

  /// Role label for business shipper.
  ///
  /// In en, this message translates to:
  /// **'Business Shipper'**
  String get screenAccountTypeBusiness;

  /// Menu title to upgrade to business shipper.
  ///
  /// In en, this message translates to:
  /// **'Upgrade to Business Shipper'**
  String get screenAccountUpgradeBusinessTitle;

  /// Menu subtitle for business shipper upgrade.
  ///
  /// In en, this message translates to:
  /// **'Verify commercial registration & tax card'**
  String get screenAccountUpgradeBusinessSubtitle;

  /// Menu title for profile & documents.
  ///
  /// In en, this message translates to:
  /// **'My Profile & Documents'**
  String get screenAccountProfileDocumentsTitle;

  /// Menu subtitle for profile & documents.
  ///
  /// In en, this message translates to:
  /// **'View approved documents & submit renewals'**
  String get screenAccountProfileDocumentsSubtitle;

  /// Page title for business shipper upgrade.
  ///
  /// In en, this message translates to:
  /// **'Upgrade to Business Shipper'**
  String get screenUpgradeBusinessTitle;

  /// Enterprise name field label.
  ///
  /// In en, this message translates to:
  /// **'Enterprise / Company Name'**
  String get screenUpgradeBusinessEnterpriseLabel;

  /// Enterprise name field hint.
  ///
  /// In en, this message translates to:
  /// **'Enter enterprise name as in commercial registration'**
  String get screenUpgradeBusinessEnterpriseHint;

  /// CR number field label.
  ///
  /// In en, this message translates to:
  /// **'Commercial Registration Number'**
  String get screenUpgradeBusinessCrNumberLabel;

  /// CR expiry date field label.
  ///
  /// In en, this message translates to:
  /// **'CR Expiry Date'**
  String get screenUpgradeBusinessCrExpiryLabel;

  /// Section title for company documents.
  ///
  /// In en, this message translates to:
  /// **'Required Company Documents'**
  String get screenUpgradeBusinessDocsSectionTitle;

  /// CR format selector label.
  ///
  /// In en, this message translates to:
  /// **'Commercial Registration Format'**
  String get screenUpgradeBusinessCrModeLabel;

  /// CR front/back images option.
  ///
  /// In en, this message translates to:
  /// **'Images (Front & Back)'**
  String get screenUpgradeBusinessCrModeImages;

  /// CR PDF option.
  ///
  /// In en, this message translates to:
  /// **'PDF File'**
  String get screenUpgradeBusinessCrModePdf;

  /// CR front photo label.
  ///
  /// In en, this message translates to:
  /// **'Commercial Registration (Front)'**
  String get screenUpgradeBusinessCrFrontLabel;

  /// CR back photo label.
  ///
  /// In en, this message translates to:
  /// **'Commercial Registration (Back)'**
  String get screenUpgradeBusinessCrBackLabel;

  /// CR PDF label.
  ///
  /// In en, this message translates to:
  /// **'Commercial Registration (PDF)'**
  String get screenUpgradeBusinessCrPdfLabel;

  /// Tax card photo label.
  ///
  /// In en, this message translates to:
  /// **'Tax Card'**
  String get screenUpgradeBusinessTaxCardLabel;

  /// Submit button for business upgrade.
  ///
  /// In en, this message translates to:
  /// **'Submit Upgrade Request'**
  String get screenUpgradeBusinessSubmitBtn;

  /// Resubmit button for business upgrade.
  ///
  /// In en, this message translates to:
  /// **'Resubmit Upgrade Request'**
  String get screenUpgradeBusinessResubmitBtn;

  /// Snackbar after submitting business upgrade.
  ///
  /// In en, this message translates to:
  /// **'Business upgrade request submitted for review.'**
  String get screenUpgradeBusinessSubmitSuccess;

  /// Title for profile documents screen.
  ///
  /// In en, this message translates to:
  /// **'My Profile & Documents'**
  String get screenProfileDocsTitle;

  /// Personal ID card title.
  ///
  /// In en, this message translates to:
  /// **'National ID'**
  String get screenProfileDocsPersonalIdTitle;

  /// Company documents card title.
  ///
  /// In en, this message translates to:
  /// **'Company Documents'**
  String get screenProfileDocsCompanyTitle;

  /// Verified badge label.
  ///
  /// In en, this message translates to:
  /// **'Verified'**
  String get screenProfileDocsStatusVerified;

  /// Expiring soon badge label.
  ///
  /// In en, this message translates to:
  /// **'Expiring Soon'**
  String get screenProfileDocsStatusExpiringSoon;

  /// Expired badge label.
  ///
  /// In en, this message translates to:
  /// **'Expired'**
  String get screenProfileDocsStatusExpired;

  /// Rejected badge label.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get screenProfileDocsStatusRejected;

  /// Button to update/renew a document.
  ///
  /// In en, this message translates to:
  /// **'Update Document'**
  String get screenProfileDocsUpdateBtn;

  /// Hint on profile documents when unverified.
  ///
  /// In en, this message translates to:
  /// **'You can upgrade to Business Shipper after Personal ID approval.'**
  String get screenProfileDocsUpgradeHint;

  /// Validation error for empty enterprise name.
  ///
  /// In en, this message translates to:
  /// **'Please enter the enterprise name.'**
  String get errorValidationCompanyEnterpriseRequired;

  /// Validation error for empty CR number.
  ///
  /// In en, this message translates to:
  /// **'Please enter the commercial registration number.'**
  String get errorValidationCompanyCrNumberRequired;

  /// Validation error for empty CR expiry date.
  ///
  /// In en, this message translates to:
  /// **'Please select the CR expiry date.'**
  String get errorValidationCompanyCrExpiryRequired;

  /// Validation error for expired CR date.
  ///
  /// In en, this message translates to:
  /// **'Commercial registration expiry date cannot be in the past.'**
  String get errorValidationCompanyCrExpired;

  /// Validation error for missing CR front photo.
  ///
  /// In en, this message translates to:
  /// **'Please attach the commercial registration (front) photo.'**
  String get errorValidationCompanyCrFrontRequired;

  /// Validation error for missing CR back photo.
  ///
  /// In en, this message translates to:
  /// **'Please attach the commercial registration (back) photo.'**
  String get errorValidationCompanyCrBackRequired;

  /// Validation error for missing tax card photo.
  ///
  /// In en, this message translates to:
  /// **'Please attach the tax card photo.'**
  String get errorValidationCompanyTaxCardRequired;

  /// Validation error when submitting unchanged draft.
  ///
  /// In en, this message translates to:
  /// **'No changes were made to the data or attachments.'**
  String get errorValidationNoChangesToSubmit;

  /// Rule 20 offline modal message.
  ///
  /// In en, this message translates to:
  /// **'You are offline'**
  String get dialogOfflineMessage;

  /// Rule 17 modal message when initial data fetch fails offline.
  ///
  /// In en, this message translates to:
  /// **'Unable to fetch data'**
  String get dialogDataFetchErrorMessage;

  /// Rule 17 single dismiss button label on offline and data-fetch failure modals.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get dialogRetryBtn;

  /// Rule 20 single acknowledgement button.
  ///
  /// In en, this message translates to:
  /// **'OK'**
  String get dialogAcknowledgeBtn;

  /// One-time general rejection toast shown on Home.
  ///
  /// In en, this message translates to:
  /// **'Verification request rejected — check notifications'**
  String get toastVerificationRejectedGeneral;

  /// One-time general expiring soon toast shown on Home.
  ///
  /// In en, this message translates to:
  /// **'One of your documents is expiring soon — please update'**
  String get toastVerificationExpiringSoonGeneral;

  /// One-time general expired toast shown on Home.
  ///
  /// In en, this message translates to:
  /// **'One of your documents has expired — please update'**
  String get toastVerificationExpiredGeneral;

  /// One-time toast when a post-approval section update is rejected.
  ///
  /// In en, this message translates to:
  /// **'Update rejected for {sectionLabel} — check notifications'**
  String toastSectionUpdateRejected(String sectionLabel);

  /// One-time toast when a post-approval section update is approved.
  ///
  /// In en, this message translates to:
  /// **'Update approved for {sectionLabel}'**
  String toastSectionUpdateApproved(String sectionLabel);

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

  /// No description provided for @screenVerifyDateDay.
  ///
  /// In en, this message translates to:
  /// **'Day'**
  String get screenVerifyDateDay;

  /// No description provided for @screenVerifyDateMonth.
  ///
  /// In en, this message translates to:
  /// **'Month'**
  String get screenVerifyDateMonth;

  /// No description provided for @screenVerifyDateYear.
  ///
  /// In en, this message translates to:
  /// **'Year'**
  String get screenVerifyDateYear;

  /// No description provided for @screenVerifyDateCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get screenVerifyDateCancel;

  /// No description provided for @screenVerifyDateConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get screenVerifyDateConfirm;

  /// ID number format validation.
  ///
  /// In en, this message translates to:
  /// **'ID number must contain only letters, digits, or \'-\'.'**
  String get errorValidationInvalidIdNumber;

  /// Minimum 18+ age validation.
  ///
  /// In en, this message translates to:
  /// **'Applicant must be at least 18 years old.'**
  String get errorValidationUnderAge;

  /// Issue date vs birth date validation.
  ///
  /// In en, this message translates to:
  /// **'Issue date must be after birth date and not in the future.'**
  String get errorValidationIssueBeforeBirth;

  /// Issue date future validation.
  ///
  /// In en, this message translates to:
  /// **'Issue date cannot be in the future.'**
  String get errorValidationIssueInFuture;

  /// Expiry date vs issue date validation.
  ///
  /// In en, this message translates to:
  /// **'Expiry date must be after issue date.'**
  String get errorValidationExpiryBeforeIssue;

  /// Expired ID date validation.
  ///
  /// In en, this message translates to:
  /// **'Document expiry date cannot be in the past.'**
  String get errorValidationDocumentExpired;

  /// National ID option inside Shipper Profile accordion.
  ///
  /// In en, this message translates to:
  /// **'National ID'**
  String get screenAccountNationalId;

  /// Business documents option inside Shipper Profile accordion.
  ///
  /// In en, this message translates to:
  /// **'Business Documents'**
  String get screenAccountBusinessDocs;

  /// Title inside SessionExpiredReauthSheet when Device OTP is required.
  ///
  /// In en, this message translates to:
  /// **'Device Verification'**
  String get screenReauthDeviceOtpTitle;

  /// Subtitle inside SessionExpiredReauthSheet when Device OTP is required.
  ///
  /// In en, this message translates to:
  /// **'This device is no longer trusted. Enter the verification code sent to your mobile number to continue.'**
  String get screenReauthDeviceOtpSubtitle;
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
