import 'package:material_ui/material_ui.dart';
import 'package:hamoola_core/storage/app_preferences.dart';
import '../theme/app_dimensions.dart';
import '../theme/app_typography.dart';

/// Shared appearance selector. Selection colors follow the active app theme.
abstract final class AppearanceSettingsSheet {
  static Future<void> show(BuildContext context) => showModalBottomSheet<void>(
        context: context,
        showDragHandle: true,
        isScrollControlled: true,
        backgroundColor: Theme.of(context).colorScheme.surface,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(
            top: Radius.circular(AppDimensions.radiusLg),
          ),
        ),
        builder: (_) => const _AppearanceSettingsContent(),
      );
}

class _AppearanceSettingsContent extends StatelessWidget {
  const _AppearanceSettingsContent();

  static const _options = <(ThemeMode, String, IconData)>[
    (ThemeMode.system, 'حسب إعداد الجهاز', Icons.settings_suggest_outlined),
    (ThemeMode.light, 'فاتح', Icons.light_mode_outlined),
    (ThemeMode.dark, 'داكن', Icons.dark_mode_outlined),
  ];

  @override
  Widget build(BuildContext context) {
    final preferences = AppPreferences.instance;
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          AppDimensions.spaceLg,
          AppDimensions.spaceSm,
          AppDimensions.spaceLg,
          AppDimensions.spaceXl,
        ),
        child: AnimatedBuilder(
          animation: preferences,
          builder: (context, _) => Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'مظهر التطبيق',
                style: AppTypography.sectionTitle.copyWith(
                  color: scheme.onSurface,
                ),
              ),
              const SizedBox(height: AppDimensions.spaceXs),
              Text(
                'اختر مظهر حمولة على هذا الجهاز',
                style: AppTypography.secondary.copyWith(
                  color: scheme.onSurfaceVariant,
                ),
              ),
              const SizedBox(height: AppDimensions.spaceSm),
              RadioGroup<ThemeMode>(
                groupValue: preferences.themeMode,
                onChanged: (mode) {
                  if (mode != null) preferences.setThemeMode(mode);
                },
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    for (final option in _options)
                      RadioListTile<ThemeMode>(
                        value: option.$1,
                        secondary: Icon(
                          option.$3,
                          color: preferences.themeMode == option.$1
                              ? scheme.primary
                              : scheme.onSurfaceVariant,
                        ),
                        title: Text(
                          option.$2,
                          style: AppTypography.bodyMedium.copyWith(
                            color: scheme.onSurface,
                          ),
                        ),
                        activeColor: scheme.primary,
                        contentPadding: EdgeInsets.zero,
                        visualDensity: VisualDensity.compact,
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
