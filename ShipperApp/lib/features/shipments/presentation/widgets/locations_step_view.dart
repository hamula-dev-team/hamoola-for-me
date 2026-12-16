import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/shipment_l10n_mapper.dart';

/// Step 2 of the shipment creation wizard: Route search, interactive map, and stops.
class LocationsStepView extends StatefulWidget {
  const LocationsStepView({
    super.key,
    required this.controller,
    required this.fieldKeys,
    this.tileProvider,
  });

  final CreateShipmentController controller;
  final Map<CreateShipmentValidationField, GlobalKey> fieldKeys;
  final TileProvider? tileProvider;

  @override
  State<LocationsStepView> createState() => _LocationsStepViewState();
}

class _LocationsStepViewState extends State<LocationsStepView> {
  final MapController _mapController = MapController();
  bool _assignAsOrigin = true;

  @override
  void dispose() {
    _mapController.dispose();
    super.dispose();
  }

  void _selectQuickCity(YemeniCityOption city, bool isArabic) {
    widget.controller.selectQuickCity(
      city: city,
      isArabic: isArabic,
      asOrigin: _assignAsOrigin,
    );
    _mapController.move(city.coordinates, widget.controller.mapZoom);
  }

  void _locateCurrentPosition(bool isArabic) {
    final sanaa = YemeniCityOption.byId('sanaa')!;
    widget.controller.selectQuickCity(
      city: sanaa,
      isArabic: isArabic,
      asOrigin: true,
    );
    _mapController.move(sanaa.coordinates, 9.5);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: ShipperColors.primary,
          content: Text(context.l10n.screenCreateShipmentLocateMeToast),
        ),
      );
  }

  Future<void> _editLocationStop({
    required LocationStopDraft? current,
    required bool isOrigin,
    int? extraStopIndex,
  }) async {
    final l10n = context.l10n;
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    var selectedCity = YemeniCityOption.byId(current?.cityId) ??
        YemeniCityOption.presets.first;

    final addressController = TextEditingController(
      text: current?.address ?? selectedCity.defaultAddress(isArabic),
    );
    final contactNameController =
        TextEditingController(text: current?.contactName ?? '');
    final contactPhoneController =
        TextEditingController(text: current?.contactPhone ?? '');

    final saved = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: ShipperColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (sheetContext) {
        return StatefulBuilder(
          builder: (sheetContext, setSheetState) {
            return Padding(
              padding: EdgeInsetsDirectional.fromSTEB(
                20,
                16,
                20,
                20 + MediaQuery.viewInsetsOf(sheetContext).bottom,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      l10n.screenCreateShipmentEditLocationTitle,
                      style: Theme.of(sheetContext).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 14),
                    DropdownButtonFormField<YemeniCityOption>(
                      initialValue: selectedCity,
                      isExpanded: true,
                      decoration: InputDecoration(
                        labelText: l10n.screenCreateShipmentCityLabel,
                      ),
                      items: YemeniCityOption.presets
                          .map(
                            (city) => DropdownMenuItem<YemeniCityOption>(
                              value: city,
                              child: Text(city.label(isArabic)),
                            ),
                          )
                          .toList(),
                      onChanged: (value) {
                        if (value == null) return;
                        setSheetState(() {
                          selectedCity = value;
                          addressController.text =
                              value.defaultAddress(isArabic);
                        });
                      },
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: addressController,
                      maxLines: 2,
                      decoration: InputDecoration(
                        labelText: l10n.screenCreateShipmentAddressLabel,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: contactNameController,
                      decoration: InputDecoration(
                        labelText: l10n.screenCreateShipmentContactNameLabel,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: contactPhoneController,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: l10n.screenCreateShipmentContactPhoneLabel,
                      ),
                    ),
                    const SizedBox(height: 18),
                    ElevatedButton(
                      onPressed: () => Navigator.of(sheetContext).pop(true),
                      child: Text(l10n.screenCreateShipmentSaveLocationBtn),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );

    if (saved == true) {
      final stop = LocationStopDraft(
        cityId: selectedCity.id,
        cityNameAr: selectedCity.nameAr,
        cityNameEn: selectedCity.nameEn,
        address: addressController.text.trim(),
        contactName: contactNameController.text.trim(),
        contactPhone: contactPhoneController.text.trim(),
        latitude: selectedCity.coordinates.latitude,
        longitude: selectedCity.coordinates.longitude,
      );

      if (extraStopIndex != null) {
        final next = [...widget.controller.draft.extraStops];
        if (extraStopIndex == -1) {
          widget.controller.addExtraStop(stop);
        } else if (extraStopIndex < next.length) {
          next[extraStopIndex] = stop;
        }
      } else if (isOrigin) {
        widget.controller.updateOriginStop(stop);
      } else {
        widget.controller.updateDestinationStop(stop);
      }
      _mapController.move(stop.latLng, widget.controller.mapZoom);
    }

    addressController.dispose();
    contactNameController.dispose();
    contactPhoneController.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';
    final controller = widget.controller;
    final draft = controller.draft;

    final originPoint =
        draft.originStop?.latLng ?? const LatLng(15.3694, 44.1910);
    final destPoint =
        draft.destinationStop?.latLng ?? const LatLng(12.7855, 45.0187);
    final routePoints = <LatLng>[
      if (draft.originStop != null) draft.originStop!.latLng,
      ...draft.extraStops.map((s) => s.latLng),
      if (draft.destinationStop != null) draft.destinationStop!.latLng,
    ];
    final centerPoint = LatLng(
      (originPoint.latitude + destPoint.latitude) / 2,
      (originPoint.longitude + destPoint.longitude) / 2,
    );

    final originError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.originStop),
    );
    final destError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.destinationStop),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // 1. Geographic Search & Quick City Chips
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
              child: _TargetStopChip(
                label: l10n.screenCreateShipmentAssignOriginChip,
                selected: _assignAsOrigin,
                onTap: () => setState(() => _assignAsOrigin = true),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _TargetStopChip(
                label: l10n.screenCreateShipmentAssignDestChip,
                selected: !_assignAsOrigin,
                onTap: () => setState(() => _assignAsOrigin = false),
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: controller.filteredCities.map((city) {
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
            }).toList(),
          ),
        ),
        const SizedBox(height: 12),

        // 2. Interactive Map (flutter_map)
        ClipRRect(
          borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
          child: Container(
            height: 230,
            decoration: BoxDecoration(
              color: ShipperColors.softBlueBadgeBg,
              border: Border.all(color: ShipperColors.borderSubtle, width: 1.2),
              borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
            ),
            child: Stack(
              children: [
                FlutterMap(
                  mapController: _mapController,
                  options: MapOptions(
                    initialCenter: centerPoint,
                    initialZoom: controller.mapZoom,
                    onTap: (_, point) {
                      final activeStop = _assignAsOrigin
                          ? draft.originStop
                          : draft.destinationStop;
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
                  ),
                  children: [
                    TileLayer(
                      urlTemplate:
                          'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'com.hamoola.shipper',
                      tileProvider: widget.tileProvider,
                    ),
                    if (routePoints.length >= 2)
                      PolylineLayer(
                        polylines: [
                          Polyline(
                            points: routePoints,
                            color: ShipperColors.primary,
                            strokeWidth: 4.0,
                          ),
                        ],
                      ),
                    MarkerLayer(
                      markers: [
                        if (draft.originStop != null)
                          Marker(
                            point: draft.originStop!.latLng,
                            width: 110,
                            height: 54,
                            child: _MapPinCallout(
                              label: draft.originStop!.cityName(isArabic),
                              color: ShipperColors.primary,
                            ),
                          ),
                        if (draft.destinationStop != null)
                          Marker(
                            point: draft.destinationStop!.latLng,
                            width: 110,
                            height: 54,
                            child: _MapPinCallout(
                              label: draft.destinationStop!.cityName(isArabic),
                              color: ShipperColors.error,
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
                PositionedDirectional(
                  top: 10,
                  start: 10,
                  child: Container(
                    padding: const EdgeInsetsDirectional.symmetric(
                      horizontal: 10,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: ShipperColors.surface,
                      borderRadius: BorderRadius.circular(ShipperRadii.pill),
                      border: Border.all(color: ShipperColors.borderSubtle),
                    ),
                    child: Text(
                      l10n.screenCreateShipmentMapDistance(
                        draft.approximateDistanceKm(),
                      ),
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: ShipperColors.primary,
                      ),
                    ),
                  ),
                ),
                PositionedDirectional(
                  top: 10,
                  end: 10,
                  child: Column(
                    children: [
                      _MapZoomButton(
                        icon: AppIconName.plus,
                        onTap: () {
                          controller.adjustMapZoom(1.0);
                          _mapController.move(centerPoint, controller.mapZoom);
                        },
                      ),
                      const SizedBox(height: 6),
                      _MapZoomButton(
                        icon: AppIconName.minus,
                        onTap: () {
                          controller.adjustMapZoom(-1.0);
                          _mapController.move(centerPoint, controller.mapZoom);
                        },
                      ),
                    ],
                  ),
                ),
                PositionedDirectional(
                  bottom: 10,
                  start: 10,
                  child: Material(
                    color: ShipperColors.surface,
                    borderRadius: BorderRadius.circular(10),
                    elevation: 2,
                    child: InkWell(
                      onTap: () => _locateCurrentPosition(isArabic),
                      borderRadius: BorderRadius.circular(10),
                      child: Padding(
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 10,
                          vertical: 8,
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const AppIcon(
                              AppIconName.crosshair,
                              size: AppIconSize.sm,
                              color: ShipperColors.primary,
                            ),
                            const SizedBox(width: 6),
                            Text(
                              l10n.screenCreateShipmentLocateMeBtn,
                              style: const TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: ShipperColors.primary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),

        // 3. Origin Location Card
        _LocationStopCard(
          key: widget.fieldKeys[CreateShipmentValidationField.originStop],
          title: l10n.screenCreateShipmentOriginTitle,
          pinColor: ShipperColors.primary,
          stop: draft.originStop,
          isArabic: isArabic,
          errorText: originError,
          onTap: () => _editLocationStop(
            current: draft.originStop,
            isOrigin: true,
          ),
        ),
        const SizedBox(height: 10),

        // 4. Destination Location Card
        _LocationStopCard(
          key: widget.fieldKeys[CreateShipmentValidationField.destinationStop],
          title: l10n.screenCreateShipmentDestTitle,
          pinColor: ShipperColors.error,
          stop: draft.destinationStop,
          isArabic: isArabic,
          errorText: destError,
          onTap: () => _editLocationStop(
            current: draft.destinationStop,
            isOrigin: false,
          ),
        ),

        if (draft.extraStops.isNotEmpty) ...[
          const SizedBox(height: 10),
          for (int i = 0; i < draft.extraStops.length; i++) ...[
            _LocationStopCard(
              title: l10n.screenCreateShipmentExtraStopTitle(i + 1),
              pinColor: ShipperColors.secondary,
              stop: draft.extraStops[i],
              isArabic: isArabic,
              onTap: () => _editLocationStop(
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
          onPressed: () => _editLocationStop(
            current: null,
            isOrigin: false,
            extraStopIndex: -1,
          ),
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

class _TargetStopChip extends StatelessWidget {
  const _TargetStopChip({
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
              color: selected
                  ? ShipperColors.primary
                  : ShipperColors.textSecondary,
            ),
          ),
        ),
      ),
    );
  }
}

class _MapPinCallout extends StatelessWidget {
  const _MapPinCallout({
    required this.label,
    required this.color,
  });

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 8,
            vertical: 2,
          ),
          decoration: BoxDecoration(
            color: ShipperColors.surface,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: color, width: 1.2),
          ),
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
        ),
        const SizedBox(height: 2),
        AppIcon(
          AppIconName.mapPin,
          size: AppIconSize.md,
          color: color,
        ),
      ],
    );
  }
}

class _MapZoomButton extends StatelessWidget {
  const _MapZoomButton({
    required this.icon,
    required this.onTap,
  });

  final AppIconName icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: ShipperColors.surface,
      borderRadius: BorderRadius.circular(8),
      elevation: 2,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(8),
        child: SizedBox(
          width: 34,
          height: 34,
          child: Center(
            child: AppIcon(
              icon,
              size: AppIconSize.sm,
              color: ShipperColors.textPrimary,
            ),
          ),
        ),
      ),
    );
  }
}

class _LocationStopCard extends StatelessWidget {
  const _LocationStopCard({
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

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final hasStop = stop != null && stop!.isPopulated;
    final borderRadius = BorderRadius.circular(ShipperRadii.supportCard);

    return Material(
      color: ShipperColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: borderRadius,
        side: BorderSide(
          color: errorText != null
              ? ShipperColors.error
              : ShipperColors.borderSubtle,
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
                  AppIcon(
                    AppIconName.mapPin,
                    size: AppIconSize.md,
                    color: pinColor,
                  ),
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
