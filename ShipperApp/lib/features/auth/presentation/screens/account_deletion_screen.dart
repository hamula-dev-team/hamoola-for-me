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

/// Account deletion request screen enforcing Rule 09 validation and Rule 13 work preservation.
class AccountDeletionScreen extends StatefulWidget {
  const AccountDeletionScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    required this.authRepository,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final AuthRepository authRepository;

  @override
  State<AccountDeletionScreen> createState() => _AccountDeletionScreenState();
}

class _AccountDeletionScreenState extends State<AccountDeletionScreen> {
  final _reasonCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _passwordFocus = FocusNode();

  ValidationErrorKey? _errorKey;
  bool _submitting = false;
  bool _obscurePassword = true;

  @override
  void initState() {
    super.initState();
    widget.sessionController.setActiveWork(true);
    _passwordFocus.addListener(() {
      if (_passwordFocus.hasFocus && _errorKey != null) {
        setState(() => _errorKey = null);
      }
    });
  }

  @override
  void dispose() {
    widget.sessionController.setActiveWork(false);
    _passwordFocus.dispose();
    _reasonCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting) return;
    FocusManager.instance.primaryFocus?.unfocus();

    final pwdKey = FormValidators.validatePassword(_passwordCtrl.text);
    if (pwdKey != null) {
      setState(() => _errorKey = pwdKey);
      return;
    }

    setState(() {
      _errorKey = null;
      _submitting = true;
    });

    try {
      final result = await widget.authRepository.requestAccountDeletion(
        currentPassword: _passwordCtrl.text,
        reason: _reasonCtrl.text.trim().isEmpty ? null : _reasonCtrl.text.trim(),
        languageCode: widget.localeController.locale.languageCode,
      );
      if (!mounted) return;
      switch (result) {
        case Ok<void>():
          ScaffoldMessenger.of(context)
            ..hideCurrentSnackBar()
            ..showSnackBar(
              SnackBar(content: Text(context.l10n.screenAccountDeletionSuccess)),
            );
          widget.sessionController.setPendingDeletionState(true);
          context.go('/pending-deletion');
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
    final errorText =
        FormValidators.resolveValidationError(l10n, _errorKey);

    return PopScope(
      canPop: true,
      child: Scaffold(
        backgroundColor: ShipperColors.background,
        appBar: AppBar(
          backgroundColor: ShipperColors.surface,
          elevation: 0,
          leading: IconButton(
            onPressed: () => context.pop(),
            icon: const AppIcon(
              AppIconName.arrowBack,
              size: AppIconSize.md,
              color: ShipperColors.textPrimary,
              matchTextDirection: true,
            ),
          ),
          title: Text(
            l10n.screenAccountDeletionTitle,
            style: const TextStyle(
              fontWeight: FontWeight.w800,
              color: ShipperColors.textPrimary,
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
                    Container(
                      padding: const EdgeInsetsDirectional.all(14),
                      decoration: BoxDecoration(
                        color: ShipperColors.amberCardBg,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: ShipperColors.secondary.withValues(alpha: 0.4),
                        ),
                      ),
                      child: Text(
                        l10n.screenAccountDeletionWarning,
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: ShipperColors.amberDark,
                          height: 1.5,
                        ),
                      ),
                    ),
                    const SizedBox(height: 18),
                    Text(
                      l10n.screenAccountDeletionReasonLabel,
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: ShipperColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: _reasonCtrl,
                      maxLines: 3,
                      decoration: InputDecoration(
                        hintText: l10n.screenAccountDeletionReasonHint,
                        filled: true,
                        fillColor: ShipperColors.surface,
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(ShipperRadii.input),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      l10n.screenAccountDeletionPasswordLabel,
                      style: const TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: ShipperColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: _passwordCtrl,
                      focusNode: _passwordFocus,
                      obscureText: _obscurePassword,
                      decoration: InputDecoration(
                        filled: true,
                        fillColor: ShipperColors.surface,
                        suffixIcon: IconButton(
                          onPressed: () => setState(
                            () => _obscurePassword = !_obscurePassword,
                          ),
                          icon: AppIcon(
                            _obscurePassword
                                ? AppIconName.eyeOff
                                : AppIconName.eye,
                            size: AppIconSize.sm,
                            color: ShipperColors.textSecondary,
                          ),
                        ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(ShipperRadii.input),
                          borderSide: BorderSide(
                            color: errorText != null
                                ? ShipperColors.error
                                : ShipperColors.borderDefault,
                          ),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(ShipperRadii.input),
                          borderSide: BorderSide(
                            color: errorText != null
                                ? ShipperColors.error
                                : ShipperColors.primary,
                            width: 1.5,
                          ),
                        ),
                      ),
                    ),
                    if (errorText != null) ...[
                      const SizedBox(height: 6),
                      Text(
                        errorText,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: ShipperColors.error,
                        ),
                      ),
                    ],
                    const SizedBox(height: 24),
                    SizedBox(
                      height: ShipperSizes.ctaHeight,
                      child: ElevatedButton(
                        onPressed: _submitting ? null : _submit,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: ShipperColors.error,
                          foregroundColor: Colors.white,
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
                            : Text(l10n.screenAccountDeletionSubmitBtn),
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
