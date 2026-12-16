import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

/// Full-width warm amber card linking to the standalone Shipment Drafts list.
class DraftsPortalCard extends StatelessWidget {
  const DraftsPortalCard({
    super.key,
    required this.unpublishedCount,
    required this.onTap,
  });

  final int unpublishedCount;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final borderRadius = BorderRadius.circular(ShipperRadii.supportCard);

    return Material(
      color: ShipperColors.amberCardBg,
      shape: RoundedRectangleBorder(
        borderRadius: borderRadius,
        side: BorderSide(
          color: ShipperColors.secondary.withValues(alpha: 0.45),
          width: 1.2,
        ),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: borderRadius,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 14,
            vertical: 14,
          ),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: ShipperColors.amberBadgeBg,
                  borderRadius: BorderRadius.circular(ShipperRadii.badge),
                ),
                alignment: AlignmentDirectional.center,
                child: const AppIcon(
                  AppIconName.folderDraft,
                  size: AppIconSize.lg,
                  color: ShipperColors.amberDark,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      l10n.screenShipmentsDraftsPortalTitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: ShipperColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      l10n.screenShipmentsDraftsPortalCount(unpublishedCount),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: ShipperColors.amberDark,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              const AppIcon(
                AppIconName.chevronEnd,
                size: AppIconSize.md,
                color: ShipperColors.amberDark,
                matchTextDirection: true,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
