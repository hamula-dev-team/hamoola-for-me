import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

/// Pill-shaped language switcher button (`Arabic / EN`).
class LanguageSwitcherPill extends StatelessWidget {
  const LanguageSwitcherPill({
    super.key,
    required this.onPressed,
  });

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Semantics(
      button: true,
      label: l10n.screenRegisterLanguageSwitchSemantics,
      child: Material(
        color: ShipperColors.surface,
        shape: StadiumBorder(
          side: BorderSide(
            color: ShipperColors.borderDefault,
            width: 1.2,
          ),
        ),
        child: InkWell(
          onTap: onPressed,
          customBorder: const StadiumBorder(),
          child: Padding(
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 14,
              vertical: 8,
            ),
            child: Text(
              l10n.screenRegisterLanguageSwitch,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: ShipperColors.textPrimary,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
