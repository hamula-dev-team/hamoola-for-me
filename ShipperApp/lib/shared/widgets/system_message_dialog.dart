import 'package:material_ui/material_ui.dart';
import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

bool _isShipperSystemDialogOpen = false;
bool _isShipperDialogSuppressed = false;

/// Suppresses Rule 17 error/offline/data-fetch dialogs while re-auth or security block is active.
void setShipperSystemDialogSuppressed(bool suppressed) {
  _isShipperDialogSuppressed = suppressed;
}

/// Returns whether Rule 17 system dialogs are currently suppressed.
bool get isShipperSystemDialogSuppressed => _isShipperDialogSuppressed;

/// Rule 17 centered modal dialog for genuine offline blocking events on user actions.
Future<void> showShipperOfflineDialog(BuildContext context) {
  if (_isShipperDialogSuppressed) return Future<void>.value();
  final l10n = context.l10n;
  return _showCenteredRule20Dialog(
    context: context,
    icon: AppIconName.wifiOff,
    message: l10n.dialogOfflineMessage,
    acknowledgeLabel: l10n.dialogRetryBtn,
  );
}

/// Rule 17 centered modal dialog for initial data-fetch failures on screen open.
Future<void> showShipperDataFetchErrorDialog(BuildContext context) {
  if (_isShipperDialogSuppressed) return Future<void>.value();
  final l10n = context.l10n;
  return _showCenteredRule20Dialog(
    context: context,
    icon: AppIconName.wifiOff,
    message: l10n.dialogDataFetchErrorMessage,
    acknowledgeLabel: l10n.dialogRetryBtn,
  );
}

/// Rule 20 centered modal dialog for server/network failures.
Future<void> showShipperSystemErrorDialog(
  BuildContext context, {
  required String message,
}) {
  if (_isShipperDialogSuppressed) return Future<void>.value();
  final l10n = context.l10n;
  return _showCenteredRule20Dialog(
    context: context,
    icon: AppIconName.shieldAlert,
    message: message,
    acknowledgeLabel: l10n.dialogAcknowledgeBtn,
  );
}

/// Rule 17 centered modal dialog for neutral/informational system notices.
Future<void> showShipperInfoDialog(
  BuildContext context, {
  required String message,
}) {
  final l10n = context.l10n;
  return _showCenteredRule20Dialog(
    context: context,
    icon: AppIconName.bell,
    message: message,
    acknowledgeLabel: l10n.dialogAcknowledgeBtn,
  );
}

/// Rule 20 centered modal dialog for verification submission / update success.
Future<void> showShipperSuccessDialog(
  BuildContext context, {
  required String message,
  required String buttonLabel,
  VoidCallback? onPressed,
}) {
  final sem = Theme.of(context).extension<HamoulaSemanticTheme>();
  return _showCenteredRule20Dialog(
    context: context,
    icon: AppIconName.shieldCheck,
    message: message,
    acknowledgeLabel: buttonLabel,
    iconColorOverride: sem?.success ?? ShipperColors.success,
    iconBgOverride: sem?.successBg ?? ShipperColors.success.withValues(alpha: 0.12),
    onPressed: onPressed,
  );
}

/// Centered modal dialog confirming sign-out with Back and Confirm actions.
Future<bool> showShipperSignOutConfirmDialog(BuildContext context) async {
  if (_isShipperSystemDialogOpen || !context.mounted) return false;
  _isShipperSystemDialogOpen = true;
  final l10n = context.l10n;
  final reduceMotion = MediaQuery.disableAnimationsOf(context);
  final sem = Theme.of(context).extension<HamoulaSemanticTheme>();
  final surfaceColor = sem?.surface ?? ShipperColors.surface;
  final fgColor = sem?.textPrimary ?? ShipperColors.textPrimary;
  final errorColor = Theme.of(context).colorScheme.error;

  try {
    final confirmed = await showGeneralDialog<bool>(
      context: context,
      barrierDismissible: true,
      barrierLabel: l10n.dialogSignOutBackBtn,
      barrierColor: Colors.black54,
      transitionDuration: reduceMotion
          ? const Duration(milliseconds: 90)
          : const Duration(milliseconds: 180),
      pageBuilder: (dialogCtx, _, _) {
        return SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 360),
              child: Material(
                color: surfaceColor,
                borderRadius: BorderRadius.circular(ShipperRadii.modal),
                elevation: 6,
                child: Padding(
                  padding: const EdgeInsetsDirectional.fromSTEB(24, 24, 24, 20),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Center(
                        child: Container(
                          width: 52,
                          height: 52,
                          decoration: BoxDecoration(
                            color: errorColor.withValues(alpha: 0.12),
                            shape: BoxShape.circle,
                          ),
                          alignment: AlignmentDirectional.center,
                          child: AppIcon(
                            AppIconName.logOut,
                            size: AppIconSize.lg,
                            color: errorColor,
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        l10n.dialogSignOutConfirmTitle,
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 15.5,
                          fontWeight: FontWeight.w600,
                          color: fgColor,
                          height: 1.45,
                        ),
                      ),
                      const SizedBox(height: 20),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () =>
                                  Navigator.of(dialogCtx).pop(false),
                              style: OutlinedButton.styleFrom(
                                minimumSize: const Size(0, 48),
                              ),
                              child: Text(l10n.dialogSignOutBackBtn),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () =>
                                  Navigator.of(dialogCtx).pop(true),
                              style: ElevatedButton.styleFrom(
                                minimumSize: const Size(0, 48),
                                backgroundColor: errorColor,
                                foregroundColor: Colors.white,
                                elevation: 0,
                              ),
                              child: Text(l10n.dialogSignOutConfirmBtn),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
      transitionBuilder: (ctx, anim, _, child) {
        final fade = FadeTransition(opacity: anim, child: child);
        if (reduceMotion) return fade;
        return ScaleTransition(
          scale: Tween<double>(begin: 0.94, end: 1.0).animate(
            CurvedAnimation(parent: anim, curve: Curves.easeOutCubic),
          ),
          child: fade,
        );
      },
    );
    return confirmed == true;
  } finally {
    _isShipperSystemDialogOpen = false;
  }
}

Future<void> _showCenteredRule20Dialog({
  required BuildContext context,
  required AppIconName icon,
  required String message,
  required String acknowledgeLabel,
  Color? iconColorOverride,
  Color? iconBgOverride,
  VoidCallback? onPressed,
}) async {
  if (_isShipperSystemDialogOpen || !context.mounted) return;
  _isShipperSystemDialogOpen = true;
  final reduceMotion = MediaQuery.disableAnimationsOf(context);
  final sem = Theme.of(context).extension<HamoulaSemanticTheme>();
  final surfaceColor = sem?.surface ?? ShipperColors.surface;
  final fgColor = sem?.textPrimary ?? ShipperColors.textPrimary;
  final primaryColor = sem?.primary ?? ShipperColors.primary;
  final iconColor = iconColorOverride ?? primaryColor;
  final iconBg = iconBgOverride ?? sem?.infoBg ?? ShipperColors.softBlueBadgeBg;

  try {
    await showGeneralDialog<void>(
      context: context,
      barrierDismissible: true,
      barrierLabel: acknowledgeLabel,
      barrierColor: Colors.black54,
      transitionDuration: reduceMotion
          ? const Duration(milliseconds: 90)
          : const Duration(milliseconds: 180),
      pageBuilder: (dialogCtx, _, _) {
        return SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 360),
              child: Material(
                color: surfaceColor,
                borderRadius: BorderRadius.circular(ShipperRadii.modal),
                elevation: 6,
                child: Padding(
                  padding: const EdgeInsetsDirectional.fromSTEB(24, 24, 24, 20),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Center(
                        child: Container(
                          width: 52,
                          height: 52,
                          decoration: BoxDecoration(
                            color: iconBg,
                            shape: BoxShape.circle,
                          ),
                          alignment: AlignmentDirectional.center,
                          child: AppIcon(
                            icon,
                            size: AppIconSize.lg,
                            color: iconColor,
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        message,
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 15.5,
                          fontWeight: FontWeight.w600,
                          color: fgColor,
                          height: 1.45,
                        ),
                      ),
                      const SizedBox(height: 20),
                      ElevatedButton(
                        onPressed: () {
                          Navigator.of(dialogCtx).pop();
                          onPressed?.call();
                        },
                        style: ElevatedButton.styleFrom(
                          minimumSize: const Size(double.infinity, 48),
                          backgroundColor: primaryColor,
                          foregroundColor: Colors.white,
                          elevation: 0,
                        ),
                        child: Text(acknowledgeLabel),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
      transitionBuilder: (ctx, anim, _, child) {
        final fade = FadeTransition(opacity: anim, child: child);
        if (reduceMotion) return fade;
        return ScaleTransition(
          scale: Tween<double>(begin: 0.94, end: 1.0).animate(
            CurvedAnimation(parent: anim, curve: Curves.easeOutCubic),
          ),
          child: fade,
        );
      },
    );
  } finally {
    _isShipperSystemDialogOpen = false;
  }
}
