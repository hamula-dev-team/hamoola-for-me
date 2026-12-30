import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';

/// Account verification banner adapting to [DriverAccountStatus].
class AccountVerificationBanner extends StatelessWidget {
  const AccountVerificationBanner({
    super.key,
    required this.status,
    required this.onVerifyTap,
    this.hasVerifiedBefore = false,
    this.onRejectedTap,
    this.onSectionTap,
    this.rejectionReason,
    this.sections = const <DriverVerificationSectionStatus>[],
  });

  final DriverAccountStatus status;
  final VoidCallback onVerifyTap;
  final bool hasVerifiedBefore;
  final VoidCallback? onRejectedTap;
  final ValueChanged<String>? onSectionTap;
  final String? rejectionReason;
  final List<DriverVerificationSectionStatus> sections;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;

    switch (status) {
      case DriverAccountStatus.active:
      case DriverAccountStatus.rejected:
        return const SizedBox.shrink();

      case DriverAccountStatus.underReview:
        if (hasVerifiedBefore) {
          return const SizedBox.shrink();
        }
        return Container(
          padding: const EdgeInsetsDirectional.all(16),
          decoration: BoxDecoration(
            color: DriverColors.softBlueBadgeBg,
            borderRadius: BorderRadius.circular(DriverRadii.supportCard),
            border: Border.all(
              color: DriverColors.blueCardBorder,
              width: 1.2,
            ),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: DriverColors.surface,
                  borderRadius: BorderRadius.circular(DriverRadii.badge),
                ),
                alignment: AlignmentDirectional.center,
                child: const AppIcon(
                  AppIconName.lockShield,
                  size: AppIconSize.lg,
                  color: DriverColors.navy,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      l10n.screenHomeUnderReviewTitle,
                      style: const TextStyle(
                        fontFamily: DriverTheme.fontFamily,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: DriverColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      l10n.screenHomeUnderReviewBody,
                      style: const TextStyle(
                        fontFamily: DriverTheme.fontFamily,
                        fontSize: 13,
                        fontWeight: FontWeight.w400,
                        color: DriverColors.textSecondary,
                        height: 1.45,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );

      case DriverAccountStatus.unverified:
        return Container(
          padding: const EdgeInsetsDirectional.all(16),
          decoration: BoxDecoration(
            color: DriverColors.orangeBadgeBg,
            borderRadius: BorderRadius.circular(DriverRadii.supportCard),
            border: Border.all(
              color: DriverColors.primary,
              width: 1.2,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 42,
                    height: 42,
                    decoration: BoxDecoration(
                      color: DriverColors.orangeBadgeTint,
                      borderRadius: BorderRadius.circular(DriverRadii.badge),
                    ),
                    alignment: AlignmentDirectional.center,
                    child: const AppIcon(
                      AppIconName.shieldAlert,
                      size: AppIconSize.lg,
                      color: DriverColors.primary,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          l10n.screenHomeUnverifiedTitle,
                          style: const TextStyle(
                            fontFamily: DriverTheme.fontFamily,
                            fontSize: 15.5,
                            fontWeight: FontWeight.w700,
                            color: DriverColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          l10n.screenHomeUnverifiedBody,
                          style: const TextStyle(
                            fontFamily: DriverTheme.fontFamily,
                            fontSize: 13,
                            fontWeight: FontWeight.w400,
                            color: DriverColors.textSecondary,
                            height: 1.45,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              ElevatedButton(
                onPressed: onVerifyTap,
                style: ElevatedButton.styleFrom(
                  backgroundColor: DriverColors.primary,
                  foregroundColor: Colors.white,
                  minimumSize: const Size(double.infinity, 46),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                  elevation: 0,
                  textStyle: const TextStyle(
                    fontFamily: DriverTheme.fontFamily,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                child: Text(l10n.screenHomeUnverifiedBtn),
              ),
            ],
          ),
        );
    }
  }
}
