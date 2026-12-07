import 'package:material_ui/material_ui.dart';
import '../../theme/app_dimensions.dart';
import '../../theme/app_typography.dart';

/// Shared application bar that uses the active app's color scheme.
class HamulaAppBar extends StatelessWidget implements PreferredSizeWidget {
  final String? title;
  final Widget? titleWidget;
  final String? subtitle;
  final Widget? leading;
  final List<Widget>? actions;
  final bool showBackButton;
  final VoidCallback? onBackPressed;
  final bool centerTitle;
  final double elevation;
  final Color? backgroundColor;
  final bool hasBottomBorder;

  const HamulaAppBar({
    super.key,
    this.title,
    this.titleWidget,
    this.subtitle,
    this.leading,
    this.actions,
    this.showBackButton = true,
    this.onBackPressed,
    this.centerTitle = true,
    this.elevation = 0,
    this.backgroundColor,
    this.hasBottomBorder = true,
  });

  @override
  Size get preferredSize => Size.fromHeight(subtitle != null ? 62 : 54);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return Container(
      decoration: BoxDecoration(
        color: backgroundColor ?? scheme.surface,
        border: hasBottomBorder
            ? Border(bottom: BorderSide(color: scheme.outlineVariant))
            : null,
      ),
      child: AppBar(
        backgroundColor: Colors.transparent,
        elevation: elevation,
        scrolledUnderElevation: 0,
        centerTitle: centerTitle,
        leading: _buildLeading(context, scheme.onSurface),
        title: _buildTitle(scheme.onSurface, scheme.onSurfaceVariant),
        actions: actions == null
            ? null
            : [...actions!, const SizedBox(width: AppDimensions.spaceSm)],
      ),
    );
  }

  Widget? _buildLeading(BuildContext context, Color iconColor) {
    if (leading != null) return leading;
    final canPop = ModalRoute.of(context)?.canPop ?? false;
    if (!showBackButton || !canPop) return null;

    return IconButton(
      icon: Icon(Icons.arrow_back_ios_new_rounded, size: 18, color: iconColor),
      tooltip: 'رجوع',
      onPressed: onBackPressed ?? () => Navigator.of(context).maybePop(),
    );
  }

  Widget _buildTitle(Color textColor, Color secondaryColor) {
    if (titleWidget != null) return titleWidget!;

    if (subtitle == null) {
      return Text(
        title ?? '',
        style: AppTypography.pageTitle.copyWith(
          color: textColor,
          fontSize: 17,
        ),
      );
    }

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment:
          centerTitle ? CrossAxisAlignment.center : CrossAxisAlignment.start,
      children: [
        Text(
          title ?? '',
          style: AppTypography.pageTitle.copyWith(
            color: textColor,
            fontSize: 16,
          ),
        ),
        Text(
          subtitle!,
          style: AppTypography.caption.copyWith(color: secondaryColor),
        ),
      ],
    );
  }
}
