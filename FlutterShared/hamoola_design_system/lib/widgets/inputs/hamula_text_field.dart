import 'package:material_ui/material_ui.dart';
import '../../theme/app_dimensions.dart';
import '../../theme/app_typography.dart';

/// Standard, production-grade text input field adhering to Hamoola's design tokens.
class HamulaTextField extends StatelessWidget {
  final String? label;
  final String? hint;
  final String? errorText;
  final TextEditingController? controller;
  final Widget? prefixIcon;
  final Widget? suffixIcon;
  final bool obscureText;
  final bool enabled;
  final bool autofocus;
  final int maxLines;
  final int? maxLength;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final TextDirection? textDirection;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final FocusNode? focusNode;

  const HamulaTextField({
    super.key,
    this.label,
    this.hint,
    this.errorText,
    this.controller,
    this.prefixIcon,
    this.suffixIcon,
    this.obscureText = false,
    this.enabled = true,
    this.autofocus = false,
    this.maxLines = 1,
    this.maxLength,
    this.keyboardType,
    this.textInputAction,
    this.textDirection,
    this.onChanged,
    this.onSubmitted,
    this.focusNode,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    final inputBorder = OutlineInputBorder(
      borderRadius: AppDimensions.borderMd,
      borderSide: BorderSide(color: scheme.outline, width: 1.0),
    );

    final focusedBorder = OutlineInputBorder(
      borderRadius: AppDimensions.borderMd,
      borderSide: BorderSide(color: scheme.primary, width: 1.5),
    );

    final errorBorder = OutlineInputBorder(
      borderRadius: AppDimensions.borderMd,
      borderSide: BorderSide(color: scheme.error, width: 1.5),
    );

    final field = TextFormField(
      controller: controller,
      focusNode: focusNode,
      obscureText: obscureText,
      enabled: enabled,
      autofocus: autofocus,
      maxLines: maxLines,
      maxLength: maxLength,
      keyboardType: keyboardType,
      textInputAction: textInputAction,
      textDirection: textDirection,
      onChanged: onChanged,
      onFieldSubmitted: onSubmitted,
      style: AppTypography.bodyMedium.copyWith(
        color: enabled ? scheme.onSurface : scheme.onSurfaceVariant,
      ),
      decoration: InputDecoration(
        hintText: hint,
        hintStyle: AppTypography.secondary.copyWith(
          color: scheme.onSurfaceVariant,
        ),
        prefixIcon: prefixIcon,
        suffixIcon: suffixIcon,
        errorText: errorText,
        errorStyle: AppTypography.caption.copyWith(
          color: scheme.error,
        ),
        filled: true,
        fillColor: enabled ? scheme.surface : scheme.surfaceContainerHighest,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: AppDimensions.spaceMd,
          vertical: AppDimensions.spaceSm,
        ),
        border: inputBorder,
        enabledBorder: inputBorder,
        focusedBorder: focusedBorder,
        errorBorder: errorBorder,
        focusedErrorBorder: errorBorder,
      ),
    );

    if (label == null) {
      return field;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          label!,
          style: AppTypography.bodyRegular.copyWith(
            fontWeight: FontWeight.w600,
            color: scheme.onSurface,
          ),
        ),
        const SizedBox(height: AppDimensions.spaceXs),
        field,
      ],
    );
  }
}
