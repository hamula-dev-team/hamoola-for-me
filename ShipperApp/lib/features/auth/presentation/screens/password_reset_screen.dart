import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

/// Password reset (PASSWORD_RESET OTP) entry screen receiving optional prefilled phone.
class PasswordResetScreen extends StatelessWidget {
  const PasswordResetScreen({
    super.key,
    this.initialPhone,
  });

  final String? initialPhone;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final hasPhone = initialPhone != null && initialPhone!.trim().isNotEmpty;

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
                  const Center(
                    child: AppIcon(
                      AppIconName.lock,
                      size: AppIconSize.xxl,
                      color: ShipperColors.primary,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    l10n.screenPasswordResetTitle,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    l10n.screenPasswordResetSubtitle,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsetsDirectional.all(14),
                    decoration: BoxDecoration(
                      color: ShipperColors.surface,
                      borderRadius: BorderRadius.circular(ShipperRadii.input),
                      border: Border.all(
                        color: ShipperColors.borderSubtle,
                        width: 1.2,
                      ),
                    ),
                    child: Text(
                      hasPhone
                          ? l10n.screenPasswordResetPhonePreview(
                              '\u2066${initialPhone!.trim()}\u2069',
                            )
                          : l10n.screenPasswordResetNoPhoneHint,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color: ShipperColors.textPrimary,
                      ),
                    ),
                  ),
                  const SizedBox(height: 28),
                  ElevatedButton(
                    onPressed: () {
                      if (context.canPop()) {
                        context.pop();
                      } else {
                        context.go('/login');
                      }
                    },
                    child: Text(l10n.screenPasswordResetBackToLoginBtn),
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
