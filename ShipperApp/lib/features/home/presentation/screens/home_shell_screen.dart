import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/home/presentation/widgets/home_tab_view.dart';
import 'package:shipper_app/features/home/presentation/widgets/secondary_tab_views.dart';
import 'package:shipper_app/features/shipments/presentation/screens/my_shipments_screen.dart';
import 'package:shipper_app/features/verification/presentation/controllers/upgrade_business_controller.dart';
import 'package:shipper_app/features/verification/presentation/controllers/verify_identity_controller.dart';

/// Main Shipper Home Shell featuring a direction-aware 4-tab bottom navigation bar.
class HomeShellScreen extends StatefulWidget {
  const HomeShellScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.authRepository,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final AuthRepository? authRepository;

  @override
  State<HomeShellScreen> createState() => _HomeShellScreenState();
}

class _HomeShellScreenState extends State<HomeShellScreen> {
  int _selectedIndex = 0;
  bool _shipmentsTabVisited = false;

  @override
  void initState() {
    super.initState();
    widget.sessionController.setActiveWork(true);
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      try {
        final prefs = await SharedPreferences.getInstance();
        final pendingIdSlot =
            prefs.getString(VerifyIdentityController.pendingSlotPrefKey);
        if (pendingIdSlot != null && pendingIdSlot.isNotEmpty && mounted) {
          await context.push('/verify-identity');
          return;
        }
        final pendingCompanySlot =
            prefs.getString(UpgradeBusinessController.pendingSlotPrefKey);
        if (pendingCompanySlot != null &&
            pendingCompanySlot.isNotEmpty &&
            mounted) {
          await context.push('/upgrade-business');
        }
      } catch (_) {}
    });
  }

  @override
  void dispose() {
    widget.sessionController.setActiveWork(false);
    super.dispose();
  }

  void _selectTab(int index) {
    if (_selectedIndex == index) return;
    setState(() {
      _selectedIndex = index;
      if (index == 1) {
        _shipmentsTabVisited = true;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final tabs = <({AppIconName icon, String label, bool matchDir})>[
      (
        icon: AppIconName.homeNav,
        label: l10n.screenHomeShellNavHome,
        matchDir: false,
      ),
      (
        icon: AppIconName.truckNav,
        label: l10n.screenHomeShellNavShipments,
        matchDir: true,
      ),
      (
        icon: AppIconName.walletNav,
        label: l10n.screenHomeShellNavWallet,
        matchDir: false,
      ),
      (
        icon: AppIconName.accountNav,
        label: l10n.screenHomeShellNavAccount,
        matchDir: false,
      ),
    ];

    return ListenableBuilder(
      listenable: widget.sessionController,
      builder: (context, _) {
        final sem =
            Theme.of(context).extension<HamoulaSemanticTheme>() ??
            HamoulaSemanticTheme.light;
        return PopScope(
          canPop: true,
          child: Scaffold(
          backgroundColor: sem.canvas,
          body: SafeArea(
            bottom: false,
            child: IndexedStack(
              index: _selectedIndex,
              children: [
                HomeTabView(
                  sessionController: widget.sessionController,
                  onOpenShipmentsTab: () => _selectTab(1),
                ),
                if (_shipmentsTabVisited || _selectedIndex == 1)
                  MyShipmentsScreen(
                    sessionController: widget.sessionController,
                  )
                else
                  const SizedBox.shrink(),
                const WalletTabView(),
                AccountTabView(
                  localeController: widget.localeController,
                  sessionController: widget.sessionController,
                  authRepository: widget.authRepository,
                  onSelectTab: _selectTab,
                ),
              ],
            ),
          ),
          bottomNavigationBar: DecoratedBox(
            decoration: BoxDecoration(
              color: sem.surface,
              border: Border(
                top: BorderSide(
                  color: sem.borderSubtle,
                  width: 1.0,
                ),
              ),
            ),
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: 6,
                  vertical: 6,
                ),
                child: Row(
                  children: List.generate(tabs.length, (index) {
                    final tab = tabs[index];
                    final isSelected = _selectedIndex == index;
                    final itemColor = isSelected
                        ? sem.primary
                        : sem.textSecondary;

                    return Expanded(
                      child: Semantics(
                        button: true,
                        selected: isSelected,
                        label: tab.label,
                        child: InkWell(
                          onTap: () => _selectTab(index),
                          borderRadius: BorderRadius.circular(10),
                          child: Padding(
                            padding: const EdgeInsetsDirectional.symmetric(
                              vertical: 6,
                              horizontal: 4,
                            ),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                AppIcon(
                                  tab.icon,
                                  size: AppIconSize.lg,
                                  color: itemColor,
                                  matchTextDirection: tab.matchDir,
                                ),
                                const SizedBox(height: 4),
                                FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Text(
                                    tab.label,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontFamily: ShipperTheme.fontFamily,
                                      fontSize: 11.5,
                                      fontWeight: isSelected
                                          ? FontWeight.w700
                                          : FontWeight.w500,
                                      color: itemColor,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    );
                  }),
                ),
              ),
            ),
          ),
        ),
        );
      },
    );
  }
}
