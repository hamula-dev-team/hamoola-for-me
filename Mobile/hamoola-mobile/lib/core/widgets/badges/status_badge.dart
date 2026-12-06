import 'package:material_ui/material_ui.dart';
import '../../theme/app_colors.dart';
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
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return switch (type) {
      StatusBadgeType.success => (
          isDark ? AppColors.successDarkBg : AppColors.successBg,
          isDark ? AppColors.successDarkText : AppColors.successText,
          isDark ? AppColors.successDarkBorder : AppColors.successBorder,
        ),
      StatusBadgeType.warning => (
          isDark ? AppColors.warningDarkBg : AppColors.warningBg,
          isDark ? AppColors.warningDarkText : AppColors.warningText,
          isDark ? AppColors.warningDarkBorder : AppColors.goldBorder,
        ),
      StatusBadgeType.danger => (
          isDark ? AppColors.errorDarkBg : AppColors.errorBg,
          isDark ? AppColors.errorDarkText : AppColors.errorText,
          isDark ? AppColors.errorDarkBorder : AppColors.errorBorder,
        ),
      StatusBadgeType.info => (
          isDark ? AppColors.infoDarkBg : AppColors.infoBg,
          isDark ? AppColors.infoDarkText : AppColors.infoText,
          isDark ? AppColors.infoDarkBorder : AppColors.infoBorder,
        ),
      StatusBadgeType.neutral => (
          Theme.of(context).brightness == Brightness.dark
              ? AppColors.statusNeutralDarkBg
              : AppColors.statusNeutralBg,
          Theme.of(context).brightness == Brightness.dark
              ? AppColors.statusNeutralDarkText
              : AppColors.statusNeutralText,
          Theme.of(context).brightness == Brightness.dark
              ? AppColors.statusNeutralDarkBorder
              : AppColors.statusNeutralBorder,
        ),
    };
  }
}
