import 'package:flutter/widgets.dart';
import 'package:hamoola_design_system/l10n/app_localizations.dart';
import 'package:hamoola_design_system/l10n/app_localizations_ar.dart';

/// Convenient access to generated [AppLocalizations] on any [BuildContext].
/// Falls back to [AppLocalizationsAr] in isolated widget tests that omit delegates.
extension HamoolaL10nX on BuildContext {
  AppLocalizations get l10n =>
      AppLocalizations.of(this) ?? AppLocalizationsAr();
}
