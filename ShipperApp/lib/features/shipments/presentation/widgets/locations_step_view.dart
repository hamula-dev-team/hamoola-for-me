import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/data/device_location_service.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/hamoola_route_map.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/location_stop_card.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/location_stop_picker_sheet.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/shipment_l10n_mapper.dart';

/// Step 2 of the shipment creation wizard: Search, MapLibre vector route map, and stops.
class LocationsStepView extends StatefulWidget {
  const LocationsStepView({
    super.key,
    required this.controller,
    required this.fieldKeys,
    this.mapCanvasBuilder,
  });

  final CreateShipmentController controller;
  final Map<CreateShipmentValidationField, GlobalKey> fieldKeys;
  final RouteMapCanvasBuilder? mapCanvasBuilder;

  @override
  State<LocationsStepView> createState() => _LocationsStepViewState();
}

class _LocationsStepViewState extends State<LocationsStepView> {
  final HamoolaRouteMapController _mapController = HamoolaRouteMapController();
  bool _assignAsOrigin = true;

  @override
  void dispose() {
    _mapController.detach();
    super.dispose();
  }

  void _selectQuickCity(CatalogCity city, bool isArabic) {
    widget.controller.selectQuickCity(
      city: city,
      isArabic: isArabic,
      asOrigin: _assignAsOrigin,
    );
    _mapController.moveTo(city.geoPoint, widget.controller.mapZoom);
  }

  void _selectQuickHub(CatalogLogisticsHub hub, bool isArabic) {
    widget.controller.selectQuickHub(
      hub: hub,
      isArabic: isArabic,
      asOrigin: _assignAsOrigin,
    );
    _mapController.moveTo(hub.geoPoint, widget.controller.mapZoom);
  }

  Future<void> _locateCurrentPosition(bool isArabic) async {
    final outcome = await widget.controller.locateCurrentStop(
      isArabic: isArabic,
      asOrigin: _assignAsOrigin,
    );
    if (!mounted) return;
    final targetStop = _assignAsOrigin
        ? widget.controller.draft.originStop
        : widget.controller.draft.destinationStop;
    if (targetStop != null) {
      await _mapController.moveTo(targetStop.geoPoint, 10.5);
    }
    if (!mounted) return;
    final l10n = context.l10n;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: ShipperColors.primary,
          content: Text(
            outcome.status == DeviceLocationStatus.granted
                ? l10n.screenCreateShipmentLocateMeToast
                : l10n.screenCreateShipmentLocateFallbackToast,
          ),
        ),
      );
  }

  Future<void> _openStopSheet({
    required LocationStopDraft? current,
    required bool isOrigin,
    int? extraStopIndex,
  }) async {
    final stop = await showLocationStopPickerSheet(
      context: context,
      controller: widget.controller,
      current: current,
    );
    if (stop == null || !mounted) return;

    if (extraStopIndex != null) {
      if (extraStopIndex == -1) {
        widget.controller.addExtraStop(stop);
      } else {
        widget.controller.removeExtraStop(extraStopIndex);
        widget.controller.addExtraStop(stop);
      }
    } else if (isOrigin) {
      widget.controller.updateOriginStop(stop);
    } else {
      widget.controller.updateDestinationStop(stop);
    }
    await _mapController.moveTo(stop.geoPoint, widget.controller.mapZoom);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final controller = widget.controller;
    final draft = controller.draft;

    final originPoint =
        draft.originStop?.geoPoint ?? const GeoPoint(15.3694, 44.1910);
    final destPoint =
        draft.destinationStop?.geoPoint ?? const GeoPoint(12.7855, 45.0187);
    final routePoints = <GeoPoint>[
      if (draft.originStop != null) draft.originStop!.geoPoint,
      ...draft.extraStops.map((s) => s.geoPoint),
      if (draft.destinationStop != null) draft.destinationStop!.geoPoint,
    ];
    final centerPoint = GeoPoint(
      (originPoint.latitude + destPoint.latitude) / 2,
      (originPoint.longitude + destPoint.longitude) / 2,
    );

    final quickCities = controller.filteredCities;
    final quickHubs = controller.filteredLogisticsHubs;
    final totalQuickChips = quickCities.length + quickHubs.length;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: controller.locationSearchController,
          onChanged: controller.updateLocationSearch,
          decoration: InputDecoration(
            hintText: l10n.screenCreateShipmentLocationSearchHint,
            prefixIcon: const Padding(
              padding: EdgeInsetsDirectional.all(14),
              child: AppIcon(
                AppIconName.search,
                size: AppIconSize.md,
                color: ShipperColors.textSecondary,
              ),
            ),
            suffixIcon: const Padding(
              padding: EdgeInsetsDirectional.all(14),
              child: AppIcon(
                AppIconName.sliders,
                size: AppIconSize.md,
                color: ShipperColors.primary,
              ),
            ),
          ),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TargetStopChip(
                label: l10n.screenCreateShipmentAssignOriginChip,
                selected: _assignAsOrigin,
                onTap: () => setState(() => _assignAsOrigin = true),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TargetStopChip(
                label: l10n.screenCreateShipmentAssignDestChip,
                selected: !_assignAsOrigin,
                onTap: () => setState(() => _assignAsOrigin = false),
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        SizedBox(
          height: 40,
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            itemCount: totalQuickChips,
            itemBuilder: (context, index) {
              if (index < quickCities.length) {
                final city = quickCities[index];
                return Padding(
                  padding: const EdgeInsetsDirectional.only(end: 8),
                  child: ActionChip(
                    backgroundColor: ShipperColors.surface,
                    side: const BorderSide(color: ShipperColors.borderSubtle),
                    label: Text(
                      city.label(isArabic),
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                        color: ShipperColors.textPrimary,
                      ),
                    ),
                    onPressed: () => _selectQuickCity(city, isArabic),
                  ),
                );
              }
              final hub = quickHubs[index - quickCities.length];
              return Padding(
                padding: const EdgeInsetsDirectional.only(end: 8),
                child: ActionChip(
                  backgroundColor: ShipperColors.softBlueBadgeBg,
                  side: const BorderSide(color: ShipperColors.blueCardBorder),
                  label: Text(
                    hub.label(isArabic),
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: ShipperColors.primary,
                    ),
                  ),
                  onPressed: () => _selectQuickHub(hub, isArabic),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 12),
        HamoolaRouteMap(
          controller: _mapController,
          centerPoint: centerPoint,
          zoom: controller.mapZoom,
          distanceKm: draft.approximateDistanceKm(),
          routePoints: routePoints,
          originPoint: draft.originStop?.geoPoint,
          destinationPoint: draft.destinationStop?.geoPoint,
          mapCanvasBuilder: widget.mapCanvasBuilder,
          onTapPoint: (point) {
            final activeStop =
                _assignAsOrigin ? draft.originStop : draft.destinationStop;
            if (activeStop == null) return;
            final moved = activeStop.copyWith(
              latitude: point.latitude,
              longitude: point.longitude,
            );
            if (_assignAsOrigin) {
              controller.updateOriginStop(moved);
            } else {
              controller.updateDestinationStop(moved);
            }
          },
          onZoomIn: () {
            controller.adjustMapZoom(1.0);
            _mapController.moveTo(centerPoint, controller.mapZoom);
          },
          onZoomOut: () {
            controller.adjustMapZoom(-1.0);
            _mapController.moveTo(centerPoint, controller.mapZoom);
          },
          onLocateMe: () => _locateCurrentPosition(isArabic),
        ),
        const SizedBox(height: 14),
        LocationStopCard(
          key: widget.fieldKeys[CreateShipmentValidationField.originStop],
          title: l10n.screenCreateShipmentOriginTitle,
          pinColor: ShipperColors.primary,
          stop: draft.originStop,
          isArabic: isArabic,
          errorText: ShipmentL10nMapper.validationErrorMessage(
            l10n,
            controller.errorFor(CreateShipmentValidationField.originStop),
          ),
          onTap: () => _openStopSheet(current: draft.originStop, isOrigin: true),
        ),
        const SizedBox(height: 10),
        LocationStopCard(
          key: widget.fieldKeys[CreateShipmentValidationField.destinationStop],
          title: l10n.screenCreateShipmentDestTitle,
          pinColor: ShipperColors.error,
          stop: draft.destinationStop,
          isArabic: isArabic,
          errorText: ShipmentL10nMapper.validationErrorMessage(
            l10n,
            controller.errorFor(CreateShipmentValidationField.destinationStop),
          ),
          onTap: () =>
              _openStopSheet(current: draft.destinationStop, isOrigin: false),
        ),
        if (draft.extraStops.isNotEmpty) ...[
          const SizedBox(height: 10),
          for (int i = 0; i < draft.extraStops.length; i++) ...[
            LocationStopCard(
              title: l10n.screenCreateShipmentExtraStopTitle(i + 1),
              pinColor: ShipperColors.secondary,
              stop: draft.extraStops[i],
              isArabic: isArabic,
              onTap: () => _openStopSheet(
                current: draft.extraStops[i],
                isOrigin: false,
                extraStopIndex: i,
              ),
              onRemove: () => controller.removeExtraStop(i),
            ),
            const SizedBox(height: 8),
          ],
        ],
        const SizedBox(height: 10),
        OutlinedButton(
          onPressed: () =>
              _openStopSheet(current: null, isOrigin: false, extraStopIndex: -1),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size(double.infinity, 46),
            side: const BorderSide(color: ShipperColors.primary, width: 1.2),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
          child: Text(
            l10n.screenCreateShipmentAddStopBtn,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 13.5,
              fontWeight: FontWeight.w700,
              color: ShipperColors.primary,
            ),
          ),
        ),
      ],
    );
  }
}
