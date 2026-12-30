import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Standalone gate shown when the user's account is in PENDING_DELETION state.
class PendingDeletionScreen extends StatefulWidget {
  const PendingDeletionScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    required this.authRepository,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final AuthRepository authRepository;

  @override
  State<PendingDeletionScreen> createState() => _PendingDeletionScreenState();
}

class _PendingDeletionScreenState extends State<PendingDeletionScreen> {
  bool _isCancelling = false;

  Future<void> _cancelDeletion() async {
    if (_isCancelling) return;
    setState(() => _isCancelling = true);
    widget.sessionController.setActiveWork(true);
    try {
      final result = await widget.authRepository.cancelAccountDeletion(
        languageCode: widget.localeController.locale.languageCode,
      );
      if (!mounted) return;
      switch (result) {
        case Ok<void>():
          widget.sessionController.setPendingDeletionState(false);
          await widget.sessionController.syncCurrentUserProfile();
          if (!mounted) return;
          context.go('/home');
        case final Failure<void> failure:
          if (failure.isNetworkError) {
            await showShipperOfflineDialog(context);
          } else {
            await showShipperSystemErrorDialog(
              context,
              message: resolveAuthFailureMessage(context.l10n, failure),
            );
          }
      }
    } finally {
      widget.sessionController.setActiveWork(false);
      if (mounted) {
        setState(() => _isCancelling = false);
      }
    }
  }

  Future<void> _signOut() async {
    if (_isCancelling) return;
    await widget.sessionController.signOut();
    if (!mounted) return;
    context.go('/login');
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final onPrimary = Theme.of(context).colorScheme.onPrimary;

    return PopScope(
      canPop: true,
      child: Scaffold(
        backgroundColor: sem.canvas,
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 20,
              vertical: 16,
            ),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(
                  maxWidth: ShipperSizes.maxContentWidth,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    AuthHeaderRow(
                      brandName: l10n.appBrandName,
                      onToggleLocale: widget.localeController.toggleLocale,
                    ),
                    const SizedBox(height: 32),
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: Container(
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 14,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: sem.warningBg,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          l10n.screenPendingDeletionBadge,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: sem.warning,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      l10n.screenPendingDeletionTitle,
                      style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                            fontWeight: FontWeight.w800,
                            color: sem.textPrimary,
                          ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      l10n.screenPendingDeletionSubtitle,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: sem.textSecondary,
                            height: 1.5,
                          ),
                    ),
                    const SizedBox(height: 28),
                    SizedBox(
                      height: ShipperSizes.ctaHeight,
                      child: ElevatedButton.icon(
                        onPressed: _isCancelling ? null : _cancelDeletion,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: sem.primary,
                          foregroundColor: onPrimary,
                          shape: RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.circular(ShipperRadii.button),
                          ),
                        ),
                        icon: _isCancelling
                            ? SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: onPrimary,
                                ),
                              )
                            : AppIcon(
                                AppIconName.check,
                                size: AppIconSize.sm,
                                color: onPrimary,
                              ),
                        label: Text(l10n.screenPendingDeletionCancelBtn),
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      height: ShipperSizes.ctaHeight,
                      child: OutlinedButton.icon(
                        onPressed: _isCancelling ? null : _signOut,
                        style: OutlinedButton.styleFrom(
                          foregroundColor: sem.textPrimary,
                          side: BorderSide(
                            color: sem.borderDefault,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.circular(ShipperRadii.button),
                          ),
                        ),
                        icon: AppIcon(
                          AppIconName.logOut,
                          size: AppIconSize.sm,
                          color: sem.textPrimary,
                          matchTextDirection: true,
                        ),
                        label: Text(l10n.screenPendingDeletionSignOutBtn),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
