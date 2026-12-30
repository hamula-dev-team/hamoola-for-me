import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/icons/country_flag_icon.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/validation/form_validators.dart';
import 'package:shipper_app/features/auth/domain/country_code_option.dart';

/// Responsive phone number and interactive country code selector row (~68% / ~32%).
class PhoneCountryRow extends StatelessWidget {
  const PhoneCountryRow({
    super.key,
    required this.phoneFieldKey,
    required this.phoneController,
    required this.phoneFocusNode,
    required this.selectedCountry,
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
  final bool stackVertically;
  final VoidCallback onTapPhoneField;
  final VoidCallback onTapCountrySelector;
  final String? errorText;
  final TextInputAction textInputAction;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;

    final phoneField = TextField(
      key: phoneFieldKey,
      controller: phoneController,
      focusNode: phoneFocusNode,
      onTap: onTapPhoneField,
      keyboardType: TextInputType.phone,
      textInputAction: textInputAction,
      textDirection: TextDirection.ltr,
      textAlign: Directionality.of(context) == TextDirection.rtl
          ? TextAlign.right
          : TextAlign.left,
      style: Theme.of(context).textTheme.bodyLarge,
      inputFormatters: [
        const AsciiDigitsInputFormatter(),
        LengthLimitingTextInputFormatter(selectedCountry.maxLength),
      ],
      decoration: InputDecoration(
        labelText: l10n.screenRegisterPhoneLabel,
        hintText: l10n.screenRegisterPhoneHint,
        errorText: errorText,
      ),
    );

    final countrySelector = Semantics(
      button: true,
      label: l10n.screenRegisterCountrySelectorSemantics,
      child: Material(
        color: ShipperColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(ShipperRadii.input),
          side: const BorderSide(
            color: ShipperColors.borderDefault,
            width: 1.2,
          ),
        ),
        child: InkWell(
          onTap: onTapCountrySelector,
          borderRadius: BorderRadius.circular(ShipperRadii.input),
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minHeight: ShipperSizes.inputMinHeight,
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
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: ShipperColors.textPrimary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                    const AppIcon(
                      AppIconName.chevronDown,
                      size: AppIconSize.sm,
                      color: ShipperColors.textSecondary,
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
