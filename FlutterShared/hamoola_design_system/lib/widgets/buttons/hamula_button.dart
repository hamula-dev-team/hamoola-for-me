import 'package:material_ui/material_ui.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_dimensions.dart';
import '../../theme/app_typography.dart';

/// Button visual variants matching the Hamoola prototype
enum HamulaButtonVariant {
  primary,
  outlined,
  ghost,
}

/// Button size variants
enum HamulaButtonSize {
  sm,
  md,
  lg,
}

/// A production-grade, highly reusable button adhering to Hamoola's design tokens.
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

  double get _height {
    return switch (size) {
      HamulaButtonSize.sm => AppDimensions.buttonHeightSm,
      HamulaButtonSize.md => AppDimensions.buttonHeightMd,
      HamulaButtonSize.lg => AppDimensions.buttonHeightLg,
    };
  }

  double get _fontSize {
    return switch (size) {
      HamulaButtonSize.sm => 11.5,
      HamulaButtonSize.md => 13.0,
      HamulaButtonSize.lg => 14.5,
    };
  }

  EdgeInsetsGeometry get _padding {
    return switch (size) {
      HamulaButtonSize.sm => const EdgeInsets.symmetric(horizontal: AppDimensions.spaceMd),
      HamulaButtonSize.md => const EdgeInsets.symmetric(horizontal: AppDimensions.spaceLg),
      HamulaButtonSize.lg => const EdgeInsets.symmetric(horizontal: AppDimensions.spaceXl),
    };
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    final content = _buildContent(context);

    final buttonStyle = switch (variant) {
      HamulaButtonVariant.primary => _buildPrimaryStyle(scheme),
      HamulaButtonVariant.outlined => _buildOutlinedStyle(scheme),
      HamulaButtonVariant.ghost => _buildGhostStyle(scheme),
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

    if (isFullWidth) {
      button = SizedBox(width: double.infinity, height: _height, child: button);
    } else {
      button = SizedBox(height: _height, child: button);
    }

    return button;
  }

  Widget _buildContent(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    if (isLoading) {
      final spinnerColor = switch (variant) {
        HamulaButtonVariant.primary =>
          customForegroundColor ?? scheme.onPrimary,
        HamulaButtonVariant.outlined ||
        HamulaButtonVariant.ghost =>
          customForegroundColor ?? scheme.primary,
      };

      return SizedBox(
        width: 20.0,
        height: 20.0,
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

  ButtonStyle _buildPrimaryStyle(ColorScheme scheme) {
    return ElevatedButton.styleFrom(
      backgroundColor: customBackgroundColor ?? scheme.primary,
      foregroundColor: customForegroundColor ?? scheme.onPrimary,
      disabledBackgroundColor: scheme.surfaceContainerHighest,
      disabledForegroundColor: scheme.onSurfaceVariant,
      elevation: 0,
      shape: const RoundedRectangleBorder(borderRadius: AppDimensions.borderSm),
      padding: _padding,
    );
  }

  ButtonStyle _buildOutlinedStyle(ColorScheme scheme) {
    return OutlinedButton.styleFrom(
      foregroundColor: customForegroundColor ?? scheme.primary,
      disabledForegroundColor: scheme.onSurfaceVariant,
      side: BorderSide(
        color: _isEnabled ? scheme.outline : scheme.outlineVariant,
        width: 1.2,
      ),
      shape: const RoundedRectangleBorder(borderRadius: AppDimensions.borderSm),
      padding: _padding,
    );
  }

  ButtonStyle _buildGhostStyle(ColorScheme scheme) {
    return TextButton.styleFrom(
      foregroundColor: customForegroundColor ?? scheme.primary,
      disabledForegroundColor: scheme.onSurfaceVariant,
      shape: const RoundedRectangleBorder(borderRadius: AppDimensions.borderSm),
      padding: _padding,
    );
  }
}
