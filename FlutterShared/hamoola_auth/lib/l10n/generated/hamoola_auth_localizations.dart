import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'hamoola_auth_localizations_ar.dart';
import 'hamoola_auth_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of HamoolaAuthLocalizations
/// returned by `HamoolaAuthLocalizations.of(context)`.
///
/// Applications need to include `HamoolaAuthLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/hamoola_auth_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: HamoolaAuthLocalizations.localizationsDelegates,
///   supportedLocales: HamoolaAuthLocalizations.supportedLocales,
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
/// be consistent with the languages listed in the HamoolaAuthLocalizations.supportedLocales
/// property.
abstract class HamoolaAuthLocalizations {
  HamoolaAuthLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static HamoolaAuthLocalizations of(BuildContext context) {
    return Localizations.of<HamoolaAuthLocalizations>(
      context,
      HamoolaAuthLocalizations,
    )!;
  }

  static const LocalizationsDelegate<HamoolaAuthLocalizations> delegate =
      _HamoolaAuthLocalizationsDelegate();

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

  /// No description provided for @authLoginTitle.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الدخول'**
  String get authLoginTitle;

  /// No description provided for @authRegisterTitle.
  ///
  /// In ar, this message translates to:
  /// **'إنشاء حساب'**
  String get authRegisterTitle;

  /// No description provided for @authOtpLabel.
  ///
  /// In ar, this message translates to:
  /// **'رمز التحقق'**
  String get authOtpLabel;

  /// No description provided for @regWelcomeTitle.
  ///
  /// In ar, this message translates to:
  /// **'مرحبا بك في حمولة'**
  String get regWelcomeTitle;

  /// No description provided for @regScreenTitle.
  ///
  /// In ar, this message translates to:
  /// **'قم بإنشاء حسابك'**
  String get regScreenTitle;

  /// No description provided for @regFullNamePlaceholder.
  ///
  /// In ar, this message translates to:
  /// **'الاسم الكامل'**
  String get regFullNamePlaceholder;

  /// No description provided for @regPhonePlaceholder.
  ///
  /// In ar, this message translates to:
  /// **'رقم الهاتف'**
  String get regPhonePlaceholder;

  /// No description provided for @regCountryYemen.
  ///
  /// In ar, this message translates to:
  /// **'اليمن'**
  String get regCountryYemen;

  /// No description provided for @regTermsAgree.
  ///
  /// In ar, this message translates to:
  /// **'أوافق على الشروط والأحكام'**
  String get regTermsAgree;

  /// No description provided for @regTermsScreenTitle.
  ///
  /// In ar, this message translates to:
  /// **'الشروط والأحكام'**
  String get regTermsScreenTitle;

  /// No description provided for @regTermsAgreedBadge.
  ///
  /// In ar, this message translates to:
  /// **'تمت الموافقة'**
  String get regTermsAgreedBadge;

  /// No description provided for @regTermsNotAgreedHint.
  ///
  /// In ar, this message translates to:
  /// **'اضغط لقراءة الشروط والأحكام والموافقة عليها'**
  String get regTermsNotAgreedHint;

  /// No description provided for @regSubmitButton.
  ///
  /// In ar, this message translates to:
  /// **'إنشاء الحساب'**
  String get regSubmitButton;

  /// No description provided for @regAlreadyHaveAccount.
  ///
  /// In ar, this message translates to:
  /// **'لديك حساب بالفعل؟'**
  String get regAlreadyHaveAccount;

  /// No description provided for @regLoginLink.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الدخول'**
  String get regLoginLink;

  /// No description provided for @regTollFree.
  ///
  /// In ar, this message translates to:
  /// **'الرقم المجاني'**
  String get regTollFree;

  /// No description provided for @regCustomerService.
  ///
  /// In ar, this message translates to:
  /// **'خدمة العملاء'**
  String get regCustomerService;

  /// No description provided for @regSupportNotConfigured.
  ///
  /// In ar, this message translates to:
  /// **'معلومات التواصل غير مفعلة حالياً'**
  String get regSupportNotConfigured;

  /// No description provided for @regValidationNameRequired.
  ///
  /// In ar, this message translates to:
  /// **'يرجى إدخال الاسم الكامل.'**
  String get regValidationNameRequired;

  /// No description provided for @regValidationNameTooShort.
  ///
  /// In ar, this message translates to:
  /// **'يجب أن لا يقل الاسم الكامل عن 3 أحرف.'**
  String get regValidationNameTooShort;

  /// No description provided for @regValidationNameTooLong.
  ///
  /// In ar, this message translates to:
  /// **'يجب أن لا يتجاوز الاسم الكامل 200 حرف.'**
  String get regValidationNameTooLong;

  /// No description provided for @regValidationNameInvalidChars.
  ///
  /// In ar, this message translates to:
  /// **'الاسم الكامل يجب أن يحتوي على حروف صالحة فقط.'**
  String get regValidationNameInvalidChars;

  /// No description provided for @regValidationPhoneRequired.
  ///
  /// In ar, this message translates to:
  /// **'يرجى إدخال رقم الهاتف.'**
  String get regValidationPhoneRequired;

  /// No description provided for @regValidationPhoneInvalid.
  ///
  /// In ar, this message translates to:
  /// **'يرجى إدخال رقم هاتف يمني صالح (+967).'**
  String get regValidationPhoneInvalid;

  /// No description provided for @regValidationTermsRequired.
  ///
  /// In ar, this message translates to:
  /// **'يجب الموافقة على الشروط والأحكام للمتابعة.'**
  String get regValidationTermsRequired;

  /// No description provided for @regSubmissionUnavailable.
  ///
  /// In ar, this message translates to:
  /// **'خدمة إرسال التسجيل غير مربوطة بالخادم في هذه المرحلة.'**
  String get regSubmissionUnavailable;
}

class _HamoolaAuthLocalizationsDelegate
    extends LocalizationsDelegate<HamoolaAuthLocalizations> {
  const _HamoolaAuthLocalizationsDelegate();

  @override
  Future<HamoolaAuthLocalizations> load(Locale locale) {
    return SynchronousFuture<HamoolaAuthLocalizations>(
      lookupHamoolaAuthLocalizations(locale),
    );
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_HamoolaAuthLocalizationsDelegate old) => false;
}

HamoolaAuthLocalizations lookupHamoolaAuthLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return HamoolaAuthLocalizationsAr();
    case 'en':
      return HamoolaAuthLocalizationsEn();
  }

  throw FlutterError(
    'HamoolaAuthLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
