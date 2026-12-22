import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';

/// Supported country dial code option for phone registration and login.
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
      'YE' => l10n.screenRegisterCountryYemen,
      'SA' => l10n.screenRegisterCountrySaudi,
      'AE' => l10n.screenRegisterCountryUae,
      'OM' => l10n.screenRegisterCountryOman,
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

  static List<CountryCodeOption> _supported = <CountryCodeOption>[yemen];

  static List<CountryCodeOption> get supported => _supported;

  static void setSupported(List<CountryCodeOption> items) {
    if (items.isNotEmpty) {
      _supported = List<CountryCodeOption>.unmodifiable(items);
    }
  }

  factory CountryCodeOption.fromJson(Map<String, dynamic> json) {
    final iso = (json['code'] as String? ?? 'YE').trim().toUpperCase();
    final icon = switch (iso) {
      'YE' => AppIconName.flagYemen,
      'SA' => AppIconName.flagSaudi,
      'AE' => AppIconName.flagUae,
      'OM' => AppIconName.flagOman,
      _ => AppIconName.phoneCall,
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

  static CountryCodeOption fromDialCode(String dialCode) {
    final trimmed = dialCode.trim();
    return _supported.firstWhere(
      (c) => c.dialCode == trimmed,
      orElse: () => yemen,
    );
  }
}
