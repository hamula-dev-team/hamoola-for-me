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
import 'package:shipper_app/features/auth/domain/set_password_args.dart';
import 'package:shipper_app/features/auth/presentation/controllers/set_password_controller.dart';
import 'package:shipper_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:shipper_app/features/auth/presentation/widgets/support_section.dart';

/// Screen for setting a new password during account creation or password reset.
class SetPasswordScreen extends StatefulWidget {
  const SetPasswordScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    required this.authRepository,
    required this.args,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final AuthRepository authRepository;
  final SetPasswordArgs args;

  @override
  State<SetPasswordScreen> createState() => _SetPasswordScreenState();
}

class _SetPasswordScreenState extends State<SetPasswordScreen> {
  final Map<SetPasswordField, GlobalKey> _fieldKeys = {
    for (final field in SetPasswordField.values) field: GlobalKey(),
  };

  late final SetPasswordController _controller;
  bool _isSubmitting = false;

  @override
  void initState() {
    super.initState();
    _controller = SetPasswordController(
      minLength: widget.args.passwordMinLength,
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _scrollToActiveErrorField(SetPasswordField field) {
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

  Future<void> _handleSubmit() async {
    if (_isSubmitting) return;
    FocusManager.instance.primaryFocus?.unfocus();

    final isValid = _controller.submit();
    final errorField = _controller.activeErrorField;
    if (!isValid && errorField != null) {
      _scrollToActiveErrorField(errorField);
      return;
    }

    if (!isValid || !mounted) return;
    setState(() => _isSubmitting = true);

    try {
      final lang = widget.localeController.locale.languageCode;
      final password = _controller.passwordController.text;
      final confirmPassword = _controller.confirmPasswordController.text;

      if (widget.args.purpose == PasswordPurpose.createAccount) {
        final result = await widget.authRepository.setPassword(
          setupToken: widget.args.setupToken,
          password: password,
          confirmPassword: confirmPassword,
          languageCode: lang,
          deviceId: widget.sessionController.deviceId,
        );
        if (!mounted) return;

        switch (result) {
          case final Failure failure:
            ScaffoldMessenger.of(context)
              ..hideCurrentSnackBar()
              ..showSnackBar(
                SnackBar(
                  backgroundColor: ShipperColors.error,
                  content: Text(resolveAuthFailureMessage(context.l10n, failure)),
                ),
              );
            return;
          case Ok(value: final envelope):
            await widget.sessionController.applyAuthenticatedEnvelope(envelope);
            if (!mounted) return;
            context.go('/home');
            return;
        }
      }

      final resetResult = await widget.authRepository.resetForgotPassword(
        setupToken: widget.args.setupToken,
        password: password,
        confirmPassword: confirmPassword,
        languageCode: lang,
      );
      if (!mounted) return;

      switch (resetResult) {
        case Failure<void>():
          ScaffoldMessenger.of(context)
            ..hideCurrentSnackBar()
            ..showSnackBar(
              SnackBar(
                backgroundColor: ShipperColors.error,
                content: Text(
                  resolveAuthFailureMessage(context.l10n, resetResult),
                ),
              ),
            );
          return;
        case Ok<void>():
          await widget.sessionController
              .rememberFormattedPhone(widget.args.formattedPhone);
          if (!mounted) return;
          ScaffoldMessenger.of(context)
            ..hideCurrentSnackBar()
            ..showSnackBar(
              SnackBar(
                backgroundColor: ShipperColors.success,
                content: Text(context.l10n.screenSetPasswordResetSuccess),
              ),
            );
          context.go('/login');
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isCreateAccount =
        widget.args.purpose == PasswordPurpose.createAccount;

    final headingText = isCreateAccount
        ? l10n.screenSetPasswordCreateHeading
        : l10n.screenSetPasswordResetHeading;
    final subtitleText = isCreateAccount
        ? l10n.screenSetPasswordCreateSubtitle
        : l10n.screenSetPasswordResetSubtitle;
    final ctaText = isCreateAccount
        ? l10n.screenSetPasswordCreateCta
        : l10n.screenSetPasswordResetCta;

    return Scaffold(
      backgroundColor: ShipperColors.background,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final horizontalPadding = constraints.maxWidth < 360 ? 16.0 : 20.0;

            return SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: EdgeInsetsDirectional.fromSTEB(
                horizontalPadding,
                16,
                horizontalPadding,
                24 + MediaQuery.viewInsetsOf(context).bottom,
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(
                    maxWidth: ShipperSizes.maxContentWidth,
                  ),
                  child: ListenableBuilder(
                    listenable: _controller,
                    builder: (context, _) {
                      final passwordError =
                          FormValidators.resolveValidationError(
                        l10n,
                        _controller.errorKeyFor(SetPasswordField.password),
                        passwordMinLength: _controller.minLength,
                      );
                      final confirmError =
                          FormValidators.resolveValidationError(
                        l10n,
                        _controller
                            .errorKeyFor(SetPasswordField.confirmPassword),
                        passwordMinLength: _controller.minLength,
                      );

                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          AuthHeaderRow(
                            brandName: l10n.appBrandName,
                            onToggleLocale:
                                widget.localeController.toggleLocale,
                          ),
                          const SizedBox(height: 28),
                          Center(
                            child: Container(
                              width: 64,
                              height: 64,
                              decoration: const BoxDecoration(
                                color: ShipperColors.softBlueBadgeBg,
                                shape: BoxShape.circle,
                              ),
                              alignment: AlignmentDirectional.center,
                              child: const AppIcon(
                                AppIconName.lockShield,
                                size: AppIconSize.xl,
                                color: ShipperColors.primary,
                              ),
                            ),
                          ),
                          const SizedBox(height: 20),
                          Text(
                            headingText,
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.headlineSmall,
                          ),
                          const SizedBox(height: 6),
                          Text(
                            subtitleText,
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          const SizedBox(height: 28),
                          _PasswordField(
                            fieldKey: _fieldKeys[SetPasswordField.password]!,
                            controller: _controller.passwordController,
                            focusNode: _controller.passwordFocusNode,
                            labelText: l10n.screenSetPasswordLabel,
                            hintText: l10n.screenSetPasswordHint,
                            errorText: passwordError,
                            obscureText: _controller.obscurePassword,
                            textInputAction: TextInputAction.next,
                            showSemanticsLabel:
                                l10n.screenLoginPasswordShowSemantics,
                            hideSemanticsLabel:
                                l10n.screenLoginPasswordHideSemantics,
                            onTap: () => _controller
                                .clearErrorIfField(SetPasswordField.password),
                            onToggleVisibility:
                                _controller.togglePasswordVisibility,
                          ),
                          const SizedBox(height: 14),
                          _PasswordField(
                            fieldKey:
                                _fieldKeys[SetPasswordField.confirmPassword]!,
                            controller: _controller.confirmPasswordController,
                            focusNode: _controller.confirmPasswordFocusNode,
                            labelText: l10n.screenSetPasswordConfirmLabel,
                            hintText: l10n.screenSetPasswordConfirmHint,
                            errorText: confirmError,
                            obscureText: _controller.obscureConfirmPassword,
                            textInputAction: TextInputAction.done,
                            showSemanticsLabel:
                                l10n.screenLoginPasswordShowSemantics,
                            hideSemanticsLabel:
                                l10n.screenLoginPasswordHideSemantics,
                            onTap: () => _controller.clearErrorIfField(
                              SetPasswordField.confirmPassword,
                            ),
                            onToggleVisibility:
                                _controller.toggleConfirmPasswordVisibility,
                            onSubmitted: (_) => _handleSubmit(),
                          ),
                          const SizedBox(height: 10),
                          Text(
                            l10n.screenSetPasswordHelper,
                            textAlign: TextAlign.start,
                            style: const TextStyle(
                              fontFamily: ShipperTheme.fontFamily,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w500,
                              color: ShipperColors.textSecondary,
                            ),
                          ),
                          const SizedBox(height: 24),
                          ElevatedButton(
                            onPressed: _isSubmitting ? null : _handleSubmit,
                            child: _isSubmitting
                                ? const SizedBox(
                                    width: 22,
                                    height: 22,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2.2,
                                      color: Colors.white,
                                    ),
                                  )
                                : Text(ctaText),
                          ),
                          const SizedBox(height: 28),
                          const SupportSection(),
                        ],
                      );
                    },
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class _PasswordField extends StatelessWidget {
  const _PasswordField({
    required this.fieldKey,
    required this.controller,
    required this.focusNode,
    required this.labelText,
    required this.hintText,
    required this.obscureText,
    required this.textInputAction,
    required this.showSemanticsLabel,
    required this.hideSemanticsLabel,
    required this.onTap,
    required this.onToggleVisibility,
    this.errorText,
    this.onSubmitted,
  });

  final GlobalKey fieldKey;
  final TextEditingController controller;
  final FocusNode focusNode;
  final String labelText;
  final String hintText;
  final String? errorText;
  final bool obscureText;
  final TextInputAction textInputAction;
  final String showSemanticsLabel;
  final String hideSemanticsLabel;
  final VoidCallback onTap;
  final VoidCallback onToggleVisibility;
  final ValueChanged<String>? onSubmitted;

  @override
  Widget build(BuildContext context) {
    return TextField(
      key: fieldKey,
      controller: controller,
      focusNode: focusNode,
      onTap: onTap,
      onSubmitted: onSubmitted,
      obscureText: obscureText,
      textInputAction: textInputAction,
      textDirection: TextDirection.ltr,
      textAlign: TextAlign.start,
      style: Theme.of(context).textTheme.bodyLarge,
      decoration: InputDecoration(
        labelText: labelText,
        hintText: hintText,
        errorText: errorText,
        prefixIcon: const Padding(
          padding: EdgeInsetsDirectional.only(
            start: 14,
            end: 10,
          ),
          child: AppIcon(
            AppIconName.lock,
            size: AppIconSize.md,
            color: ShipperColors.textSecondary,
          ),
        ),
        prefixIconConstraints: const BoxConstraints(
          minWidth: 44,
          minHeight: 44,
        ),
        suffixIcon: Semantics(
          button: true,
          label: obscureText ? showSemanticsLabel : hideSemanticsLabel,
          child: IconButton(
            onPressed: onToggleVisibility,
            icon: AppIcon(
              obscureText ? AppIconName.eye : AppIconName.eyeOff,
              size: AppIconSize.md,
              color: ShipperColors.textSecondary,
            ),
          ),
        ),
      ),
    );
  }
}
