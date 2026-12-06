import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/router/app_router.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../merchant/presentation/widgets/merchant_bottom_nav_bar.dart';

/// Persistent shell for the 4 primary Driver tabs:
/// 0: Home (الرئيسية)
/// 1: Map (الخريطة)
/// 2: Orders (طلباتي)
/// 3: Account (حسابي)
/// Keeps the exact [MerchantBottomNavBar] design, order, and center (+) FAB
/// visible and unchanged across all 4 tabs.
class DriverMainShell extends StatefulWidget {
  final StatefulNavigationShell navigationShell;

  const DriverMainShell({
    super.key,
    required this.navigationShell,
  });

  @override
  State<DriverMainShell> createState() => _DriverMainShellState();
}

class _DriverMainShellState extends State<DriverMainShell> {
  bool _isQuickActionsOpen = false;

  MerchantNavTab get _currentTab {
    switch (widget.navigationShell.currentIndex) {
      case 1:
        return MerchantNavTab.map;
      case 2:
        return MerchantNavTab.orders;
      case 3:
        return MerchantNavTab.account;
      default:
        return MerchantNavTab.home;
    }
  }

  void _onTabSelected(MerchantNavTab tab) {
    if (_isQuickActionsOpen) {
      setState(() => _isQuickActionsOpen = false);
    }
    final targetIndex = switch (tab) {
      MerchantNavTab.home => 0,
      MerchantNavTab.map => 1,
      MerchantNavTab.orders => 2,
      MerchantNavTab.account => 3,
      MerchantNavTab.wallet => 3,
    };
    widget.navigationShell.goBranch(
      targetIndex,
      initialLocation: targetIndex == widget.navigationShell.currentIndex,
    );
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !_isQuickActionsOpen,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _isQuickActionsOpen) {
          setState(() => _isQuickActionsOpen = false);
        }
      },
      child: Directionality(
        textDirection: TextDirection.rtl,
        child: Scaffold(
          body: Stack(
            children: [
              widget.navigationShell,
              if (_isQuickActionsOpen) ...[
                Positioned.fill(
                  child: GestureDetector(
                    onTap: () => setState(() => _isQuickActionsOpen = false),
                    child: Container(
                      color: Colors.black.withValues(alpha: 0.55),
                    ),
                  ),
                ),
                Positioned(
                  left: 20,
                  right: 20,
                  bottom: 16,
                  child: _QuickActionsCard(
                    onClose: () => setState(() => _isQuickActionsOpen = false),
                    onBrowseOrders: () {
                      setState(() => _isQuickActionsOpen = false);
                      _onTabSelected(MerchantNavTab.orders);
                    },
                    onOpenMap: () {
                      setState(() => _isQuickActionsOpen = false);
                      _onTabSelected(MerchantNavTab.map);
                    },
                    onAddVehicle: () {
                      setState(() => _isQuickActionsOpen = false);
                      context.push('${AppRoutes.driverVehiclesHub}?isolated=1');
                    },
                    onSupport: () {
                      setState(() => _isQuickActionsOpen = false);
                      context.push(AppRoutes.customerSupport);
                    },
                  ),
                ),
              ],
            ],
          ),
          bottomNavigationBar: MerchantBottomNavBar(
            currentTab: _currentTab,
            isQuickActionsOpen: _isQuickActionsOpen,
            onTabSelected: _onTabSelected,
            onFabPressed: () {
              setState(() => _isQuickActionsOpen = !_isQuickActionsOpen);
            },
          ),
        ),
      ),
    );
  }
}

class _QuickActionsCard extends StatelessWidget {
  final VoidCallback onClose;
  final VoidCallback onBrowseOrders;
  final VoidCallback onOpenMap;
  final VoidCallback onAddVehicle;
  final VoidCallback onSupport;

  const _QuickActionsCard({
    required this.onClose,
    required this.onBrowseOrders,
    required this.onOpenMap,
    required this.onAddVehicle,
    required this.onSupport,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.16),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Text(
                'إجراءات سريعة',
                style: AppTypography.cairo(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: AppColors.navyDark,
                ),
              ),
              const Spacer(),
              IconButton(
                onPressed: onClose,
                icon: const Icon(Icons.close_rounded, size: 20),
              ),
            ],
          ),
          const SizedBox(height: 6),
          _ActionRow(
            icon: Icons.receipt_long_rounded,
            color: AppColors.brandOrange,
            label: 'استعراض طلباتي',
            onTap: onBrowseOrders,
          ),
          _ActionRow(
            icon: Icons.map_rounded,
            color: AppColors.royalBlue,
            label: 'خريطة الشحنات',
            onTap: onOpenMap,
          ),
          _ActionRow(
            icon: Icons.local_shipping_rounded,
            color: AppColors.success,
            label: 'إدارة المركبات',
            onTap: onAddVehicle,
          ),
          _ActionRow(
            icon: Icons.support_agent_rounded,
            color: AppColors.navyDark,
            label: 'الدعم والمساعدة',
            onTap: onSupport,
          ),
        ],
      ),
    );
  }
}

class _ActionRow extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String label;
  final VoidCallback onTap;

  const _ActionRow({
    required this.icon,
    required this.color,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return ListTile(
      dense: true,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      leading: Container(
        width: 34,
        height: 34,
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Icon(icon, color: color, size: 18),
      ),
      title: Text(
        label,
        style: AppTypography.cairo(
          fontSize: 13.5,
          fontWeight: FontWeight.w700,
          color: AppColors.navyDark,
        ),
      ),
      trailing: const Icon(Icons.chevron_left_rounded, size: 18),
      onTap: onTap,
    );
  }
}
