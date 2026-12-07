import 'package:material_ui/material_ui.dart';
import '../../theme/semantic_colors.dart';
import '../../theme/app_dimensions.dart';
import '../../theme/app_typography.dart';

/// Semantic status categories for logistics operations
enum StatusBadgeType {
  success,
  warning,
  danger,
  info,
  neutral,
}

/// Reusable status badge component for cargos, driver verifications, and system states.
class StatusBadge extends StatelessWidget {
  final String label;
  final StatusBadgeType type;
  final Widget? icon;
  final bool isPill;
  final VoidCallback? onTap;

  const StatusBadge({
    super.key,
    required this.label,
    this.type = StatusBadgeType.neutral,
    this.icon,
    this.isPill = true,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final (bg, fg, border) = _resolveColors(context);

    final badgeRadius = isPill
        ? BorderRadius.circular(AppDimensions.radiusFull)
        : BorderRadius.circular(6.0);

    Widget badge = Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.spaceSm,
        vertical: 3.5,
      ),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: badgeRadius,
        border: Border.all(color: border, width: 1.0),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (icon != null) ...[
            icon!,
            const SizedBox(width: 4.0),
          ],
          Text(
            label,
            style: AppTypography.badgeText.copyWith(
              color: fg,
            ),
          ),
        ],
      ),
    );

    if (onTap != null) {
      badge = InkWell(
        onTap: onTap,
        borderRadius: badgeRadius,
        child: badge,
      );
    }

    return badge;
  }

  (Color bg, Color fg, Color border) _resolveColors(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final semantic = theme.extension<AppSemanticColors>() ??
        AppSemanticColors.standard;

    return switch (type) {
      StatusBadgeType.success => (
          semantic.successContainer,
          semantic.onSuccessContainer,
          semantic.successBorder,
        ),
      StatusBadgeType.warning => (
          semantic.warningContainer,
          semantic.onWarningContainer,
          semantic.warningBorder,
        ),
      StatusBadgeType.danger => (
          semantic.errorContainer,
          semantic.onErrorContainer,
          semantic.errorBorder,
        ),
      StatusBadgeType.info => (
          semantic.infoContainer,
          semantic.onInfoContainer,
          semantic.infoBorder,
        ),
      StatusBadgeType.neutral => (
          scheme.surfaceContainerHighest,
          scheme.onSurfaceVariant,
          scheme.outlineVariant,
        ),
    };
  }
}