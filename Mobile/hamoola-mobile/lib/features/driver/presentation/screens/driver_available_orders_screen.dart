import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../domain/models/cargo_bid_opportunity.dart';
import '../../domain/models/driver_simulation_store.dart';
import '../widgets/driver_submit_bid_sheet.dart';

/// Screen representing the full marketplace of available cargo orders for the driver.
/// Opens when clicking "عرض الكل" in the Available Orders section of Driver Dashboard.
class DriverAvailableOrdersScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final String initialFilter;

  const DriverAvailableOrdersScreen({
    super.key,
    this.onBack,
    this.initialFilter = 'الكل',
  });

  @override
  State<DriverAvailableOrdersScreen> createState() =>
      _DriverAvailableOrdersScreenState();
}

class _DriverAvailableOrdersScreenState
    extends State<DriverAvailableOrdersScreen> {
  late String _activeFilter;
  final TextEditingController _searchController = TextEditingController();

  final List<String> _filters = [
    'الكل',
    'العامة',
    'الخاصة',
    'مطابق لشاحنتي',
    'تحميل فوري',
  ];

  @override
  void initState() {
    super.initState();
    _activeFilter = widget.initialFilter;
    DriverSimulationStore.instance.addListener(_onStoreChanged);
  }

  @override
  void dispose() {
    _searchController.dispose();
    DriverSimulationStore.instance.removeListener(_onStoreChanged);
    super.dispose();
  }

  void _onStoreChanged() {
    if (mounted) setState(() {});
  }

  List<CargoBidOpportunity> get _filteredOpportunities {
    final list = DriverSimulationStore.instance.opportunities;
    List<CargoBidOpportunity> filtered;

    switch (_activeFilter) {
      case 'العامة':
        filtered = list.where((c) => !c.isPrivate).toList();
        break;
      case 'الخاصة':
        filtered = list.where((c) => c.isPrivate).toList();
        break;
      case 'مطابق لشاحنتي':
        filtered = list
            .where(
              (c) =>
                  c.requiredTruckType.contains('براد') ||
                  c.requiredTruckType.contains('ثقيل'),
            )
            .toList();
        break;
      case 'تحميل فوري':
        filtered = list.where((c) => c.isUrgent).toList();
        break;
      default:
        filtered = list;
    }

    final query = _searchController.text.trim();
    if (query.isNotEmpty) {
      filtered = filtered
          .where(
            (c) =>
                c.title.contains(query) ||
                c.originCity.contains(query) ||
                c.destinationCity.contains(query) ||
                c.merchantName.contains(query),
          )
          .toList();
    }

    return filtered;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final orders = _filteredOpportunities;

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
            'سوق الحمولات المتاحة',
            style: AppTypography.cairo(
              fontSize: 18,
              fontWeight: FontWeight.w900,
              color: isDark ? Colors.white : AppColors.navyDark,
            ),
          ),
          centerTitle: true,
        ),
        body: Column(
          children: [
            // Search Input
            Container(
              color: isDark ? AppColors.navyMedium : Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Container(
                decoration: BoxDecoration(
                  color: isDark
                      ? AppColors.slateMedium
                      : AppColors.statusNeutralBg,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: TextField(
                  controller: _searchController,
                  onChanged: (_) => setState(() {}),
                  decoration: InputDecoration(
                    hintText: 'ابحث عن نوع البضاعة، المدينة، التاجر...',
                    hintStyle: AppTypography.cairo(
                      fontSize: 12.5,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                    prefixIcon: const Icon(
                      Icons.search_rounded,
                      color: null,
                      size: 20,
                    ),
                    border: InputBorder.none,
                    contentPadding: const EdgeInsets.symmetric(vertical: 10),
                  ),
                ),
              ),
            ),

            // Filter Chips Bar
            Container(
              color: isDark ? AppColors.navyMedium : Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                physics: const BouncingScrollPhysics(),
                child: Row(
                  children: _filters.map((filter) {
                    final isSelected = _activeFilter == filter;
                    return Padding(
                      padding: const EdgeInsets.only(left: 8.0),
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
                                : (isDark
                                      ? Colors.white70
                                      : AppColors.statusNeutralText),
                          ),
                        ),
                        selected: isSelected,
                        selectedColor: AppColors.info,
                        backgroundColor: isDark
                            ? AppColors.slateMedium
                            : AppColors.statusNeutralBg,
                        showCheckmark: false,
                        onSelected: (val) {
                          if (val) setState(() => _activeFilter = filter);
                        },
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                          side: BorderSide(
                            color: isSelected
                                ? AppColors.info
                                : (isDark
                                      ? Colors.white12
                                      : AppColors.borderLight),
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ),
            ),

            // Full List of Orders
            Expanded(
              child: orders.isEmpty
                  ? Center(
                      child: Padding(
                        padding: const EdgeInsets.all(32),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(
                              Icons.search_off_rounded,
                              size: 48,
                              color: null,
                            ),
                            const SizedBox(height: 12),
                            Text(
                              'لا توجد حمولات مطابقة للمرشح الحالي',
                              style: AppTypography.cairo(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                color: isDark
                                    ? Colors.white
                                    : AppColors.navyDark,
                              ),
                            ),
                          ],
                        ),
                      ),
                    )
                  : ListView.builder(
                      physics: const BouncingScrollPhysics(),
                      padding: const EdgeInsets.all(16),
                      itemCount: orders.length,
                      itemBuilder: (ctx, index) =>
                          _buildFullOrderCard(orders[index], isDark),
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFullOrderCard(CargoBidOpportunity order, bool isDark) {
    return InkWell(
      onTap: () => context.push(AppRoutes.driverOrderDetails, extra: order),
      borderRadius: BorderRadius.circular(16),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: isDark ? AppColors.navyMedium : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: order.isUrgent
                ? AppColors.brandOrangePressed
                : (isDark ? Colors.white12 : AppColors.borderLight),
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.03),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Wrap(
                    spacing: 6,
                    runSpacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 7,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: order.isPrivate
                              ? AppColors.goldLight
                              : AppColors.infoBg,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          order.isPrivate ? 'طلب خاص' : 'طلب عام',
                          style: AppTypography.cairo(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: order.isPrivate
                                ? AppColors.goldText
                                : AppColors.infoDarkBorder,
                          ),
                        ),
                      ),
                      if (order.isUrgent)
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 7,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: isDark
                                ? AppColors.warningDarkBg
                                : AppColors.warningBg,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            order.urgencyLabel,
                            style: AppTypography.cairo(
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              color: isDark
                                  ? AppColors.warningDarkText
                                  : AppColors.warningText,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  '${order.targetBudgetYmr} ريال',
                  style: AppTypography.cairo(
                    fontSize: 15,
                    fontWeight: FontWeight.w900,
                    color: AppColors.successDark,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              order.title,
              style: AppTypography.cairo(
                fontSize: 15,
                fontWeight: FontWeight.w800,
                color: isDark ? Colors.white : AppColors.navyDark,
              ),
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                const Icon(Icons.location_on_outlined, size: 14, color: null),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    '${order.originCity} ← ${order.destinationCity} (${order.distanceKm} كم)',
                    style: AppTypography.cairo(
                      fontSize: 12,
                      color: isDark
                          ? Colors.white70
                          : Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                const Icon(
                  Icons.local_shipping_outlined,
                  size: 14,
                  color: null,
                ),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    'الناقلة: ${order.requiredTruckType} • ${order.weightTons} طن',
                    overflow: TextOverflow.ellipsis,
                    style: AppTypography.cairo(
                      fontSize: 11.5,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
              ],
            ),
            const Divider(height: 18),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    'التاجر: ${order.merchantName}',
                    overflow: TextOverflow.ellipsis,
                    style: AppTypography.cairo(
                      fontSize: 11.5,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton(
                  onPressed: () {
                    if (order.isPrivate) {
                      context.push(AppRoutes.driverOrderDetails, extra: order);
                    } else {
                      DriverSubmitBidSheet.show(context, cargo: order);
                    }
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primaryGold,
                    foregroundColor: AppColors.navyDark,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 6,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                  child: Text(
                    order.isPrivate ? 'عرض التفاصيل' : 'تقديم عرض سعر',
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
      ),
    );
  }
}
