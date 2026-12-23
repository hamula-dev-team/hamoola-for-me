import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';

/// Privacy-safe adaptive shipment summary card for the My Shipments screen.
class ShipmentCard extends StatelessWidget {
  const ShipmentCard({
    super.key,
    required this.shipment,
    required this.onActionTap,
  });

  final ShipmentSummary shipment;
  final VoidCallback onActionTap;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';

    final statusVisual = switch (shipment.state) {
      ShipmentOperationalState.inMarket => (
          label: l10n.screenShipmentsStatusInMarket,
          bg: ShipperColors.softBlueBadgeBg,
          fg: ShipperColors.primary,
          bannerBg: ShipperColors.amberCardBg,
          bannerFg: ShipperColors.amberDark,
          bannerText:
              l10n.screenShipmentsBannerNewOffers(shipment.offerCount),
          buttonLabel: l10n.screenShipmentsActionReviewOffers,
          buttonBg: ShipperColors.primary,
          buttonFg: Colors.white,
          isOutlined: false,
          bannerIcon: null,
        ),
      ShipmentOperationalState.awaitingEscrow => (
          label: l10n.screenShipmentsStatusAwaitingEscrow,
          bg: ShipperColors.amberBadgeBg,
          fg: ShipperColors.amberDark,
          bannerBg: ShipperColors.amberCardBg,
          bannerFg: ShipperColors.amberDark,
          bannerText: l10n.screenShipmentsBannerEscrowTimer(
            shipment.escrowRemainingHours ?? '01:00',
          ),
          buttonLabel: l10n.screenShipmentsActionConfirmEscrow,
          buttonBg: ShipperColors.secondary,
          buttonFg: ShipperColors.textPrimary,
          isOutlined: false,
          bannerIcon: AppIconName.clock,
        ),
      ShipmentOperationalState.preparing => (
          label: l10n.screenShipmentsStatusPreparing,
          bg: ShipperColors.softBlueBadgeBg,
          fg: ShipperColors.primary,
          bannerBg: ShipperColors.softBlueBadgeBg,
          bannerFg: ShipperColors.primary,
          bannerText: l10n.screenShipmentsBannerPreparing,
          buttonLabel: l10n.screenShipmentsActionViewDetails,
          buttonBg: ShipperColors.primary,
          buttonFg: Colors.white,
          isOutlined: false,
          bannerIcon: AppIconName.checkCircle,
        ),
      ShipmentOperationalState.inTransit => (
          label: l10n.screenShipmentsStatusInTransit,
          bg: ShipperColors.whatsappBadgeBg,
          fg: ShipperColors.success,
          bannerBg: ShipperColors.whatsappBadgeBg,
          bannerFg: ShipperColors.success,
          bannerText: l10n.screenShipmentsBannerTransitRemaining(
            shipment.transitRemainingKm ?? shipment.distanceKm,
          ),
          buttonLabel: l10n.screenShipmentsActionTrackTrip,
          buttonBg: ShipperColors.primary,
          buttonFg: Colors.white,
          isOutlined: false,
          bannerIcon: AppIconName.truckNav,
        ),
      ShipmentOperationalState.completed => (
          label: l10n.screenShipmentsStatusCompleted,
          bg: ShipperColors.tollFreeBadgeBg,
          fg: ShipperColors.textSecondary,
          bannerBg: ShipperColors.tollFreeBadgeBg,
          bannerFg: ShipperColors.textSecondary,
          bannerText: null,
          buttonLabel: l10n.screenShipmentsActionViewDetails,
          buttonBg: ShipperColors.surface,
          buttonFg: ShipperColors.primary,
          isOutlined: true,
          bannerIcon: null,
        ),
    };

    final weightFormatted = shipment.weightTons % 1 == 0
        ? shipment.weightTons.toInt().toString()
        : shipment.weightTons.toStringAsFixed(1);

    return Container(
      padding: const EdgeInsetsDirectional.all(16),
      decoration: BoxDecoration(
        color: ShipperColors.surface,
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        border: Border.all(
          color: ShipperColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  l10n.screenShipmentsCardTitle(shipment.referenceNumber),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 15.5,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.textPrimary,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                decoration: BoxDecoration(
                  color: statusVisual.bg,
                  borderRadius: BorderRadius.circular(ShipperRadii.pill),
                ),
                child: Text(
                  statusVisual.label,
                  style: TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: statusVisual.fg,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              const AppIcon(
                AppIconName.mapPin,
                size: AppIconSize.sm,
                color: ShipperColors.primary,
              ),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  shipment.originCity(isArabic),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.textPrimary,
                  ),
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsetsDirectional.symmetric(horizontal: 8),
                  child: Stack(
                    alignment: AlignmentDirectional.center,
                    children: [
                      const Divider(
                        color: ShipperColors.borderDefault,
                        thickness: 1.2,
                      ),
                      Container(
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: ShipperColors.tollFreeBadgeBg,
                          borderRadius:
                              BorderRadius.circular(ShipperRadii.pill),
                        ),
                        child: Text(
                          l10n.screenShipmentsDistanceLabel(
                            shipment.distanceKm,
                          ),
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.textSecondary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const AppIcon(
                AppIconName.mapPin,
                size: AppIconSize.sm,
                color: ShipperColors.error,
              ),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  shipment.destinationCity(isArabic),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.textPrimary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            '${shipment.cargoCategory(isArabic)} · '
            '${l10n.screenShipmentsWeightTonsLabel(weightFormatted)} · '
            '${shipment.truckType(isArabic)}',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 13,
              fontWeight: FontWeight.w500,
              color: ShipperColors.textSecondary,
              height: 1.4,
            ),
          ),
          const SizedBox(height: 12),
          const Divider(height: 1, color: ShipperColors.borderSubtle),
          const SizedBox(height: 12),
          if (statusVisual.bannerText != null) ...[
            Container(
              padding: const EdgeInsetsDirectional.symmetric(
                horizontal: 10,
                vertical: 8,
              ),
              decoration: BoxDecoration(
                color: statusVisual.bannerBg,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Row(
                children: [
                  if (statusVisual.bannerIcon != null) ...[
                    AppIcon(
                      statusVisual.bannerIcon!,
                      size: AppIconSize.sm,
                      color: statusVisual.bannerFg,
                      matchTextDirection:
                          statusVisual.bannerIcon == AppIconName.truckNav,
                    ),
                    const SizedBox(width: 6),
                  ],
                  Expanded(
                    child: Text(
                      statusVisual.bannerText!,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: statusVisual.bannerFg,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 10),
          ],
          if (statusVisual.isOutlined)
            OutlinedButton(
              onPressed: onActionTap,
              style: OutlinedButton.styleFrom(
                minimumSize: const Size(double.infinity, 44),
                side: const BorderSide(
                  color: ShipperColors.borderDefault,
                  width: 1.2,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: Text(
                statusVisual.buttonLabel,
                style: TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: statusVisual.buttonFg,
                ),
              ),
            )
          else
            ElevatedButton(
              onPressed: onActionTap,
              style: ElevatedButton.styleFrom(
                backgroundColor: statusVisual.buttonBg,
                foregroundColor: statusVisual.buttonFg,
                minimumSize: const Size(double.infinity, 44),
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: Text(
                statusVisual.buttonLabel,
                style: TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: statusVisual.buttonFg,
                ),
              ),
            ),
        ],
      ),
    );
  }
}
