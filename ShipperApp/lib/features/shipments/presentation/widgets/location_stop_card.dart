import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';

/// Toggle chip selecting whether map/quick selections target Loading or Unloading stop.
class TargetStopChip extends StatelessWidget {
  const TargetStopChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final borderRadius = BorderRadius.circular(10);
    return Material(
      color: selected ? ShipperColors.softBlueBadgeBg : ShipperColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: borderRadius,
        side: BorderSide(
          color: selected ? ShipperColors.primary : ShipperColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: borderRadius,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 10,
            vertical: 8,
          ),
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: selected ? ShipperColors.primary : ShipperColors.textSecondary,
            ),
          ),
        ),
      ),
    );
  }
}

/// Summary card rendering an Origin, Destination, or Extra Stop (City or Logistics Hub).
class LocationStopCard extends StatelessWidget {
  const LocationStopCard({
    super.key,
    required this.title,
    required this.pinColor,
    required this.stop,
    required this.isArabic,
    required this.onTap,
    this.errorText,
    this.onRemove,
  });

  final String title;
  final Color pinColor;
  final LocationStopDraft? stop;
  final bool isArabic;
  final VoidCallback onTap;
  final String? errorText;
  final VoidCallback? onRemove;

  String? _hubKindBadge(BuildContext context, String? hubKind) {
    final l10n = context.l10n;
    return switch (hubKind) {
      'Port' => l10n.screenCreateShipmentHubPortBadge,
      'BorderCrossing' => l10n.screenCreateShipmentHubBorderBadge,
      'IndustrialZone' => l10n.screenCreateShipmentHubIndustrialBadge,
      _ => null,
    };
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final hasStop = stop != null && stop!.isPopulated;
    final hubBadge = stop?.isLogisticsHub == true
        ? _hubKindBadge(context, stop!.hubKind)
        : null;
    final borderRadius = BorderRadius.circular(ShipperRadii.supportCard);

    return Material(
      color: ShipperColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: borderRadius,
        side: BorderSide(
          color:
              errorText != null ? ShipperColors.error : ShipperColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: borderRadius,
        child: Padding(
          padding: const EdgeInsetsDirectional.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  AppIcon(AppIconName.mapPin, size: AppIconSize.md, color: pinColor),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      title,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                        color: ShipperColors.textPrimary,
                      ),
                    ),
                  ),
                  if (hubBadge != null) ...[
                    Container(
                      padding: const EdgeInsetsDirectional.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: ShipperColors.softBlueBadgeBg,
                        borderRadius: BorderRadius.circular(ShipperRadii.pill),
                        border: Border.all(color: ShipperColors.blueCardBorder),
                      ),
                      child: Text(
                        hubBadge,
                        style: const TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: ShipperColors.primary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                  ],
                  if (onRemove != null)
                    IconButton(
                      onPressed: onRemove,
                      constraints: const BoxConstraints.tightFor(
                        width: 28,
                        height: 28,
                      ),
                      padding: EdgeInsets.zero,
                      icon: const AppIcon(
                        AppIconName.trash,
                        size: AppIconSize.sm,
                        color: ShipperColors.error,
                      ),
                    )
                  else
                    const AppIcon(
                      AppIconName.edit,
                      size: AppIconSize.sm,
                      color: ShipperColors.textSecondary,
                    ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                hasStop
                    ? '${stop!.cityName(isArabic)} — ${stop!.address}'
                    : l10n.screenCreateShipmentAddressPlaceholder,
                style: TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13,
                  color: hasStop
                      ? ShipperColors.textPrimary
                      : ShipperColors.placeholder,
                ),
              ),
              if (hasStop && stop!.contactName.trim().isNotEmpty) ...[
                const SizedBox(height: 4),
                Text(
                  l10n.screenCreateShipmentContactLabel(
                    stop!.contactName,
                    stop!.contactPhone,
                  ),
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 12,
                    color: ShipperColors.textSecondary,
                  ),
                ),
              ],
              if (errorText != null) ...[
                const SizedBox(height: 6),
                Text(
                  errorText!,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: ShipperColors.error,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
