import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'shipper_localizations_ar.dart';
import 'shipper_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of ShipperLocalizations
/// returned by `ShipperLocalizations.of(context)`.
///
/// Applications need to include `ShipperLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/shipper_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: ShipperLocalizations.localizationsDelegates,
///   supportedLocales: ShipperLocalizations.supportedLocales,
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
/// be consistent with the languages listed in the ShipperLocalizations.supportedLocales
/// property.
abstract class ShipperLocalizations {
  ShipperLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static ShipperLocalizations of(BuildContext context) {
    return Localizations.of<ShipperLocalizations>(
      context,
      ShipperLocalizations,
    )!;
  }

  static const LocalizationsDelegate<ShipperLocalizations> delegate =
      _ShipperLocalizationsDelegate();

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

  /// No description provided for @shipperAppTitle.
  ///
  /// In ar, this message translates to:
  /// **'حمولة — الشاحن'**
  String get shipperAppTitle;

  /// No description provided for @shipperLoginSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'دخول الشاحنين لإدارة الشحنات'**
  String get shipperLoginSubtitle;

  /// No description provided for @shipperRegisterSubtitle.
  ///
  /// In ar, this message translates to:
  /// **'تسجيل حساب شاحن جديد'**
  String get shipperRegisterSubtitle;
}

class _ShipperLocalizationsDelegate
    extends LocalizationsDelegate<ShipperLocalizations> {
  const _ShipperLocalizationsDelegate();

  @override
  Future<ShipperLocalizations> load(Locale locale) {
    return SynchronousFuture<ShipperLocalizations>(
      lookupShipperLocalizations(locale),
    );
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_ShipperLocalizationsDelegate old) => false;
}

ShipperLocalizations lookupShipperLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return ShipperLocalizationsAr();
    case 'en':
      return ShipperLocalizationsEn();
  }

  throw FlutterError(
    'ShipperLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
