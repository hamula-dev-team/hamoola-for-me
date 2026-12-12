import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/theme/driver_theme.dart';

/// Pill-shaped language switcher button (`عربي / EN`).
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
      label: l10n.screenLoginLanguageSwitchSemantics,
      child: Material(
        color: DriverColors.surface,
        shape: const StadiumBorder(
          side: BorderSide(
            color: DriverColors.borderDefault,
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
              l10n.screenLoginLanguageSwitch,
              style: const TextStyle(
                fontFamily: DriverTheme.fontFamily,
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: DriverColors.textPrimary,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
