import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/shared/widgets/language_switcher_pill.dart';

/// Shared header row with Hamoula brand emblem and language switcher pill.
class AuthHeaderRow extends StatelessWidget {
  const AuthHeaderRow({
    super.key,
    required this.brandName,
    required this.onToggleLocale,
  });

  final String brandName;
  final VoidCallback onToggleLocale;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const AppIcon(
                AppIconName.hamoulaLogo,
                size: AppIconSize.xl,
                color: ShipperColors.primary,
                accentColor: ShipperColors.secondary,
                matchTextDirection: true,
              ),
              const SizedBox(width: 8),
              Flexible(
                child: Text(
                  brandName,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                    color: ShipperColors.primary,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(width: 12),
        LanguageSwitcherPill(onPressed: onToggleLocale),
      ],
    );
  }
}
