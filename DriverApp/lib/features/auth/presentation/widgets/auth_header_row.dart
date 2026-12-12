import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/shared/widgets/language_switcher_pill.dart';

/// Shared DriverApp auth header row with Hamoula emblem and language toggle pill.
class DriverAuthHeaderRow extends StatelessWidget {
  const DriverAuthHeaderRow({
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
                color: DriverColors.navy,
                accentColor: DriverColors.primary,
                matchTextDirection: true,
              ),
              const SizedBox(width: 8),
              Flexible(
                child: Text(
                  brandName,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: DriverTheme.fontFamily,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                    color: DriverColors.navy,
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
