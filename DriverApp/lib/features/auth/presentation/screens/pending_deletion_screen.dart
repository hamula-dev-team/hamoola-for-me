import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';

/// Blocking screen displayed when a driver's account is in PENDING_DELETION state.
class PendingDeletionScreen extends StatefulWidget {
  const PendingDeletionScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.authRepository,
  });

  final LocaleController localeController;
  final DriverSessionController sessionController;
  final DriverAuthRepository? authRepository;

  @override
  State<PendingDeletionScreen> createState() => _PendingDeletionScreenState();
}

class _PendingDeletionScreenState extends State<PendingDeletionScreen> {
  late final DriverAuthRepository _repo =
      widget.authRepository ?? DriverAuthRepository();
  bool _submitting = false;

  Future<void> _handleCancelDeletion() async {
    if (_submitting) return;
    final token = widget.sessionController.currentTokens?.accessToken;
    if (token == null || token.isEmpty) {
      await widget.sessionController.signOut();
      if (!mounted) return;
      context.go('/login');
      return;
    }

    setState(() => _submitting = true);
    widget.sessionController.setActiveWork(true);
    try {
      final res = await _repo.cancelAccountDeletion(
        accessToken: token,
        languageCode: widget.localeController.locale.languageCode,
        deviceId: widget.sessionController.deviceId,
      );
      if (!mounted) return;

      if (res is DriverAuthOk<void>) {
        widget.sessionController.clearPendingDeletion();
        await widget.sessionController.syncCurrentUserProfile();
        if (!mounted) return;
        await showDriverSuccessDialog(
          context,
          message: context.l10n.screenPendingDeletionCancelSuccess,
          buttonLabel: context.l10n.dialogAcknowledgeBtn,
        );
        if (!mounted) return;
        context.go('/home');
        return;
      }

      final failure = res as DriverAuthFailure<void>;
      if (failure.isNetworkError) {
        await showDriverOfflineDialog(context);
      } else {
        await showDriverSystemErrorDialog(
          context,
          message: failure.message.trim().isNotEmpty
              ? failure.message
              : context.l10n.errorUnknown,
        );
      }
    } finally {
      widget.sessionController.setActiveWork(false);
      if (mounted) {
        setState(() => _submitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
    return Scaffold(
      backgroundColor: sem.canvas,
      appBar: AppBar(
        title: Text(l10n.screenPendingDeletionTitle),
        automaticallyImplyLeading: false,
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: AppIcon(
                  AppIconName.shieldAlert,
                  size: AppIconSize.lg,
                  color: sem.primary,
                ),
              ),
              const SizedBox(height: 20),
              Text(
                l10n.screenPendingDeletionHeading,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: sem.textPrimary,
                    ),
              ),
              const SizedBox(height: 12),
              Text(
                l10n.screenPendingDeletionBody,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: sem.textSecondary,
                      height: 1.5,
                    ),
              ),
              const SizedBox(height: 28),
              ElevatedButton(
                onPressed: _submitting ? null : _handleCancelDeletion,
                style: ElevatedButton.styleFrom(
                  backgroundColor: sem.primary,
                  foregroundColor: Colors.white,
                  minimumSize: const Size.fromHeight(48),
                ),
                child: _submitting
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : Text(l10n.screenPendingDeletionCancelBtn),
              ),
              const SizedBox(height: 12),
              OutlinedButton(
                onPressed: _submitting
                    ? null
                    : () async {
                        await widget.sessionController.signOut();
                        if (!context.mounted) return;
                        context.go('/login');
                      },
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                ),
                child: Text(l10n.screenPendingDeletionSignOutBtn),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
