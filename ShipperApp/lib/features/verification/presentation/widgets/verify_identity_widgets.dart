import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';

/// Opens a non-blocking bottom sheet allowing Camera or Gallery selection for KYC images.
Future<PhotoCaptureSource?> showIdentityPhotoSourceSheet({
  required BuildContext context,
}) {
  final l10n = context.l10n;
  return showModalBottomSheet<PhotoCaptureSource>(
    context: context,
    backgroundColor: ShipperColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetContext) {
      return SafeArea(
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l10n.screenVerifyPhotoSourceTitle,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: ShipperColors.textPrimary,
                ),
              ),
              const SizedBox(height: 12),
              ListTile(
                leading: const AppIcon(
                  AppIconName.camera,
                  size: AppIconSize.md,
                  color: ShipperColors.primary,
                ),
                title: Text(
                  l10n.screenVerifyPhotoSourceCamera,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w600,
                    color: ShipperColors.textPrimary,
                  ),
                ),
                onTap: () => Navigator.of(sheetContext).pop(
                  PhotoCaptureSource.camera,
                ),
              ),
              ListTile(
                leading: const AppIcon(
                  AppIconName.idCard,
                  size: AppIconSize.md,
                  color: ShipperColors.primary,
                ),
                title: Text(
                  l10n.screenVerifyPhotoSourceGallery,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w600,
                    color: ShipperColors.textPrimary,
                  ),
                ),
                onTap: () => Navigator.of(sheetContext).pop(
                  PhotoCaptureSource.gallery,
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}

/// Top contextual verification state banner (Under Review / Approved / Returned).
class VerifyStatusBanner extends StatelessWidget {
  const VerifyStatusBanner({
    super.key,
    required this.state,
  });

  final PersonalIdVerificationState state;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    if (state.isApproved) {
      return _BannerShell(
        backgroundColor: ShipperColors.successPillBg,
        borderColor: ShipperColors.successPillBorder,
        icon: AppIconName.shieldCheck,
        iconColor: ShipperColors.success,
        title: l10n.screenVerifyApprovedBanner,
      );
    }
    if (state.isUnderReview || state.isLockedForReview) {
      return _BannerShell(
        backgroundColor: ShipperColors.softBlueBadgeBg,
        borderColor: ShipperColors.blueCardBorder,
        icon: AppIconName.lockShield,
        iconColor: ShipperColors.primary,
        title: l10n.screenVerifyLockedUnderReviewBanner,
      );
    }
    if (state.isRejected) {
      return _BannerShell(
        backgroundColor: ShipperColors.dangerSurfaceBg,
        borderColor: ShipperColors.dangerSurfaceBorder,
        icon: AppIconName.shieldAlert,
        iconColor: ShipperColors.error,
        title: l10n.screenVerifyRejectedBannerTitle,
        subtitle: state.rejectionReason,
      );
    }
    return const SizedBox.shrink();
  }
}

class _BannerShell extends StatelessWidget {
  const _BannerShell({
    required this.backgroundColor,
    required this.borderColor,
    required this.icon,
    required this.iconColor,
    required this.title,
    this.subtitle,
  });

  final Color backgroundColor;
  final Color borderColor;
  final AppIconName icon;
  final Color iconColor;
  final String title;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.all(14),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor, width: 1.2),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AppIcon(icon, size: AppIconSize.lg, color: iconColor),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.textPrimary,
                  ),
                ),
                if (subtitle != null && subtitle!.trim().isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    subtitle!.trim(),
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 12.5,
                      color: ShipperColors.textSecondary,
                      height: 1.4,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Framed card container grouping related sections on [VerifyIdentityScreen].
class VerifySectionCard extends StatelessWidget {
  const VerifySectionCard({
    super.key,
    required this.title,
    required this.child,
  });

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.all(16),
      decoration: BoxDecoration(
        color: ShipperColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: ShipperColors.borderDefault,
          width: 1.2,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: ShipperColors.textPrimary,
            ),
          ),
          const SizedBox(height: 12),
          child,
        ],
      ),
    );
  }
}

/// Tappable national-ID / selfie attachment tile with compressed photo badge.
class VerifyPhotoUploadTile extends StatelessWidget {
  const VerifyPhotoUploadTile({
    super.key,
    required this.title,
    required this.subtitle,
    required this.attached,
    required this.onTap,
    this.isLoading = false,
    this.errorText,
  });

  final String title;
  final String subtitle;
  final bool attached;
  final VoidCallback? onTap;
  final bool isLoading;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    final borderColor = errorText != null
        ? ShipperColors.error
        : (attached ? ShipperColors.primary : ShipperColors.borderStrong);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        InkWell(
          onTap: isLoading ? null : onTap,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            constraints: const BoxConstraints(minHeight: 74),
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 14,
              vertical: 12,
            ),
            decoration: BoxDecoration(
              color: attached
                  ? ShipperColors.softBlueBadgeBg
                  : ShipperColors.surface,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: borderColor,
                width: 1.2,
              ),
            ),
            child: Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: ShipperColors.softBlueBadgeBg,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  alignment: AlignmentDirectional.center,
                  child: isLoading
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: ShipperColors.primary,
                          ),
                        )
                      : AppIcon(
                          attached ? AppIconName.check : AppIconName.camera,
                          size: AppIconSize.md,
                          color: ShipperColors.primary,
                        ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: const TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: ShipperColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        subtitle,
                        style: TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          color: attached
                              ? ShipperColors.primary
                              : ShipperColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        if (errorText != null) ...[
          const SizedBox(height: 6),
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 12),
            child: Text(
              errorText!,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12,
                fontWeight: FontWeight.w500,
                color: ShipperColors.error,
              ),
            ),
          ),
        ],
      ],
    );
  }
}
