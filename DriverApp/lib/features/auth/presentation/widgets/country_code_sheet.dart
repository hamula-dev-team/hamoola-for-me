import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/icons/country_flag_icon.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/domain/country_code_option.dart';

/// Opens a modal bottom sheet allowing the user to select a country dial code.
Future<CountryCodeOption?> showCountryCodeSheet({
  required BuildContext context,
  required CountryCodeOption selectedCountry,
}) {
  return showModalBottomSheet<CountryCodeOption>(
    context: context,
    backgroundColor: DriverColors.surface,
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetContext) {
      final l10n = sheetContext.l10n;
      return SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(sheetContext).height * 0.65,
          ),
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 12, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: DriverColors.borderDefault,
                      borderRadius: BorderRadius.circular(DriverRadii.pill),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Text(
                  l10n.screenLoginCountrySheetTitle,
                  style: Theme.of(sheetContext).textTheme.titleMedium,
                ),
                const SizedBox(height: 12),
                Flexible(
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: CountryCodeOption.supported.length,
                    separatorBuilder: (_, _) => const Divider(height: 1),
                    itemBuilder: (_, index) {
                      final option = CountryCodeOption.supported[index];
                      final isSelected =
                          option.isoCode == selectedCountry.isoCode;
                      return ListTile(
                        contentPadding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius:
                              BorderRadius.circular(DriverRadii.input),
                        ),
                        leading: CountryFlagIcon(
                          isoCode: option.isoCode,
                          width: 28,
                          height: 21,
                        ),
                        title: Text(
                          option.displayName(
                            Localizations.localeOf(sheetContext).languageCode,
                            l10n,
                          ),
                          style: const TextStyle(
                            fontFamily: DriverTheme.fontFamily,
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                            color: DriverColors.textPrimary,
                          ),
                        ),
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Directionality(
                              textDirection: TextDirection.ltr,
                              child: Text(
                                option.dialCode,
                                style: const TextStyle(
                                  fontFamily: DriverTheme.fontFamily,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                  color: DriverColors.textSecondary,
                                ),
                              ),
                            ),
                            if (isSelected) ...[
                              const SizedBox(width: 8),
                              const AppIcon(
                                AppIconName.check,
                                size: AppIconSize.sm,
                                color: DriverColors.primary,
                              ),
                            ],
                          ],
                        ),
                        onTap: () => Navigator.of(sheetContext).pop(option),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );
}
