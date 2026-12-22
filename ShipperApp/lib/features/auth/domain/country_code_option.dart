import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';

/// Supported country dial code option for phone registration.
class CountryCodeOption {
  const CountryCodeOption({
    required this.isoCode,
    required this.dialCode,
    required this.iconName,
    required this.maxLength,
  });

  final String isoCode;
  final String dialCode;
  final AppIconName iconName;
  final int maxLength;

  String localizedName(AppLocalizations l10n) {
    return switch (isoCode) {
      'YE' => l10n.screenRegisterCountryYemen,
      'SA' => l10n.screenRegisterCountrySaudi,
      'AE' => l10n.screenRegisterCountryUae,
      'OM' => l10n.screenRegisterCountryOman,
      _ => l10n.screenRegisterCountryYemen,
    };
  }

  static const CountryCodeOption yemen = CountryCodeOption(
    isoCode: 'YE',
    dialCode: '+967',
    iconName: AppIconName.flagYemen,
    maxLength: 9,
  );

  static const List<CountryCodeOption> supported = [
    yemen,
    CountryCodeOption(
      isoCode: 'SA',
      dialCode: '+966',
      iconName: AppIconName.flagSaudi,
      maxLength: 9,
    ),
    CountryCodeOption(
      isoCode: 'AE',
      dialCode: '+971',
      iconName: AppIconName.flagUae,
      maxLength: 9,
    ),
    CountryCodeOption(
      isoCode: 'OM',
      dialCode: '+968',
      iconName: AppIconName.flagOman,
      maxLength: 8,
    ),
  ];

  static CountryCodeOption fromDialCode(String dialCode) {
    final trimmed = dialCode.trim();
    return supported.firstWhere(
      (c) => c.dialCode == trimmed,
      orElse: () => yemen,
    );
  }
}
