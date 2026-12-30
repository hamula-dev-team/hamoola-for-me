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

enum _ChangePwdField { current, next, confirm }

/// Screen allowing authenticated Drivers to update their password with Rule 09 validation.
class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.authRepository,
  });

  final LocaleController localeController;
  final DriverSessionController sessionController;
  final DriverAuthRepository? authRepository;

  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final _currentCtrl = TextEditingController();
  final _nextCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();
  final _currentFocus = FocusNode();
  final _nextFocus = FocusNode();
  final _confirmFocus = FocusNode();

  late final DriverAuthRepository _repo =
      widget.authRepository ?? DriverAuthRepository();

  _ChangePwdField? _errorField;
  String? _errorText;
  bool _submitting = false;
  bool _obscureCurrent = true;
  bool _obscureNext = true;
  bool _obscureConfirm = true;

  @override
  void initState() {
    super.initState();
    widget.sessionController.setActiveWork(true);
    _currentFocus.addListener(() => _dismissIfFocused(_ChangePwdField.current));
    _nextFocus.addListener(() => _dismissIfFocused(_ChangePwdField.next));
    _confirmFocus.addListener(() => _dismissIfFocused(_ChangePwdField.confirm));
  }

  void _dismissIfFocused(_ChangePwdField field) {
    if (_errorField == field) {
      setState(() {
        _errorField = null;
        _errorText = null;
      });
    }
  }

  @override
  void dispose() {
    widget.sessionController.setActiveWork(false);
    _currentCtrl.dispose();
    _nextCtrl.dispose();
    _confirmCtrl.dispose();
    _currentFocus.dispose();
    _nextFocus.dispose();
    _confirmFocus.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    FocusManager.instance.primaryFocus?.unfocus();
    final l10n = context.l10n;
    final current = _currentCtrl.text;
    final next = _nextCtrl.text;
    final confirm = _confirmCtrl.text;

    if (current.trim().isEmpty) {
      setState(() {
        _errorField = _ChangePwdField.current;
        _errorText = l10n.errorValidationFieldRequired;
      });
      return;
    }
    final nextError = FormValidators.validateStrongPassword(next);
    if (nextError != null) {
      setState(() {
        _errorField = _ChangePwdField.next;
        _errorText = FormValidators.resolveValidationError(l10n, nextError);
      });
      return;
    }
    final confirmError = FormValidators.validateConfirmPassword(
      password: next,
      confirmPassword: confirm,
    );
    if (confirmError != null) {
      setState(() {
        _errorField = _ChangePwdField.confirm;
        _errorText = FormValidators.resolveValidationError(l10n, confirmError);
      });
      return;
    }

    final token = widget.sessionController.currentTokens?.accessToken;
    if (token == null || token.isEmpty) {
      context.go('/login');
      return;
    }

    setState(() => _submitting = true);
    final res = await _repo.changePassword(
      accessToken: token,
      currentPassword: current,
      newPassword: next,
      confirmNewPassword: confirm,
      languageCode: widget.localeController.locale.languageCode,
      deviceId: widget.sessionController.deviceId,
      refreshToken: widget.sessionController.currentTokens?.refreshToken,
    );
    if (!mounted) return;
    setState(() => _submitting = false);

    if (res is DriverAuthOk<void>) {
      await showDriverSuccessDialog(
        context,
        message: l10n.screenChangePasswordSuccess,
        buttonLabel: l10n.dialogAcknowledgeBtn,
      );
      if (!mounted) return;
      context.pop();
      return;
    }

    final failure = res as DriverAuthFailure<void>;
    if (failure.isNetworkError) {
      await showDriverOfflineDialog(context);
    } else {
      await showDriverSystemErrorDialog(
        context,
        message: failure.message,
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
      appBar: AppBar(title: Text(l10n.screenChangePasswordTitle)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsetsDirectional.all(20),
          children: [
            _PasswordField(
              controller: _currentCtrl,
              focusNode: _currentFocus,
              label: l10n.screenChangePasswordCurrentLabel,
              obscure: _obscureCurrent,
              errorText:
                  _errorField == _ChangePwdField.current ? _errorText : null,
              onToggleObscure: () =>
                  setState(() => _obscureCurrent = !_obscureCurrent),
            ),
            const SizedBox(height: 14),
            _PasswordField(
              controller: _nextCtrl,
              focusNode: _nextFocus,
              label: l10n.screenChangePasswordNewLabel,
              obscure: _obscureNext,
              errorText: _errorField == _ChangePwdField.next ? _errorText : null,
              onToggleObscure: () => setState(() => _obscureNext = !_obscureNext),
            ),
            const SizedBox(height: 14),
            _PasswordField(
              controller: _confirmCtrl,
              focusNode: _confirmFocus,
              label: l10n.screenChangePasswordConfirmLabel,
              obscure: _obscureConfirm,
              errorText:
                  _errorField == _ChangePwdField.confirm ? _errorText : null,
              onToggleObscure: () =>
                  setState(() => _obscureConfirm = !_obscureConfirm),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: _submitting ? null : _submit,
              style: ElevatedButton.styleFrom(
                backgroundColor: DriverColors.primary,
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
                  : Text(l10n.screenChangePasswordSubmitBtn),
            ),
          ],
        ),
      ),
    );
  }
}

class _PasswordField extends StatelessWidget {
  const _PasswordField({
    required this.controller,
    required this.focusNode,
    required this.label,
    required this.obscure,
    required this.onToggleObscure,
    this.errorText,
  });

  final TextEditingController controller;
  final FocusNode focusNode;
  final String label;
  final bool obscure;
  final VoidCallback onToggleObscure;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      focusNode: focusNode,
      obscureText: obscure,
      decoration: InputDecoration(
        labelText: label,
        errorText: errorText,
        suffixIcon: IconButton(
          onPressed: onToggleObscure,
          icon: AppIcon(
            obscure ? AppIconName.eyeOff : AppIconName.eye,
            size: AppIconSize.md,
            color: DriverColors.textSecondary,
          ),
        ),
      ),
    );
  }
}
