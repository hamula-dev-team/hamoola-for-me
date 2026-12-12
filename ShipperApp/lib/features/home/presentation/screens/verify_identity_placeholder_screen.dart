import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

/// Destination placeholder route for identity verification (/verify-identity).
class VerifyIdentityPlaceholderScreen extends StatelessWidget {
  const VerifyIdentityPlaceholderScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Scaffold(
      backgroundColor: ShipperColors.background,
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              maxWidth: ShipperSizes.maxContentWidth,
            ),
            child: SingleChildScrollView(
              padding: const EdgeInsetsDirectional.all(24),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 68,
                      height: 68,
                      decoration: const BoxDecoration(
                        color: ShipperColors.amberBadgeBg,
                        shape: BoxShape.circle,
                      ),
                      alignment: AlignmentDirectional.center,
                      child: const AppIcon(
                        AppIconName.shieldAlert,
                        size: AppIconSize.xl,
                        color: ShipperColors.amberDark,
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Text(
                    l10n.screenVerifyIdentityTitle,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    l10n.screenVerifyIdentitySubtitle,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                  const SizedBox(height: 28),
                  ElevatedButton(
                    onPressed: () {
                      if (context.canPop()) {
                        context.pop();
                      } else {
                        context.go('/home');
                      }
                    },
                    child: Text(l10n.screenVerifyIdentityBackBtn),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
