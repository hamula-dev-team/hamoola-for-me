import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';

/// Account verification banner adapting to [ShipperAccountStatus].
class AccountVerificationBanner extends StatelessWidget {
  const AccountVerificationBanner({
    super.key,
    required this.status,
    required this.onVerifyTap,
    this.onRejectedTap,
    this.onSectionTap,
    this.rejectionReason,
    this.sections = const <VerificationSectionStatus>[],
  });

  final ShipperAccountStatus status;
  final VoidCallback onVerifyTap;
  final VoidCallback? onRejectedTap;
  final ValueChanged<String>? onSectionTap;
  final String? rejectionReason;
  final List<VerificationSectionStatus> sections;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final hasApprovedSection = sections.any((s) => s.isApproved);

    switch (status) {
      case ShipperAccountStatus.active:
      case ShipperAccountStatus.rejected:
        return const SizedBox.shrink();

      case ShipperAccountStatus.underReview:
        if (hasApprovedSection) {
          return const SizedBox.shrink();
        }
        return Container(
          padding: const EdgeInsetsDirectional.all(16),
          decoration: BoxDecoration(
            color: ShipperColors.softBlueBadgeBg,
            borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
            border: Border.all(
              color: ShipperColors.blueCardBorder,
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
                  color: ShipperColors.surface,
                  borderRadius: BorderRadius.circular(ShipperRadii.badge),
                ),
                alignment: AlignmentDirectional.center,
                child: const AppIcon(
                  AppIconName.lockShield,
                  size: AppIconSize.lg,
                  color: ShipperColors.primary,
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
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: ShipperColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      l10n.screenHomeUnderReviewBody,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 13,
                        fontWeight: FontWeight.w400,
                        color: ShipperColors.textSecondary,
                        height: 1.45,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );

      case ShipperAccountStatus.unverified:
        return Container(
          padding: const EdgeInsetsDirectional.all(16),
          decoration: BoxDecoration(
            color: ShipperColors.softBlueBadgeBg,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: ShipperColors.primary,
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
                      color: ShipperColors.softBlueIconBg,
                      borderRadius: BorderRadius.circular(ShipperRadii.badge),
                    ),
                    alignment: AlignmentDirectional.center,
                    child: const AppIcon(
                      AppIconName.shieldAlert,
                      size: AppIconSize.lg,
                      color: ShipperColors.primary,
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
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 15.5,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          l10n.screenHomeUnverifiedBody,
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 13,
                            fontWeight: FontWeight.w400,
                            color: ShipperColors.textSecondary,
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
                  backgroundColor: ShipperColors.primary,
                  foregroundColor: Colors.white,
                  minimumSize: const Size(double.infinity, 46),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                  elevation: 0,
                  textStyle: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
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
