import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/core/validation/form_validators.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';

/// Account deletion request screen for DriverApp.
class AccountDeletionScreen extends StatefulWidget {
  const AccountDeletionScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.authRepository,
  });

  final LocaleController localeController;
  final DriverSessionController sessionController;
  final DriverAuthRepository? authRepository;

  @override
  State<AccountDeletionScreen> createState() => _AccountDeletionScreenState();
}

class _AccountDeletionScreenState extends State<AccountDeletionScreen> {
  final _reasonCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _passwordFocus = FocusNode();

  late final DriverAuthRepository _repo =
      widget.authRepository ?? DriverAuthRepository();

  String? _passwordError;
  bool _obscurePassword = true;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    widget.sessionController.setActiveWork(true);
    _passwordFocus.addListener(() {
      if (_passwordFocus.hasFocus && _passwordError != null) {
        setState(() => _passwordError = null);
      }
    });
  }

  @override
  void dispose() {
    widget.sessionController.setActiveWork(false);
    _reasonCtrl.dispose();
    _passwordCtrl.dispose();
    _passwordFocus.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    FocusManager.instance.primaryFocus?.unfocus();
    final l10n = context.l10n;
    final pwdKey = FormValidators.validatePassword(_passwordCtrl.text);
    if (pwdKey != null) {
      setState(
        () => _passwordError = FormValidators.resolveValidationError(
          l10n,
          pwdKey,
        ),
      );
      return;
    }

    final token = widget.sessionController.currentTokens?.accessToken;
    if (token == null || token.isEmpty) {
      await widget.sessionController.signOut();
      if (!mounted) return;
      context.go('/login');
      return;
    }

    setState(() => _submitting = true);
    final res = await _repo.requestAccountDeletion(
      accessToken: token,
      currentPassword: _passwordCtrl.text,
      reason: _reasonCtrl.text.trim().isEmpty ? null : _reasonCtrl.text.trim(),
      languageCode: widget.localeController.locale.languageCode,
      deviceId: widget.sessionController.deviceId,
      refreshToken: widget.sessionController.currentTokens?.refreshToken,
    );
    if (!mounted) return;
    setState(() => _submitting = false);

    if (res is DriverAuthOk<void>) {
      widget.sessionController.markPendingDeletion();
      await showDriverSuccessDialog(
        context,
        message: l10n.screenAccountDeletionSuccess,
        buttonLabel: l10n.dialogAcknowledgeBtn,
      );
      if (!mounted) return;
      context.go('/account/pending-deletion');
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
            : l10n.errorUnknown,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
    return Scaffold(
      backgroundColor: sem.canvas,
      appBar: AppBar(title: Text(l10n.screenAccountDeletionTitle)),
      body: SafeArea(
        child: ListView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsetsDirectional.all(20),
          children: [
            Container(
              padding: const EdgeInsetsDirectional.all(14),
              decoration: BoxDecoration(
                color: sem.dangerBg,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: sem.danger.withValues(alpha: 0.35),
                  width: 1.2,
                ),
              ),
              child: Text(
                l10n.screenAccountDeletionWarning,
                style: TextStyle(
                  fontFamily: DriverTheme.fontFamily,
                  fontSize: 13.5,
                  color: sem.danger,
                  height: 1.5,
                ),
              ),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _reasonCtrl,
              maxLines: 3,
              decoration: InputDecoration(
                labelText: l10n.screenAccountDeletionReasonLabel,
                hintText: l10n.screenAccountDeletionReasonHint,
              ),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: _passwordCtrl,
              focusNode: _passwordFocus,
              obscureText: _obscurePassword,
              decoration: InputDecoration(
                labelText: l10n.screenAccountDeletionPasswordLabel,
                errorText: _passwordError,
                suffixIcon: IconButton(
                  onPressed: () =>
                      setState(() => _obscurePassword = !_obscurePassword),
                  icon: AppIcon(
                    _obscurePassword ? AppIconName.eyeOff : AppIconName.eye,
                    size: AppIconSize.md,
                    color: DriverColors.textSecondary,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: _submitting ? null : _submit,
              style: ElevatedButton.styleFrom(
                backgroundColor: DriverColors.error,
                foregroundColor: Colors.white,
                minimumSize: const Size(double.infinity, DriverSizes.ctaHeight),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(DriverRadii.button),
                ),
              ),
              child: _submitting
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.2,
                        color: Colors.white,
                      ),
                    )
                  : Text(l10n.screenAccountDeletionSubmitBtn),
            ),
          ],
        ),
      ),
    );
  }
}
