import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/icons/country_flag_icon.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/core/validation/form_validators.dart';
import 'package:driver_app/features/auth/domain/country_code_option.dart';

/// Shared responsive phone and interactive country selector row (~68% / ~32%).
class DriverPhoneCountryRow extends StatelessWidget {
  const DriverPhoneCountryRow({
    super.key,
    required this.phoneFieldKey,
    required this.phoneController,
    required this.phoneFocusNode,
    required this.selectedCountry,
    required this.isSelectorActive,
    required this.stackVertically,
    required this.onTapPhoneField,
    required this.onTapCountrySelector,
    this.errorText,
    this.textInputAction = TextInputAction.done,
  });

  final GlobalKey phoneFieldKey;
  final TextEditingController phoneController;
  final FocusNode phoneFocusNode;
  final CountryCodeOption selectedCountry;
  final bool isSelectorActive;
  final bool stackVertically;
  final VoidCallback onTapPhoneField;
  final VoidCallback onTapCountrySelector;
  final String? errorText;
  final TextInputAction textInputAction;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isRtl = Directionality.of(context) == TextDirection.rtl;

    final phoneField = TextField(
      key: phoneFieldKey,
      controller: phoneController,
      focusNode: phoneFocusNode,
      onTap: onTapPhoneField,
      keyboardType: TextInputType.phone,
      textInputAction: textInputAction,
      textDirection: TextDirection.ltr,
      textAlign: isRtl ? TextAlign.right : TextAlign.left,
      style: Theme.of(context).textTheme.bodyLarge,
      inputFormatters: [
        const AsciiDigitsInputFormatter(),
        LengthLimitingTextInputFormatter(selectedCountry.maxLength),
      ],
      decoration: InputDecoration(
        labelText: l10n.screenLoginPhoneLabel,
        hintText: l10n.screenLoginPhoneHint,
        errorText: errorText,
      ),
    );

    final countrySelector = Semantics(
      button: true,
      label: l10n.screenLoginCountrySelectorSemantics,
      child: Material(
        color: DriverColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(DriverRadii.input),
          side: BorderSide(
            color: isSelectorActive
                ? DriverColors.borderFocused
                : DriverColors.borderDefault,
            width: isSelectorActive ? 1.8 : 1.2,
          ),
        ),
        child: InkWell(
          onTap: onTapCountrySelector,
          borderRadius: BorderRadius.circular(DriverRadii.input),
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minHeight: DriverSizes.inputMinHeight,
            ),
            child: Padding(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: 10,
                vertical: 12,
              ),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CountryFlagIcon(
                      isoCode: selectedCountry.isoCode,
                      width: 24,
                      height: 18,
                    ),
                    const SizedBox(width: 6),
                    Directionality(
                      textDirection: TextDirection.ltr,
                      child: Text(
                        selectedCountry.dialCode,
                        style: const TextStyle(
                          fontFamily: DriverTheme.fontFamily,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: DriverColors.textPrimary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    AppIcon(
                      AppIconName.chevronDown,
                      size: AppIconSize.sm,
                      color: isSelectorActive
                          ? DriverColors.primary
                          : DriverColors.textSecondary,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );

    if (stackVertically) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          phoneField,
          const SizedBox(height: 10),
          countrySelector,
        ],
      );
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          flex: 68,
          child: phoneField,
        ),
        const SizedBox(width: 10),
        Expanded(
          flex: 32,
          child: countrySelector,
        ),
      ],
    );
  }
}
