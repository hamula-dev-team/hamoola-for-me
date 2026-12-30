import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/home/presentation/widgets/account_tab_view.dart';
import 'package:driver_app/features/home/presentation/widgets/home_tab_view.dart';
import 'package:driver_app/features/home/presentation/widgets/secondary_tab_views.dart';
import 'package:driver_app/features/verification/presentation/controllers/verify_driver_controller.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Main Driver Home Shell featuring a direction-aware 4-tab bottom navigation bar.
class HomeShellScreen extends StatefulWidget {
  const HomeShellScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
  });

  final LocaleController localeController;
  final DriverSessionController sessionController;

  @override
  State<HomeShellScreen> createState() => _HomeShellScreenState();
}

class _HomeShellScreenState extends State<HomeShellScreen> {
  int _selectedIndex = 0;

  @override
  void initState() {
    super.initState();
    widget.sessionController.setActiveWork(true);
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      try {
        final prefs = await SharedPreferences.getInstance();
        final pendingSlot =
            prefs.getString(VerifyDriverController.pendingSlotPrefKey);
        if (pendingSlot != null && pendingSlot.isNotEmpty && mounted) {
          await context.push('/verify-driver');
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
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final tabs = <({AppIconName icon, String label, bool matchDir})>[
      (icon: AppIconName.homeNav, label: l10n.navTabHome, matchDir: false),
      (icon: AppIconName.truckNav, label: l10n.navTabTrips, matchDir: true),
      (icon: AppIconName.walletNav, label: l10n.navTabWallet, matchDir: false),
      (
        icon: AppIconName.accountNav,
        label: l10n.navTabAccount,
        matchDir: false,
      ),
    ];

    return ListenableBuilder(
      listenable: widget.sessionController,
      builder: (context, _) {
        return PopScope(
          canPop: true,
          child: Scaffold(
          backgroundColor: DriverColors.background,
          body: SafeArea(
            bottom: false,
            child: IndexedStack(
              index: _selectedIndex,
              children: [
                HomeTabView(
                  sessionController: widget.sessionController,
                  onOpenTripsTab: () => _selectTab(1),
                ),
                const MyTripsTabView(),
                const WalletTabView(),
                AccountTabView(
                  localeController: widget.localeController,
                  sessionController: widget.sessionController,
                  onSelectTab: _selectTab,
                ),
              ],
            ),
          ),
          bottomNavigationBar: DecoratedBox(
            decoration: const BoxDecoration(
              color: DriverColors.surface,
              border: Border(
                top: BorderSide(
                  color: DriverColors.borderSubtle,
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
                        ? DriverColors.primary
                        : DriverColors.textSecondary;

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
                                      fontFamily: DriverTheme.fontFamily,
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
