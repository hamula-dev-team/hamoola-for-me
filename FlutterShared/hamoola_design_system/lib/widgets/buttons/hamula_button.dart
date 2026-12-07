import 'package:material_ui/material_ui.dart';
import '../../theme/app_dimensions.dart';
import '../../theme/app_typography.dart';

/// Reusable button whose brand colors come from the active application theme.
enum HamulaButtonVariant { primary, outlined, ghost }

enum HamulaButtonSize { sm, md, lg }

class HamulaButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final HamulaButtonVariant variant;
  final HamulaButtonSize size;
  final Widget? icon;
  final bool isLoading;
  final bool isFullWidth;
  final Color? customBackgroundColor;
  final Color? customForegroundColor;

  const HamulaButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = HamulaButtonVariant.primary,
    this.size = HamulaButtonSize.md,
    this.icon,
    this.isLoading = false,
    this.isFullWidth = true,
    this.customBackgroundColor,
    this.customForegroundColor,
  });

  bool get _isEnabled => onPressed != null && !isLoading;

  double get _height => switch (size) {
        HamulaButtonSize.sm => AppDimensions.buttonHeightSm,
        HamulaButtonSize.md => AppDimensions.buttonHeightMd,
        HamulaButtonSize.lg => AppDimensions.buttonHeightLg,
      };

  double get _fontSize => switch (size) {
        HamulaButtonSize.sm => 11.5,
        HamulaButtonSize.md => 13.0,
        HamulaButtonSize.lg => 14.5,
      };

  EdgeInsetsGeometry get _padding => switch (size) {
        HamulaButtonSize.sm =>
          const EdgeInsets.symmetric(horizontal: AppDimensions.spaceMd),
        HamulaButtonSize.md =>
          const EdgeInsets.symmetric(horizontal: AppDimensions.spaceLg),
        HamulaButtonSize.lg =>
          const EdgeInsets.symmetric(horizontal: AppDimensions.spaceXl),
      };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final content = _buildContent(theme);
    final buttonStyle = switch (variant) {
      HamulaButtonVariant.primary => _buildPrimaryStyle(theme),
      HamulaButtonVariant.outlined => _buildOutlinedStyle(theme),
      HamulaButtonVariant.ghost => _buildGhostStyle(theme),
    };

    Widget button = switch (variant) {
      HamulaButtonVariant.primary => ElevatedButton(
          onPressed: _isEnabled ? onPressed : null,
          style: buttonStyle,
          child: content,
        ),
      HamulaButtonVariant.outlined => OutlinedButton(
          onPressed: _isEnabled ? onPressed : null,
          style: buttonStyle,
          child: content,
        ),
      HamulaButtonVariant.ghost => TextButton(
          onPressed: _isEnabled ? onPressed : null,
          style: buttonStyle,
          child: content,
        ),
    };

    button = SizedBox(
      width: isFullWidth ? double.infinity : null,
      height: _height,
      child: button,
    );
    return button;
  }

  Widget _buildContent(ThemeData theme) {
    if (isLoading) {
      final spinnerColor = switch (variant) {
        HamulaButtonVariant.primary => customForegroundColor ?? theme.colorScheme.onPrimary,
        HamulaButtonVariant.outlined || HamulaButtonVariant.ghost =>
          customForegroundColor ?? theme.colorScheme.primary,
      };
      return SizedBox(
        width: 20,
        height: 20,
        child: CircularProgressIndicator(
          strokeWidth: 2.2,
          valueColor: AlwaysStoppedAnimation<Color>(spinnerColor),
        ),
      );
    }

    final textWidget = Text(
      label,
      style: AppTypography.buttonText.copyWith(fontSize: _fontSize),
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
    );

    if (icon == null) return textWidget;

    return Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        icon!,
        const SizedBox(width: AppDimensions.spaceXs),
        Flexible(child: textWidget),
      ],
    );
  }

  ButtonStyle _buildPrimaryStyle(ThemeData theme) {
    return ElevatedButton.styleFrom(
      backgroundColor: customBackgroundColor ?? theme.colorScheme.primary,
      foregroundColor: customForegroundColor ?? theme.colorScheme.onPrimary,
      disabledBackgroundColor: theme.colorScheme.surfaceContainerHighest,
      disabledForegroundColor: theme.colorScheme.onSurfaceVariant,
      elevation: 0,
      shape: const RoundedRectangleBorder(borderRadius: AppDimensions.borderSm),
      padding: _padding,
    );
  }

  ButtonStyle _buildOutlinedStyle(ThemeData theme) {
    return OutlinedButton.styleFrom(
      foregroundColor: customForegroundColor ?? theme.colorScheme.primary,
      disabledForegroundColor: theme.colorScheme.onSurfaceVariant,
      side: BorderSide(
        color: _isEnabled
            ? theme.colorScheme.outline
            : theme.colorScheme.outlineVariant,
        width: 1.2,
      ),
      shape: const RoundedRectangleBorder(borderRadius: AppDimensions.borderSm),
      padding: _padding,
    );
  }

  ButtonStyle _buildGhostStyle(ThemeData theme) {
    return TextButton.styleFrom(
      foregroundColor: customForegroundColor ?? theme.colorScheme.primary,
      disabledForegroundColor: theme.colorScheme.onSurfaceVariant,
      shape: const RoundedRectangleBorder(borderRadius: AppDimensions.borderSm),
      padding: _padding,
    );
  }
}
