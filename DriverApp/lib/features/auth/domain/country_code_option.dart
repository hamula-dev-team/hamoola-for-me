import 'dart:convert';

import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Supported country dial code option for Driver phone auth (offline-first 22-country baseline + live sync cache).
class CountryCodeOption {
  const CountryCodeOption({
    required this.isoCode,
    required this.dialCode,
    required this.iconName,
    required this.maxLength,
    this.minLength = 8,
    this.countryNameAr,
    this.countryNameEn,
  });

  final String isoCode;
  final String dialCode;
  final AppIconName iconName;
  final int minLength;
  final int maxLength;
  final String? countryNameAr;
  final String? countryNameEn;

  static const String _cachePrefKey = 'hamoola_driver_cached_countries_v1';

  String displayName(String languageCode, AppLocalizations l10n) {
    final isEn = languageCode.toLowerCase().startsWith('en');
    final dbName = isEn ? countryNameEn : countryNameAr;
    if (dbName != null && dbName.trim().isNotEmpty) {
      return dbName.trim();
    }
    return localizedName(l10n);
  }

  String localizedName(AppLocalizations l10n) {
    return switch (isoCode) {
      'YE' => l10n.screenLoginCountryYemen,
      'SA' => l10n.screenLoginCountrySaudi,
      'AE' => l10n.screenLoginCountryUae,
      'OM' => l10n.screenLoginCountryOman,
      _ => isoCode,
    };
  }

  static const CountryCodeOption yemen = CountryCodeOption(
    isoCode: 'YE',
    dialCode: '+967',
    iconName: AppIconName.flagYemen,
    minLength: 9,
    maxLength: 9,
    countryNameAr: 'اليمن',
    countryNameEn: 'Yemen',
  );

  static const List<CountryCodeOption> _embeddedBaseline = <CountryCodeOption>[
    yemen,
    CountryCodeOption(isoCode: 'SA', dialCode: '+966', iconName: AppIconName.flagSaudi, minLength: 9, maxLength: 9, countryNameAr: 'السعودية', countryNameEn: 'Saudi Arabia'),
    CountryCodeOption(isoCode: 'AE', dialCode: '+971', iconName: AppIconName.flagUae, minLength: 9, maxLength: 9, countryNameAr: 'الإمارات', countryNameEn: 'United Arab Emirates'),
    CountryCodeOption(isoCode: 'OM', dialCode: '+968', iconName: AppIconName.flagOman, minLength: 8, maxLength: 8, countryNameAr: 'عُمان', countryNameEn: 'Oman'),
    CountryCodeOption(isoCode: 'KW', dialCode: '+965', iconName: AppIconName.phoneTollFree, minLength: 8, maxLength: 8, countryNameAr: 'الكويت', countryNameEn: 'Kuwait'),
    CountryCodeOption(isoCode: 'QA', dialCode: '+974', iconName: AppIconName.phoneTollFree, minLength: 8, maxLength: 8, countryNameAr: 'قطر', countryNameEn: 'Qatar'),
    CountryCodeOption(isoCode: 'BH', dialCode: '+973', iconName: AppIconName.phoneTollFree, minLength: 8, maxLength: 8, countryNameAr: 'البحرين', countryNameEn: 'Bahrain'),
    CountryCodeOption(isoCode: 'EG', dialCode: '+20', iconName: AppIconName.phoneTollFree, minLength: 10, maxLength: 10, countryNameAr: 'مصر', countryNameEn: 'Egypt'),
    CountryCodeOption(isoCode: 'JO', dialCode: '+962', iconName: AppIconName.phoneTollFree, minLength: 9, maxLength: 9, countryNameAr: 'الأردن', countryNameEn: 'Jordan'),
    CountryCodeOption(isoCode: 'IQ', dialCode: '+964', iconName: AppIconName.phoneTollFree, minLength: 10, maxLength: 10, countryNameAr: 'العراق', countryNameEn: 'Iraq'),
    CountryCodeOption(isoCode: 'SY', dialCode: '+963', iconName: AppIconName.phoneTollFree, minLength: 9, maxLength: 9, countryNameAr: 'سوريا', countryNameEn: 'Syria'),
    CountryCodeOption(isoCode: 'LB', dialCode: '+961', iconName: AppIconName.phoneTollFree, minLength: 7, maxLength: 8, countryNameAr: 'لبنان', countryNameEn: 'Lebanon'),
    CountryCodeOption(isoCode: 'PS', dialCode: '+970', iconName: AppIconName.phoneTollFree, minLength: 9, maxLength: 9, countryNameAr: 'فلسطين', countryNameEn: 'Palestine'),
    CountryCodeOption(isoCode: 'SD', dialCode: '+249', iconName: AppIconName.phoneTollFree, minLength: 9, maxLength: 9, countryNameAr: 'السودان', countryNameEn: 'Sudan'),
    CountryCodeOption(isoCode: 'LY', dialCode: '+218', iconName: AppIconName.phoneTollFree, minLength: 9, maxLength: 9, countryNameAr: 'ليبيا', countryNameEn: 'Libya'),
    CountryCodeOption(isoCode: 'TN', dialCode: '+216', iconName: AppIconName.phoneTollFree, minLength: 8, maxLength: 8, countryNameAr: 'تونس', countryNameEn: 'Tunisia'),
    CountryCodeOption(isoCode: 'DZ', dialCode: '+213', iconName: AppIconName.phoneTollFree, minLength: 9, maxLength: 9, countryNameAr: 'الجزائر', countryNameEn: 'Algeria'),
    CountryCodeOption(isoCode: 'MA', dialCode: '+212', iconName: AppIconName.phoneTollFree, minLength: 9, maxLength: 9, countryNameAr: 'المغرب', countryNameEn: 'Morocco'),
    CountryCodeOption(isoCode: 'MR', dialCode: '+222', iconName: AppIconName.phoneTollFree, minLength: 8, maxLength: 8, countryNameAr: 'موريتانيا', countryNameEn: 'Mauritania'),
    CountryCodeOption(isoCode: 'SO', dialCode: '+252', iconName: AppIconName.phoneTollFree, minLength: 8, maxLength: 9, countryNameAr: 'الصومال', countryNameEn: 'Somalia'),
    CountryCodeOption(isoCode: 'DJ', dialCode: '+253', iconName: AppIconName.phoneTollFree, minLength: 8, maxLength: 8, countryNameAr: 'جيبوتي', countryNameEn: 'Djibouti'),
    CountryCodeOption(isoCode: 'KM', dialCode: '+269', iconName: AppIconName.phoneTollFree, minLength: 7, maxLength: 7, countryNameAr: 'جزر القمر', countryNameEn: 'Comoros'),
  ];

  static List<CountryCodeOption> _supported = _embeddedBaseline;

  static List<CountryCodeOption> get supported => _supported;

  static void setSupported(List<CountryCodeOption> items) {
    if (items.isNotEmpty) {
      _supported = List<CountryCodeOption>.unmodifiable(items);
    }
  }

  static Future<void> loadCachedOrDefault() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_cachePrefKey);
      if (raw == null || raw.trim().isEmpty) return;
      final decoded = jsonDecode(raw);
      if (decoded is! List) return;
      final items = decoded
          .whereType<Map<String, dynamic>>()
          .map(CountryCodeOption.fromJson)
          .toList();
      setSupported(items);
    } catch (_) {
      // Fall back to embedded 22-country baseline silently.
    }
  }

  static Future<void> cacheRawList(List<dynamic> rawList) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_cachePrefKey, jsonEncode(rawList));
    } catch (_) {}
  }

  static CountryCodeOption fromDialCode(String dialCode) {
    final trimmed = dialCode.trim();
    return _supported.firstWhere(
      (c) => c.dialCode == trimmed,
      orElse: () => yemen,
    );
  }

  factory CountryCodeOption.fromJson(Map<String, dynamic> json) {
    final iso = (json['code'] as String? ?? 'YE').trim().toUpperCase();
    final icon = switch (iso) {
      'YE' => AppIconName.flagYemen,
      'SA' => AppIconName.flagSaudi,
      'AE' => AppIconName.flagUae,
      'OM' => AppIconName.flagOman,
      _ => AppIconName.phoneTollFree,
    };
    return CountryCodeOption(
      isoCode: iso,
      dialCode: (json['dialCode'] as String? ?? '+967').trim(),
      iconName: icon,
      minLength: (json['phoneMinLength'] as num?)?.toInt() ?? 8,
      maxLength: (json['phoneMaxLength'] as num?)?.toInt() ?? 12,
      countryNameAr: json['countryNameAr'] as String?,
      countryNameEn: json['countryNameEn'] as String?,
    );
  }
}
