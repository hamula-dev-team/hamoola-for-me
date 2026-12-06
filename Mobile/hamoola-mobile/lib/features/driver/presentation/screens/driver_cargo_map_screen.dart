import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';

import '../../../../core/router/app_router.dart';

import '../../../../core/theme/app_colors.dart';
import '../../domain/models/cargo_bid_opportunity.dart';
import '../../domain/models/driver_simulation_store.dart';

/// Screen representing "خريطة الحمولات" for truck drivers.
/// Allows drivers to explore cargo transport opportunities visually on an interactive map.
class DriverCargoMapScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final ValueChanged<CargoBidOpportunity>? onOrderDetails;

  const DriverCargoMapScreen({super.key, this.onBack, this.onOrderDetails});

  @override
  State<DriverCargoMapScreen> createState() => _DriverCargoMapScreenState();
}

class _DriverCargoMapScreenState extends State<DriverCargoMapScreen> {
  final MapController _mapController = MapController();

  String _activeFilter = 'الكل';
  CargoBidOpportunity? _selectedCargo;
  double _currentZoom = 6.0;
  bool _isSatellite = false;

  LatLng? _getCoordinatesForOpportunity(CargoBidOpportunity opportunity) {
    final latitude = opportunity.pickupLat;
    final longitude = opportunity.pickupLng;
    if (latitude == null || longitude == null) return null;
    return LatLng(latitude, longitude);
  }

  List<CargoBidOpportunity> get _filteredOpportunities {
    final list = DriverSimulationStore.instance.opportunities;
    switch (_activeFilter) {
      case 'العامة':
        return list.where((c) => !c.isPrivate).toList();
      case 'الخاصة':
        return list.where((c) => c.isPrivate).toList();
      case 'مطابق لشاحنتي':
        return list
            .where(
              (c) =>
                  c.requiredTruckType.contains('براد') ||
                  c.requiredTruckType.contains('ثقيل'),
            )
            .toList();
      case 'تحميل فوري':
        return list.where((c) => c.isUrgent).toList();
      default:
        return list;
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final opportunities = _filteredOpportunities;
    final mappedOpportunities = opportunities
        .where(
          (opportunity) => _getCoordinatesForOpportunity(opportunity) != null,
        )
        .toList();

    final tileUrl = _isSatellite
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}.jpg'
        : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark
            ? AppColors.navyDark
            : AppColors.backgroundLight,
        appBar: AppBar(
          backgroundColor: isDark ? AppColors.navyMedium : Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: Icon(
              Icons.arrow_forward_ios_rounded,
              color: isDark ? Colors.white : AppColors.navyDark,
              size: 20,
            ),
            onPressed: () {
              if (widget.onBack != null) {
                widget.onBack!();
              } else {
                Navigator.of(context).maybePop();
              }
            },
          ),
          title: Text(
            'خريطة الحمولات',
            style: AppTypography.cairo(
              fontSize: 17,
              fontWeight: FontWeight.w900,
              color: isDark ? Colors.white : AppColors.navyDark,
            ),
          ),
          centerTitle: true,
          actions: mappedOpportunities.isEmpty
              ? const []
              : [
                  IconButton(
                    icon: Icon(
                      _isSatellite
                          ? Icons.map_rounded
                          : Icons.satellite_alt_rounded,
                      color: isDark
                          ? Colors.white70
                          : Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                    tooltip: _isSatellite
                        ? 'الخريطة العادية'
                        : 'صور الأقمار الصناعية',
                    onPressed: () =>
                        setState(() => _isSatellite = !_isSatellite),
                  ),
                ],
        ),
        body: mappedOpportunities.isEmpty
            ? Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text(
                    'لا توجد فرص نقل متاحة حالياً.',
                    textAlign: TextAlign.center,
                    style: AppTypography.cairo(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: isDark ? Colors.white : AppColors.navyDark,
                    ),
                  ),
                ),
              )
            : Stack(
                children: [
                  // Map Canvas
                  FlutterMap(
                    mapController: _mapController,
                    options: MapOptions(
                      initialCenter: LatLng(
                        mappedOpportunities.first.pickupLat!,
                        mappedOpportunities.first.pickupLng!,
                      ),
                      initialZoom: _currentZoom,
                      minZoom: 3.5,
                      maxZoom: 18.0,
                      onPositionChanged: (camera, hasGesture) {
                        if ((camera.zoom - _currentZoom).abs() > 0.1) {
                          setState(() => _currentZoom = camera.zoom);
                        }
                      },
                      onTap: (tapPosition, point) {
                        if (_selectedCargo != null) {
                          setState(() => _selectedCargo = null);
                        }
                      },
                    ),
                    children: [
                      TileLayer(
                        urlTemplate: tileUrl,
                        userAgentPackageName: 'com.hamula.app',
                      ),
                      MarkerLayer(
                        markers: mappedOpportunities.map((opp) {
                          final pos = _getCoordinatesForOpportunity(opp)!;
                          final isSelected = _selectedCargo?.id == opp.id;

                          return Marker(
                            point: pos,
                            width: 58,
                            height: 58,
                            child: GestureDetector(
                              onTap: () {
                                setState(() => _selectedCargo = opp);
                                _mapController.move(
                                  pos,
                                  (_currentZoom < 7.5 ? 7.5 : _currentZoom),
                                );
                              },
                              child: AnimatedContainer(
                                duration: const Duration(milliseconds: 250),
                                child: Stack(
                                  alignment: Alignment.center,
                                  children: [
                                    // Outer pulse ring if urgent or selected
                                    if (opp.isUrgent || isSelected)
                                      Container(
                                        width: isSelected ? 56 : 46,
                                        height: isSelected ? 56 : 46,
                                        decoration: BoxDecoration(
                                          shape: BoxShape.circle,
                                          color:
                                              (isSelected
                                                      ? AppColors.info
                                                      : AppColors
                                                            .brandOrangePressed)
                                                  .withValues(alpha: 0.25),
                                        ),
                                      ),

                                    // Pin Body
                                    Container(
                                      width: isSelected ? 38 : 32,
                                      height: isSelected ? 38 : 32,
                                      decoration: BoxDecoration(
                                        shape: BoxShape.circle,
                                        color: isSelected
                                            ? AppColors.info
                                            : opp.isPrivate
                                            ? AppColors.goldDark
                                            : AppColors.infoText,
                                        border: Border.all(
                                          color: Colors.white,
                                          width: 2,
                                        ),
                                        boxShadow: [
                                          BoxShadow(
                                            color: Colors.black.withValues(
                                              alpha: 0.3,
                                            ),
                                            blurRadius: 6,
                                            offset: const Offset(0, 2),
                                          ),
                                        ],
                                      ),
                                      child: Icon(
                                        opp.isPrivate
                                            ? Icons.lock_rounded
                                            : Icons.inventory_2_rounded,
                                        size: isSelected ? 20 : 16,
                                        color: Colors.white,
                                      ),
                                    ),

                                    // Urgency red dot
                                    if (opp.isUrgent)
                                      Positioned(
                                        top: 6,
                                        right: 6,
                                        child: Container(
                                          width: 10,
                                          height: 10,
                                          decoration: const BoxDecoration(
                                            color: AppColors.primaryGold,
                                            shape: BoxShape.circle,
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                    ],
                  ),

                  // Top Filter Chips Bar
                  Positioned(
                    top: 12,
                    left: 12,
                    right: 12,
                    child: SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      physics: const BouncingScrollPhysics(),
                      child: Row(
                        children:
                            [
                              'الكل',
                              'العامة',
                              'الخاصة',
                              'مطابق لشاحنتي',
                              'تحميل فوري',
                            ].map((filter) {
                              final isSelected = _activeFilter == filter;
                              return Padding(
                                padding: const EdgeInsets.only(left: 8.0),
                                child: Material(
                                  elevation: 3,
                                  borderRadius: BorderRadius.circular(12),
                                  color: Colors.transparent,
                                  child: ChoiceChip(
                                    label: Text(
                                      filter,
                                      style: AppTypography.cairo(
                                        fontSize: 12,
                                        fontWeight: isSelected
                                            ? FontWeight.w800
                                            : FontWeight.w600,
                                        color: isSelected
                                            ? Colors.white
                                            : AppColors.navyMedium,
                                      ),
                                    ),
                                    selected: isSelected,
                                    selectedColor: AppColors.info,
                                    backgroundColor: Theme.of(
                                      context,
                                    ).colorScheme.surface,
                                    showCheckmark: false,
                                    onSelected: (val) {
                                      if (val) {
                                        setState(() => _activeFilter = filter);
                                      }
                                    },
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(12),
                                      side: BorderSide(
                                        color: isSelected
                                            ? AppColors.info
                                            : AppColors.borderLight,
                                      ),
                                    ),
                                  ),
                                ),
                              );
                            }).toList(),
                      ),
                    ),
                  ),

                  // Floating Map Controls (Zoom In, Zoom Out, Recenter)
                  Positioned(
                    left: 14,
                    bottom: _selectedCargo != null ? 220 : 24,
                    child: Column(
                      children: [
                        _buildFloatingMapTool(
                          icon: Icons.add,
                          onTap: () {
                            final targetZoom = (_currentZoom + 1.0).clamp(
                              3.5,
                              18.0,
                            );
                            _mapController.move(
                              _mapController.camera.center,
                              targetZoom,
                            );
                            setState(() => _currentZoom = targetZoom);
                          },
                          tooltip: 'تكبير',
                        ),
                        const SizedBox(height: 8),
                        _buildFloatingMapTool(
                          icon: Icons.remove,
                          onTap: () {
                            final targetZoom = (_currentZoom - 1.0).clamp(
                              3.5,
                              18.0,
                            );
                            _mapController.move(
                              _mapController.camera.center,
                              targetZoom,
                            );
                            setState(() => _currentZoom = targetZoom);
                          },
                          tooltip: 'تصغير',
                        ),
                        const SizedBox(height: 8),
                        _buildFloatingMapTool(
                          icon: Icons.my_location_rounded,
                          onTap: () {
                            final first = mappedOpportunities.first;
                            _mapController.move(
                              LatLng(first.pickupLat!, first.pickupLng!),
                              _currentZoom,
                            );
                          },
                          tooltip: 'إعادة التمركز',
                        ),
                      ],
                    ),
                  ),

                  // Bottom Selected Cargo Card
                  if (_selectedCargo != null)
                    Positioned(
                      bottom: 16,
                      left: 16,
                      right: 16,
                      child: _buildSelectedCargoCard(_selectedCargo!, isDark),
                    ),
                ],
              ),
      ),
    );
  }

  Widget _buildFloatingMapTool({
    required IconData icon,
    required VoidCallback onTap,
    required String tooltip,
  }) {
    return Material(
      color: Colors.white,
      elevation: 4,
      borderRadius: BorderRadius.circular(10),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10),
        child: Container(
          width: 40,
          height: 40,
          alignment: Alignment.center,
          child: Icon(icon, size: 20, color: null),
        ),
      ),
    );
  }

  Widget _buildSelectedCargoCard(CargoBidOpportunity cargo, bool isDark) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: cargo.isUrgent
              ? AppColors.brandOrangePressed
              : (isDark ? Colors.white12 : AppColors.borderLight),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.25),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          // Row: Cargo Title & Close Button
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: AppColors.infoBg,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Icon(
                        Icons.inventory_2_rounded,
                        color: AppColors.info,
                        size: 16,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        cargo.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.cairo(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w800,
                          color: isDark ? Colors.white : AppColors.navyDark,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              IconButton(
                icon: const Icon(Icons.close_rounded, size: 20),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
                onPressed: () => setState(() => _selectedCargo = null),
              ),
            ],
          ),
          const SizedBox(height: 8),

          // Route & Distance
          Row(
            children: [
              const Icon(Icons.location_on_outlined, size: 14, color: null),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  '${cargo.originCity} ← ${cargo.destinationCity} (${cargo.distanceKm} كم)',
                  style: AppTypography.cairo(
                    fontSize: 12,
                    color: isDark
                        ? Colors.white70
                        : AppColors.statusNeutralText,
                  ),
                ),
              ),
              if (cargo.isPrivate)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 6,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.goldLight,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    'طلب خاص',
                    style: AppTypography.cairo(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: AppColors.goldText,
                    ),
                  ),
                ),
            ],
          ),
          const Divider(height: 16),

          // Bottom Action Row
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'الميزانية المقترحة:',
                    style: AppTypography.cairo(
                      fontSize: 10.5,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                  Text(
                    '${cargo.targetBudgetYmr} ريال',
                    style: AppTypography.cairo(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      color: AppColors.successDark,
                    ),
                  ),
                ],
              ),
              ElevatedButton.icon(
                onPressed: () {
                  context.push(AppRoutes.driverOrderDetails, extra: cargo);
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.brandOrange,
                  foregroundColor: AppColors.navyDark,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 8,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
                icon: const Icon(Icons.arrow_forward_rounded, size: 16),
                label: Text(
                  cargo.isPrivate ? 'عرض التفاصيل' : 'تفاصيل الطلب والعرض',
                  style: AppTypography.cairo(
                    fontWeight: FontWeight.w800,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
