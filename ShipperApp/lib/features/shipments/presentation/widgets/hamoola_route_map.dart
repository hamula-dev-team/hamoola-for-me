import 'package:maplibre_gl/maplibre_gl.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';

typedef RouteMapCanvasBuilder = Widget Function(
  BuildContext context,
  GeoPoint center,
  double zoom,
);

/// Imperative bridge allowing parent views to animate [HamoolaRouteMap] camera cleanly.
class HamoolaRouteMapController {
  MapLibreMapController? _native;
  bool _styleReady = false;

  void attach(MapLibreMapController controller) {
    _native = controller;
  }

  void markStyleLoaded() {
    _styleReady = true;
  }

  bool get isStyleReady => _styleReady;

  Future<void> moveTo(GeoPoint target, double zoom) async {
    final ctrl = _native;
    if (ctrl == null) return;
    await ctrl.animateCamera(
      CameraUpdate.newLatLngZoom(LatLng(target.latitude, target.longitude), zoom),
    );
  }

  void detach() {
    _native = null;
    _styleReady = false;
  }
}

/// Interactive MapLibre GL vector route map isolated inside [RepaintBoundary] for performance.
class HamoolaRouteMap extends StatefulWidget {
  const HamoolaRouteMap({
    super.key,
    required this.controller,
    required this.centerPoint,
    required this.zoom,
    required this.distanceKm,
    required this.routePoints,
    required this.onTapPoint,
    required this.onZoomIn,
    required this.onZoomOut,
    required this.onLocateMe,
    this.originPoint,
    this.destinationPoint,
    this.mapCanvasBuilder,
  });

  static const String openFreeMapLibertyStyle =
      'https://tiles.openfreemap.org/styles/liberty';

  final HamoolaRouteMapController controller;
  final GeoPoint centerPoint;
  final double zoom;
  final int distanceKm;
  final List<GeoPoint> routePoints;
  final GeoPoint? originPoint;
  final GeoPoint? destinationPoint;
  final ValueChanged<GeoPoint> onTapPoint;
  final VoidCallback onZoomIn;
  final VoidCallback onZoomOut;
  final VoidCallback onLocateMe;
  final RouteMapCanvasBuilder? mapCanvasBuilder;

  @override
  State<HamoolaRouteMap> createState() => _HamoolaRouteMapState();
}

class _HamoolaRouteMapState extends State<HamoolaRouteMap> {
  static String _hexFromColor(Color color) =>
      '#${color.toARGB32().toRadixString(16).padLeft(8, '0').substring(2)}';

  @override
  void didUpdateWidget(covariant HamoolaRouteMap oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.controller.isStyleReady &&
        (oldWidget.originPoint?.latitude != widget.originPoint?.latitude ||
            oldWidget.originPoint?.longitude != widget.originPoint?.longitude ||
            oldWidget.destinationPoint?.latitude !=
                widget.destinationPoint?.latitude ||
            oldWidget.destinationPoint?.longitude !=
                widget.destinationPoint?.longitude ||
            oldWidget.routePoints.length != widget.routePoints.length)) {
      _syncVectorAnnotations();
    }
  }

  @override
  void dispose() {
    widget.controller.detach();
    super.dispose();
  }

  Future<void> _syncVectorAnnotations() async {
    final map = widget.controller._native;
    if (map == null || !widget.controller.isStyleReady) return;

    await map.clearLines();
    await map.clearCircles();

    if (widget.routePoints.length >= 2) {
      await map.addLine(
        LineOptions(
          geometry: widget.routePoints
              .map((p) => LatLng(p.latitude, p.longitude))
              .toList(),
          lineColor: _hexFromColor(ShipperColors.primary),
          lineWidth: 3.5,
          lineOpacity: 0.85,
        ),
      );
    }

    final strokeHex = _hexFromColor(ShipperColors.surface);
    if (widget.originPoint != null) {
      await map.addCircle(
        CircleOptions(
          geometry: LatLng(
            widget.originPoint!.latitude,
            widget.originPoint!.longitude,
          ),
          circleRadius: 9.0,
          circleColor: _hexFromColor(ShipperColors.primary),
          circleStrokeWidth: 2.5,
          circleStrokeColor: strokeHex,
        ),
      );
    }
    if (widget.destinationPoint != null) {
      await map.addCircle(
        CircleOptions(
          geometry: LatLng(
            widget.destinationPoint!.latitude,
            widget.destinationPoint!.longitude,
          ),
          circleRadius: 9.0,
          circleColor: _hexFromColor(ShipperColors.error),
          circleStrokeWidth: 2.5,
          circleStrokeColor: strokeHex,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final customCanvas = widget.mapCanvasBuilder;

    return RepaintBoundary(
      child: ClipRRect(
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        child: Container(
          key: const ValueKey<String>('hamoola_shipper_route_map'),
          height: 230,
          decoration: BoxDecoration(
            color: ShipperColors.softBlueBadgeBg,
            border: Border.all(color: ShipperColors.borderSubtle, width: 1.2),
            borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
          ),
          child: Stack(
            children: [
              if (customCanvas != null)
                customCanvas(context, widget.centerPoint, widget.zoom)
              else
                MapLibreMap(
                  initialCameraPosition: CameraPosition(
                    target: LatLng(
                      widget.centerPoint.latitude,
                      widget.centerPoint.longitude,
                    ),
                    zoom: widget.zoom,
                  ),
                  styleString: HamoolaRouteMap.openFreeMapLibertyStyle,
                  compassEnabled: false,
                  tiltGesturesEnabled: false,
                  onMapCreated: (ctrl) {
                    widget.controller.attach(ctrl);
                  },
                  onStyleLoadedCallback: () {
                    widget.controller.markStyleLoaded();
                    _syncVectorAnnotations();
                  },
                  onMapClick: (_, coords) {
                    widget.onTapPoint(
                      GeoPoint(coords.latitude, coords.longitude),
                    );
                  },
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
                    l10n.screenCreateShipmentMapDistance(widget.distanceKm),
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
                      onTap: widget.onZoomIn,
                    ),
                    const SizedBox(height: 6),
                    _MapZoomButton(
                      icon: AppIconName.minus,
                      onTap: widget.onZoomOut,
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
                    onTap: widget.onLocateMe,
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
