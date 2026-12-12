import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/icons/app_icon_painters.dart';

/// Unified local vector icon widget supporting dynamic design-system coloring and size tokens.
class AppIcon extends StatelessWidget {
  const AppIcon(
    this.name, {
    super.key,
    this.size = AppIconSize.md,
    this.customSize,
    this.color,
    this.accentColor,
    this.matchTextDirection = false,
    this.semanticLabel,
  });

  final AppIconName name;
  final AppIconSize size;
  final double? customSize;
  final Color? color;
  final Color? accentColor;
  final bool matchTextDirection;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final resolvedDimension = customSize ?? size.dimension;
    final resolvedColor = color ??
        IconTheme.of(context).color ??
        Theme.of(context).colorScheme.onSurface;

    Widget icon = SizedBox.square(
      dimension: resolvedDimension,
      child: CustomPaint(
        painter: AppVectorIconPainter(
          name: name,
          color: resolvedColor,
          accentColor: accentColor,
        ),
      ),
    );

    if (matchTextDirection && Directionality.of(context) == TextDirection.rtl) {
      icon = Transform.flip(
        flipX: true,
        child: icon,
      );
    }

    if (semanticLabel != null) {
      return Semantics(
        label: semanticLabel,
        child: ExcludeSemantics(child: icon),
      );
    }

    return ExcludeSemantics(child: icon);
  }
}
