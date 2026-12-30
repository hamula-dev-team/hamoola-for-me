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
  final _passwordFieldKey = GlobalKey();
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

  void _scrollToPasswordError() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _passwordFieldKey.currentContext;
      if (ctx == null || !mounted) return;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOut,
        alignment: 0.25,
      );
    });
  }

  Future<void> _submit() async {
    if (_submitting) return;
    FocusManager.instance.primaryFocus?.unfocus();

    final pwdKey = FormValidators.validatePassword(_passwordCtrl.text);
    if (pwdKey != null) {
      setState(() => _errorKey = pwdKey);
      _scrollToPasswordError();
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
          setState(() => _submitting = false);
          await showShipperSuccessDialog(
            context,
            message: context.l10n.screenAccountDeletionSuccess,
            buttonLabel: context.l10n.dialogAcknowledgeBtn,
          );
          if (!mounted) return;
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
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
    final onPrimary = Theme.of(context).colorScheme.onPrimary;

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
            l10n.screenAccountDeletionTitle,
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
                    Container(
                      padding: const EdgeInsetsDirectional.all(14),
                      decoration: BoxDecoration(
                        color: sem.warningBg,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: sem.copper.withValues(alpha: 0.4),
                        ),
                      ),
                      child: Text(
                        l10n.screenAccountDeletionWarning,
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: sem.warning,
                          height: 1.5,
                        ),
                      ),
                    ),
                    const SizedBox(height: 18),
                    Text(
                      l10n.screenAccountDeletionReasonLabel,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: sem.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: _reasonCtrl,
                      maxLines: 3,
                      style: Theme.of(context).textTheme.bodyLarge,
                      decoration: InputDecoration(
                        hintText: l10n.screenAccountDeletionReasonHint,
                        filled: true,
                        fillColor: sem.surface,
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(ShipperRadii.input),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    KeyedSubtree(
                      key: _passwordFieldKey,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            l10n.screenAccountDeletionPasswordLabel,
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: sem.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 8),
                          TextField(
                            controller: _passwordCtrl,
                            focusNode: _passwordFocus,
                            obscureText: _obscurePassword,
                            textDirection: TextDirection.ltr,
                            textAlign:
                                Directionality.of(context) == TextDirection.rtl
                                    ? TextAlign.right
                                    : TextAlign.left,
                            style: Theme.of(context).textTheme.bodyLarge,
                            decoration: InputDecoration(
                              filled: true,
                              fillColor: sem.surface,
                              suffixIcon: IconButton(
                                onPressed: () => setState(
                                  () => _obscurePassword = !_obscurePassword,
                                ),
                                icon: AppIcon(
                                  _obscurePassword
                                      ? AppIconName.eyeOff
                                      : AppIconName.eye,
                                  size: AppIconSize.sm,
                                  color: sem.textSecondary,
                                ),
                              ),
                              enabledBorder: OutlineInputBorder(
                                borderRadius:
                                    BorderRadius.circular(ShipperRadii.input),
                                borderSide: BorderSide(
                                  color: errorText != null
                                      ? errorColor
                                      : sem.borderDefault,
                                ),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius:
                                    BorderRadius.circular(ShipperRadii.input),
                                borderSide: BorderSide(
                                  color: errorText != null
                                      ? errorColor
                                      : sem.primary,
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
                      ),
                    ),
                    const SizedBox(height: 24),
                    SizedBox(
                      height: ShipperSizes.ctaHeight,
                      child: ElevatedButton(
                        onPressed: _submitting ? null : _submit,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: errorColor,
                          foregroundColor: onPrimary,
                          shape: RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.circular(ShipperRadii.button),
                          ),
                        ),
                        child: _submitting
                            ? SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2.2,
                                  color: onPrimary,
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
