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
  /// **'Ahmed Mohammed'**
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
  /// **'Password must be at least 8 characters and include letters and numbers.'**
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
