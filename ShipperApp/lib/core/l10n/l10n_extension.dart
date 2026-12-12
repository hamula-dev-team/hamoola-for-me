import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/l10n/generated/app_localizations.dart';

/// Convenience accessor for generated AppLocalizations.
extension BuildContextL10n on BuildContext {
  AppLocalizations get l10n => AppLocalizations.of(this);
}
