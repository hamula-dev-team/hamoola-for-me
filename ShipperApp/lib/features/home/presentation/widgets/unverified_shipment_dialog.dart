import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

/// Prompts unverified shippers to complete identity verification before creating shipments.
Future<void> showUnverifiedShipmentGuardDialog({
  required BuildContext context,
  required ShipperAccountStatus status,
  required VoidCallback onVerifyNow,
}) {
  return showDialog<void>(
    context: context,
    builder: (dialogContext) {
      final l10n = dialogContext.l10n;
      final isUnderReview = status == ShipperAccountStatus.underReview;

      return AlertDialog(
        backgroundColor: ShipperColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        icon: Center(
          child: Container(
            width: 52,
            height: 52,
            decoration: BoxDecoration(
              color: isUnderReview
                  ? ShipperColors.softBlueBadgeBg
                  : ShipperColors.amberBadgeBg,
              shape: BoxShape.circle,
            ),
            alignment: AlignmentDirectional.center,
            child: AppIcon(
              isUnderReview ? AppIconName.lockShield : AppIconName.shieldAlert,
              size: AppIconSize.lg,
              color: isUnderReview
                  ? ShipperColors.primary
                  : ShipperColors.amberDark,
            ),
          ),
        ),
        title: Text(
          l10n.screenHomeUnverifiedGuardTitle,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontFamily: ShipperTheme.fontFamily,
            fontSize: 17,
            fontWeight: FontWeight.w700,
            color: ShipperColors.textPrimary,
          ),
        ),
        content: Text(
          isUnderReview
              ? l10n.screenHomeUnverifiedGuardUnderReviewBody
              : l10n.screenHomeUnverifiedGuardBody,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontFamily: ShipperTheme.fontFamily,
            fontSize: 13.5,
            fontWeight: FontWeight.w400,
            color: ShipperColors.textSecondary,
            height: 1.5,
          ),
        ),
        actionsAlignment: MainAxisAlignment.center,
        actionsPadding: const EdgeInsetsDirectional.fromSTEB(16, 0, 16, 16),
        actions: [
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () => Navigator.of(dialogContext).pop(),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 44),
                    side: const BorderSide(
                      color: ShipperColors.borderDefault,
                      width: 1.2,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  child: Text(
                    l10n.screenHomeUnverifiedGuardLaterBtn,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontWeight: FontWeight.w600,
                      color: ShipperColors.textSecondary,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ElevatedButton(
                  onPressed: () {
                    Navigator.of(dialogContext).pop();
                    onVerifyNow();
                  },
                  style: ElevatedButton.styleFrom(
                    minimumSize: const Size(0, 44),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  child: Text(
                    l10n.screenHomeUnverifiedGuardVerifyBtn,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ],
      );
    },
  );
}
