import 'package:material_ui/material_ui.dart';
import '../../theme/app_dimensions.dart';
import '../../theme/app_typography.dart';
import '../../theme/semantic_colors.dart';

enum StatusBadgeType { success, warning, danger, info, neutral }

/// Reusable status badge using shared semantic tokens, not app brand colors.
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
    final semantic =
        Theme.of(context).extension<AppSemanticColors>() ??
        AppSemanticColors.standard;
    final (bg, fg, border) = switch (type) {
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
          semantic.neutralContainer,
          semantic.onNeutralContainer,
          semantic.neutralBorder,
        ),
    };

    final radius = isPill
        ? BorderRadius.circular(AppDimensions.radiusFull)
        : BorderRadius.circular(6);

    Widget badge = Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.spaceSm,
        vertical: 3.5,
      ),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: radius,
        border: Border.all(color: border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[icon!, const SizedBox(width: 4)],
          Text(label, style: AppTypography.badgeText.copyWith(color: fg)),
        ],
      ),
    );

    if (onTap != null) {
      badge = InkWell(onTap: onTap, borderRadius: radius, child: badge);
    }
    return badge;
  }
}
