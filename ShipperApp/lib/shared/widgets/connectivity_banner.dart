import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/network/connectivity_service.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

/// Non-blocking top connectivity banner shown calmly whenever network drops.
class ConnectivityBanner extends StatelessWidget {
  const ConnectivityBanner({
    super.key,
    required this.connectivityService,
  });

  final ConnectivityService connectivityService;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: connectivityService,
      builder: (context, _) {
        final isOffline = connectivityService.isOffline;
        final l10n = context.l10n;
        return AnimatedSwitcher(
          duration: const Duration(milliseconds: 220),
          switchInCurve: Curves.easeOut,
          switchOutCurve: Curves.easeIn,
          child: !isOffline
              ? const SizedBox.shrink()
              : Material(
                  key: const ValueKey('shipper-offline-banner'),
                  color: ShipperColors.primary,
                  child: SafeArea(
                    bottom: false,
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsetsDirectional.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      decoration: const BoxDecoration(
                        border: Border(
                          bottom: BorderSide(
                            color: ShipperColors.secondary,
                            width: 1.5,
                          ),
                        ),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 32,
                            height: 32,
                            decoration: const BoxDecoration(
                              color: ShipperColors.amberBadgeBg,
                              shape: BoxShape.circle,
                            ),
                            alignment: AlignmentDirectional.center,
                            child: const AppIcon(
                              AppIconName.wifiOff,
                              size: AppIconSize.sm,
                              color: ShipperColors.amberDark,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  l10n.screenConnectivityBannerOfflineTitle,
                                  style: const TextStyle(
                                    fontFamily: ShipperTheme.fontFamily,
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  l10n.screenConnectivityBannerOfflineSubtitle,
                                  style: const TextStyle(
                                    fontFamily: ShipperTheme.fontFamily,
                                    fontSize: 12,
                                    fontWeight: FontWeight.w400,
                                    color: Colors.white70,
                                    height: 1.3,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
        );
      },
    );
  }
}
