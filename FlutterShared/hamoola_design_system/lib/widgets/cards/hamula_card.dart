import 'package:material_ui/material_ui.dart';
import '../../theme/app_dimensions.dart';

/// Shared card that resolves brand-neutral surface and border colors from ThemeData.
class HamulaCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry margin;
  final VoidCallback? onTap;
  final Color? backgroundColor;
  final Color? borderColor;
  final double borderRadius;
  final List<BoxShadow>? customShadow;
  final bool hasBorder;

  const HamulaCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(AppDimensions.spaceMd),
    this.margin = EdgeInsets.zero,
    this.onTap,
    this.backgroundColor,
    this.borderColor,
    this.borderRadius = AppDimensions.radiusMd,
    this.customShadow,
    this.hasBorder = true,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final resolvedBg = backgroundColor ?? theme.colorScheme.surface;
    final resolvedBorder = borderColor ?? theme.colorScheme.outlineVariant;
    final isDark = theme.brightness == Brightness.dark;
    final shadows = customShadow ?? (isDark ? null : AppDimensions.cardShadow);

    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(borderRadius),
      side: hasBorder
          ? BorderSide(color: resolvedBorder, width: 1)
          : BorderSide.none,
    );

    Widget card = Container(
      padding: padding,
      decoration: BoxDecoration(
        color: resolvedBg,
        borderRadius: BorderRadius.circular(borderRadius),
        border: hasBorder ? Border.all(color: resolvedBorder) : null,
        boxShadow: shadows,
      ),
      child: child,
    );

    if (onTap != null) {
      card = Material(
        color: Colors.transparent,
        shape: shape,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(borderRadius),
          child: Padding(padding: padding, child: child),
        ),
      );
      card = Container(
        decoration: BoxDecoration(
          color: resolvedBg,
          borderRadius: BorderRadius.circular(borderRadius),
          border: hasBorder ? Border.all(color: resolvedBorder) : null,
          boxShadow: shadows,
        ),
        child: card,
      );
    }

    return margin == EdgeInsets.zero
        ? card
        : Padding(padding: margin, child: card);
  }
}
