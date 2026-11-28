import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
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

  static AppLocalizations? of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations);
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
  static const List<Locale> supportedLocales = <Locale>[Locale('ar')];

  /// No description provided for @appTitle.
  ///
  /// In ar, this message translates to:
  /// **'حمولة — النقل الثقيل'**
  String get appTitle;

  /// No description provided for @appName.
  ///
  /// In ar, this message translates to:
  /// **'حمولة'**
  String get appName;

  /// No description provided for @appTagline.
  ///
  /// In ar, this message translates to:
  /// **'منصتك الذكية لربط الشحنات والشاحنات'**
  String get appTagline;

  /// No description provided for @currencySymbolYer.
  ///
  /// In ar, this message translates to:
  /// **'ر.ي'**
  String get currencySymbolYer;

  /// No description provided for @currencyNameYer.
  ///
  /// In ar, this message translates to:
  /// **'ريال يمني'**
  String get currencyNameYer;

  /// No description provided for @actionBack.
  ///
  /// In ar, this message translates to:
  /// **'رجوع'**
  String get actionBack;

  /// No description provided for @actionNext.
  ///
  /// In ar, this message translates to:
  /// **'التالي'**
  String get actionNext;

  /// No description provided for @actionSkip.
  ///
  /// In ar, this message translates to:
  /// **'تخطي'**
  String get actionSkip;

  /// No description provided for @actionSkipNow.
  ///
  /// In ar, this message translates to:
  /// **'تخطي الآن'**
  String get actionSkipNow;

  /// No description provided for @actionSave.
  ///
  /// In ar, this message translates to:
  /// **'حفظ'**
  String get actionSave;

  /// No description provided for @actionCancel.
  ///
  /// In ar, this message translates to:
  /// **'إلغاء'**
  String get actionCancel;

  /// No description provided for @actionConfirm.
  ///
  /// In ar, this message translates to:
  /// **'تأكيد'**
  String get actionConfirm;

  /// No description provided for @actionRetry.
  ///
  /// In ar, this message translates to:
  /// **'إعادة المحاولة'**
  String get actionRetry;

  /// No description provided for @actionClose.
  ///
  /// In ar, this message translates to:
  /// **'إغلاق'**
  String get actionClose;

  /// No description provided for @actionLogout.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الخروج'**
  String get actionLogout;

  /// No description provided for @actionLogoutConfirmTitle.
  ///
  /// In ar, this message translates to:
  /// **'تأكيد تسجيل الخروج'**
  String get actionLogoutConfirmTitle;

  /// No description provided for @actionLogoutConfirmMessage.
  ///
  /// In ar, this message translates to:
  /// **'هل أنت متأكد من رغبتك في تسجيل الخروج من هذا الجهاز؟'**
  String get actionLogoutConfirmMessage;

  /// No description provided for @statusUnverified.
  ///
  /// In ar, this message translates to:
  /// **'غير موثق'**
  String get statusUnverified;

  /// No description provided for @statusPendingReview.
  ///
  /// In ar, this message translates to:
  /// **'قيد المراجعة'**
  String get statusPendingReview;

  /// No description provided for @statusClarificationRequested.
  ///
  /// In ar, this message translates to:
  /// **'مطلوب استيضاح'**
  String get statusClarificationRequested;

  /// No description provided for @statusRejected.
  ///
  /// In ar, this message translates to:
  /// **'مرفوض — يتطلب تعديل'**
  String get statusRejected;

  /// No description provided for @statusVerified.
  ///
  /// In ar, this message translates to:
  /// **'موثق ومعتمد'**
  String get statusVerified;

  /// No description provided for @clarificationBannerTitle.
  ///
  /// In ar, this message translates to:
  /// **'مطلوب استيضاح لطلب التوثيق'**
  String get clarificationBannerTitle;

  /// No description provided for @clarificationBannerSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'يرجى مراجعة ملاحظات فريق التدقيق وتعديل المطلوب'**
  String get clarificationBannerSubtitle;

  /// No description provided for @rejectionBannerTitle.
  ///
  /// In ar, this message translates to:
  /// **'تم رفض طلب التوثيق'**
  String get rejectionBannerTitle;

  /// No description provided for @rejectionBannerSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'يمكنك مراجعة السبب وتصحيح النواقص وإعادة تقديم الطلب'**
  String get rejectionBannerSubtitle;

  /// No description provided for @greetingHello.
  ///
  /// In ar, this message translates to:
  /// **'أهلاً'**
  String get greetingHello;

  /// No description provided for @greetingHelloWithName.
  ///
  /// In ar, this message translates to:
  /// **'أهلاً، {name}'**
  String greetingHelloWithName(String name);

  /// No description provided for @settingsTitle.
  ///
  /// In ar, this message translates to:
  /// **'الإعدادات'**
  String get settingsTitle;

  /// No description provided for @settingsAppearanceSection.
  ///
  /// In ar, this message translates to:
  /// **'المظهر والعرض'**
  String get settingsAppearanceSection;

  /// No description provided for @settingsThemeSystem.
  ///
  /// In ar, this message translates to:
  /// **'تلقائي حسب النظام'**
  String get settingsThemeSystem;

  /// No description provided for @settingsThemeLight.
  ///
  /// In ar, this message translates to:
  /// **'الوضع الفاتح'**
  String get settingsThemeLight;

  /// No description provided for @settingsThemeDark.
  ///
  /// In ar, this message translates to:
  /// **'الوضع الداكن'**
  String get settingsThemeDark;

  /// No description provided for @settingsSecuritySection.
  ///
  /// In ar, this message translates to:
  /// **'الأمان والوصول'**
  String get settingsSecuritySection;

  /// No description provided for @settingsBiometricTitle.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل الدخول بالبصمة'**
  String get settingsBiometricTitle;

  /// No description provided for @settingsBiometricSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'استخدام البصمة أو التعرف الحيوي لتسريع الدخول على هذا الجهاز'**
  String get settingsBiometricSubtitle;

  /// No description provided for @settingsLanguageSection.
  ///
  /// In ar, this message translates to:
  /// **'اللغة'**
  String get settingsLanguageSection;

  /// No description provided for @settingsLanguageArabicOnly.
  ///
  /// In ar, this message translates to:
  /// **'العربية (اللغة الافتراضية المعتمدة)'**
  String get settingsLanguageArabicOnly;

  /// No description provided for @featureRequiresBackendTitle.
  ///
  /// In ar, this message translates to:
  /// **'الخدمة غير متاحة حالياً'**
  String get featureRequiresBackendTitle;

  /// No description provided for @featureRequiresBackendBody.
  ///
  /// In ar, this message translates to:
  /// **'سيتم تفعيل هذه الخدمة فور استكمال ربط الواجهات البرمجية في الخادم.'**
  String get featureRequiresBackendBody;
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
      <String>['ar'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
