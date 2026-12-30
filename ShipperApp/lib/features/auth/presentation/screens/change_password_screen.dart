import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/core/validation/form_validators.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

enum _ChangePwdField { currentPwd, newPwd, confirmPwd }

/// Authenticated Change Password screen enforcing Rule 09 sequential validation and Rule 13 work scope.
class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    required this.authRepository,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final AuthRepository authRepository;

  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final Map<_ChangePwdField, GlobalKey> _fieldKeys = {
    for (final field in _ChangePwdField.values) field: GlobalKey(),
  };

  final _currentCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();

  final _currentFocus = FocusNode();
  final _newFocus = FocusNode();
  final _confirmFocus = FocusNode();

  _ChangePwdField? _errorField;
  ValidationErrorKey? _errorKey;
  bool _submitting = false;
  bool _obscureCurrent = true;
  bool _obscureNew = true;
  bool _obscureConfirm = true;

  @override
  void initState() {
    super.initState();
    widget.sessionController.setActiveWork(true);
    _currentFocus.addListener(_onFocusChange);
    _newFocus.addListener(_onFocusChange);
    _confirmFocus.addListener(_onFocusChange);
  }

  void _onFocusChange() {
    if (_currentFocus.hasFocus || _newFocus.hasFocus || _confirmFocus.hasFocus) {
      if (_errorField != null || _errorKey != null) {
        setState(() {
          _errorField = null;
          _errorKey = null;
        });
      }
    }
  }

  @override
  void dispose() {
    widget.sessionController.setActiveWork(false);
    _currentFocus.dispose();
    _newFocus.dispose();
    _confirmFocus.dispose();
    _currentCtrl.dispose();
    _newCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  void _scrollToActiveErrorField(_ChangePwdField field) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final fieldContext = _fieldKeys[field]?.currentContext;
      if (fieldContext == null || !mounted) return;
      Scrollable.ensureVisible(
        fieldContext,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOut,
        alignment: 0.25,
      );
    });
  }

  Future<void> _submit() async {
    if (_submitting) return;
    FocusManager.instance.primaryFocus?.unfocus();

    final checks = <(_ChangePwdField, ValidationErrorKey?)>[
      (_ChangePwdField.currentPwd, FormValidators.validatePassword(_currentCtrl.text)),
      (
        _ChangePwdField.newPwd,
        FormValidators.validateStrongPassword(_newCtrl.text),
      ),
      (
        _ChangePwdField.confirmPwd,
        FormValidators.validateConfirmPassword(
          password: _newCtrl.text,
          confirmPassword: _confirmCtrl.text,
        ),
      ),
    ];

    for (final (field, key) in checks) {
      if (key != null) {
        setState(() {
          _errorField = field;
          _errorKey = key;
        });
        _scrollToActiveErrorField(field);
        return;
      }
    }

    setState(() {
      _errorField = null;
      _errorKey = null;
      _submitting = true;
    });

    try {
      final result = await widget.authRepository.changePassword(
        currentPassword: _currentCtrl.text,
        newPassword: _newCtrl.text,
        confirmNewPassword: _confirmCtrl.text,
        languageCode: widget.localeController.locale.languageCode,
      );
      if (!mounted) return;
      switch (result) {
        case Ok<void>():
          setState(() => _submitting = false);
          await showShipperSuccessDialog(
            context,
            message: context.l10n.screenChangePasswordSuccess,
            buttonLabel: context.l10n.dialogAcknowledgeBtn,
          );
          if (!mounted) return;
          if (context.canPop()) {
            context.pop();
          } else {
            context.go('/home');
          }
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
      if (mounted) {
        setState(() => _submitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final errorMessage = FormValidators.resolveValidationError(l10n, _errorKey);
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;

    return PopScope(
      canPop: true,
      child: Scaffold(
        backgroundColor: sem.canvas,
        appBar: AppBar(
          backgroundColor: sem.surface,
          elevation: 0,
          leading: IconButton(
            onPressed: () {
              if (context.canPop()) {
                context.pop();
              } else {
                context.go('/home');
              }
            },
            icon: AppIcon(
              AppIconName.arrowBack,
              size: AppIconSize.md,
              color: sem.textPrimary,
              matchTextDirection: true,
            ),
          ),
          title: Text(
            l10n.screenChangePasswordTitle,
            style: TextStyle(
              fontWeight: FontWeight.w800,
              color: sem.textPrimary,
            ),
          ),
        ),
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.all(20),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(
                  maxWidth: ShipperSizes.maxContentWidth,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      l10n.screenChangePasswordSubtitle,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: sem.textSecondary,
                          ),
                    ),
                    const SizedBox(height: 20),
                    _buildPasswordField(
                      fieldKey: _fieldKeys[_ChangePwdField.currentPwd]!,
                      label: l10n.screenChangePasswordCurrentLabel,
                      controller: _currentCtrl,
                      focusNode: _currentFocus,
                      obscure: _obscureCurrent,
                      onToggleObscure: () =>
                          setState(() => _obscureCurrent = !_obscureCurrent),
                      errorText:
                          _errorField == _ChangePwdField.currentPwd ? errorMessage : null,
                    ),
                    const SizedBox(height: 16),
                    _buildPasswordField(
                      fieldKey: _fieldKeys[_ChangePwdField.newPwd]!,
                      label: l10n.screenChangePasswordNewLabel,
                      controller: _newCtrl,
                      focusNode: _newFocus,
                      obscure: _obscureNew,
                      onToggleObscure: () =>
                          setState(() => _obscureNew = !_obscureNew),
                      errorText:
                          _errorField == _ChangePwdField.newPwd ? errorMessage : null,
                    ),
                    const SizedBox(height: 16),
                    _buildPasswordField(
                      fieldKey: _fieldKeys[_ChangePwdField.confirmPwd]!,
                      label: l10n.screenChangePasswordConfirmLabel,
                      controller: _confirmCtrl,
                      focusNode: _confirmFocus,
                      obscure: _obscureConfirm,
                      onToggleObscure: () =>
                          setState(() => _obscureConfirm = !_obscureConfirm),
                      errorText:
                          _errorField == _ChangePwdField.confirmPwd ? errorMessage : null,
                    ),
                    const SizedBox(height: 24),
                    SizedBox(
                      height: ShipperSizes.ctaHeight,
                      child: ElevatedButton(
                        onPressed: _submitting ? null : _submit,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: sem.primary,
                          foregroundColor: Theme.of(context).colorScheme.onPrimary,
                          shape: RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.circular(ShipperRadii.button),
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

  Widget _buildPasswordField({
    required GlobalKey fieldKey,
    required String label,
    required TextEditingController controller,
    required FocusNode focusNode,
    required bool obscure,
    required VoidCallback onToggleObscure,
    required String? errorText,
  }) {
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;

    return Column(
      key: fieldKey,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          label,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: sem.textPrimary,
          ),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: controller,
          focusNode: focusNode,
          obscureText: obscure,
          textDirection: TextDirection.ltr,
          textAlign: Directionality.of(context) == TextDirection.rtl
              ? TextAlign.right
              : TextAlign.left,
          style: Theme.of(context).textTheme.bodyLarge,
          decoration: InputDecoration(
            filled: true,
            fillColor: sem.surface,
            contentPadding: const EdgeInsetsDirectional.symmetric(
              horizontal: 14,
              vertical: 14,
            ),
            suffixIcon: IconButton(
              onPressed: onToggleObscure,
              icon: AppIcon(
                obscure ? AppIconName.eye : AppIconName.eyeOff,
                size: AppIconSize.sm,
                color: sem.textSecondary,
              ),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(ShipperRadii.input),
              borderSide: BorderSide(
                color: errorText != null ? errorColor : sem.borderDefault,
              ),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(ShipperRadii.input),
              borderSide: BorderSide(
                color: errorText != null ? errorColor : sem.primary,
                width: 1.5,
              ),
            ),
          ),
        ),
        if (errorText != null) ...[
          const SizedBox(height: 6),
          Text(
            errorText,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: sem.danger,
            ),
          ),
        ],
      ],
    );
  }
}
