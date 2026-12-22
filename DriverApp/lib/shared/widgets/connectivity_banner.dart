import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/network/connectivity_service.dart';
import 'package:driver_app/core/theme/driver_theme.dart';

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
                  key: const ValueKey('driver-offline-banner'),
                  color: DriverColors.navy,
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
                            color: DriverColors.primary,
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
                              color: DriverColors.orangeBadgeBg,
                              shape: BoxShape.circle,
                            ),
                            alignment: AlignmentDirectional.center,
                            child: const AppIcon(
                              AppIconName.wifiOff,
                              size: AppIconSize.sm,
                              color: DriverColors.primary,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  l10n.bannerConnectivityOfflineTitle,
                                  style: const TextStyle(
                                    fontFamily: DriverTheme.fontFamily,
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  l10n.bannerConnectivityOfflineSubtitle,
                                  style: const TextStyle(
                                    fontFamily: DriverTheme.fontFamily,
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
