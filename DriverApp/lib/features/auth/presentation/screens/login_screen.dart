import 'dart:async';

import 'package:flutter/gestures.dart';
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
import 'package:driver_app/features/auth/domain/country_code_option.dart';
import 'package:driver_app/features/auth/domain/otp_verification_args.dart';
import 'package:driver_app/features/auth/presentation/controllers/login_controller.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';
import 'package:driver_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:driver_app/features/auth/presentation/widgets/country_code_sheet.dart';
import 'package:driver_app/features/auth/presentation/widgets/phone_country_row.dart';
import 'package:driver_app/features/auth/presentation/widgets/support_section.dart';

/// Driver Login screen following DriverApp Design System and Rule 09 validation.
class LoginScreen extends StatefulWidget {
  const LoginScreen({
    super.key,
    required this.localeController,
    this.sessionController,
    this.authRepository,
  });

  final LocaleController localeController;
  final DriverSessionController? sessionController;
  final DriverAuthRepository? authRepository;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final Map<LoginField, GlobalKey> _fieldKeys = {
    for (final field in LoginField.values) field: GlobalKey(),
  };

  late final LoginController _controller;
  late final DriverAuthRepository _authRepository;
  late final TapGestureRecognizer _registerLinkRecognizer;
  bool _isSubmitting = false;

  @override
  void initState() {
    super.initState();
    _controller = LoginController();
    _authRepository = widget.authRepository ?? DriverAuthRepository();
    _registerLinkRecognizer = TapGestureRecognizer()..onTap = _navigateToRegister;
    unawaited(_hydrateRememberedPhone());
    unawaited(
      _authRepository.syncCountries(
        languageCode: widget.localeController.locale.languageCode,
      ),
    );
  }

  Future<void> _hydrateRememberedPhone() async {
    final remembered = await widget.sessionController?.loadRememberedPhone();
    if (!mounted || remembered == null) return;
    if (_controller.phoneController.text.trim().isNotEmpty) return;

    _controller.selectCountry(
      CountryCodeOption.fromDialCode(remembered.countryCode),
    );
    _controller.phoneController.text = remembered.phoneNumber;
    if (mounted) {
      setState(() {});
    }
  }

  @override
  void dispose() {
    _registerLinkRecognizer.dispose();
    _controller.dispose();
    super.dispose();
  }

  void _navigateToRegister() {
    context.push('/register');
  }

  void _navigateToPasswordReset() {
    final rawPhone = _controller.phoneController.text.trim();
    final query = rawPhone.isNotEmpty
        ? '?phone=${Uri.encodeQueryComponent('${_controller.selectedCountry.dialCode}$rawPhone')}'
        : '';
    context.push('/password-reset$query');
  }

  Future<void> _openCountrySelector() async {
    FocusManager.instance.primaryFocus?.unfocus();
    _controller.setCountrySelectorActive(true);
    try {
      final selected = await showCountryCodeSheet(
        context: context,
        selectedCountry: _controller.selectedCountry,
      );
      if (selected != null) {
        _controller.selectCountry(selected);
      }
    } finally {
      _controller.setCountrySelectorActive(false);
    }
  }

  void _scrollToActiveErrorField(LoginField field) {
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
    FocusManager.instance.primaryFocus?.unfocus();

    final isValid = _controller.submit();
    final errorField = _controller.activeErrorField;
    if (!isValid && errorField != null) {
      _scrollToActiveErrorField(errorField);
      return;
    }

    if (!isValid || _isSubmitting || !mounted) return;

    if (widget.sessionController == null) {
      await showDriverSystemErrorDialog(
        context,
        message: context.l10n.screenLoginValidationReadyMessage,
      );
      return;
    }

    setState(() => _isSubmitting = true);
    final rawDigits =
        _controller.phoneController.text.replaceAll(RegExp(r'\s+'), '');
    final result = await _authRepository.loginWithPassword(
      countryCode: _controller.selectedCountry.dialCode,
      phoneNumber: rawDigits,
      password: _controller.passwordController.text,
      languageCode: widget.localeController.locale.languageCode,
      deviceId: widget.sessionController?.deviceId,
    );
    if (!mounted) return;
    setState(() => _isSubmitting = false);

    switch (result) {
      case DriverAuthOk<DriverLoginOutcome>(:final value):
        if (value.requiresDeviceOtp) {
          context.push(
            '/otp',
            extra: OtpVerificationArgs(
              purpose: OtpPurpose.deviceVerification,
              formattedPhone: formatDisplayPhoneNumber(
                dialCode: _controller.selectedCountry.dialCode,
                rawDigits: rawDigits,
              ),
              requestId: value.challengeId ??
                  '${DateTime.now().microsecondsSinceEpoch}',
              countryCode: _controller.selectedCountry.dialCode,
              rawPhoneNumber: rawDigits,
              challengeId: value.challengeId ?? '',
            ),
          );
          return;
        }
        if (value.envelope != null) {
          await widget.sessionController!.applyAuthenticatedEnvelope(
            value.envelope!,
          );
          unawaited(widget.sessionController!.syncCurrentUserProfile());
          if (!mounted) return;
          context.go('/home');
        }
      case DriverAuthFailure<DriverLoginOutcome>(
          :final message,
          :final code,
          :final isNetworkError,
        ):
        const blockReasonMap = <String, String>{
          'Identity.Auth.Login.AccountLocked': 'locked',
          'Identity.Auth.Login.AccountBanned': 'banned',
          'Identity.Auth.Login.AccountSuspended': 'suspended',
          'Identity.Auth.Login.AccountRevoked': 'revoked',
          'Identity.Auth.Login.AccountDeleted': 'deleted',
          'Identity.Auth.Login.AccountPendingDeletion': 'pending_deletion',
        };
        final blockReason = blockReasonMap[code];
        if (blockReason != null) {
          final match = RegExp(r'(\d+)').firstMatch(message);
          final minutes =
              match != null ? int.tryParse(match.group(1) ?? '') ?? 0 : 0;
          final uri = Uri(
            path: '/security-block',
            queryParameters: <String, String>{
              'reason': blockReason,
              if (blockReason == 'locked' && minutes > 0) 'minutes': '$minutes',
            },
          );
          context.go(uri.toString());
          return;
        }
        if (isNetworkError) {
          await showDriverOfflineDialog(context);
        } else {
          await showDriverSystemErrorDialog(
            context,
            message: message,
          );
        }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isRtl = Directionality.of(context) == TextDirection.rtl;
    final sem = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;

    return Scaffold(
      backgroundColor: sem.canvas,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final horizontalPadding = constraints.maxWidth < 360 ? 16.0 : 20.0;
            final availableContentWidth =
                (constraints.maxWidth - horizontalPadding * 2)
                    .clamp(0.0, DriverSizes.maxContentWidth);
            final stackPhoneRow = availableContentWidth < 260;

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
                    maxWidth: DriverSizes.maxContentWidth,
                  ),
                  child: ListenableBuilder(
                    listenable: _controller,
                    builder: (context, _) {
                      final phoneError = FormValidators.resolveValidationError(
                        l10n,
                        _controller.errorKeyFor(LoginField.phone),
                      );
                      final passwordError =
                          FormValidators.resolveValidationError(
                        l10n,
                        _controller.errorKeyFor(LoginField.password),
                      );

                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          DriverAuthHeaderRow(
                            brandName: l10n.appBrandName,
                            onToggleLocale:
                                widget.localeController.toggleLocale,
                          ),
                          const SizedBox(height: 32),
                          Text(
                            l10n.screenLoginHeroTitle,
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.headlineSmall,
                          ),
                          const SizedBox(height: 6),
                          Text(
                            l10n.screenLoginHeroSubtitle,
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          const SizedBox(height: 32),
                          DriverPhoneCountryRow(
                            phoneFieldKey: _fieldKeys[LoginField.phone]!,
                            phoneController: _controller.phoneController,
                            phoneFocusNode: _controller.phoneFocusNode,
                            selectedCountry: _controller.selectedCountry,
                            isSelectorActive:
                                _controller.isCountrySelectorActive,
                            stackVertically: stackPhoneRow,
                            textInputAction: TextInputAction.next,
                            errorText: phoneError,
                            onTapPhoneField: () =>
                                _controller.clearErrorIfField(LoginField.phone),
                            onTapCountrySelector: _openCountrySelector,
                          ),
                          const SizedBox(height: 14),
                          TextField(
                            key: _fieldKeys[LoginField.password],
                            controller: _controller.passwordController,
                            focusNode: _controller.passwordFocusNode,
                            onTap: () => _controller
                                .clearErrorIfField(LoginField.password),
                            obscureText: _controller.obscurePassword,
                            textInputAction: TextInputAction.done,
                            onSubmitted: (_) => _handleSubmit(),
                            textDirection: TextDirection.ltr,
                            textAlign: isRtl ? TextAlign.right : TextAlign.left,
                            style: Theme.of(context).textTheme.bodyLarge,
                            decoration: InputDecoration(
                              labelText: l10n.screenLoginPasswordLabel,
                              hintText: l10n.screenLoginPasswordHint,
                              errorText: passwordError,
                              suffixIcon: Semantics(
                                button: true,
                                label: _controller.obscurePassword
                                    ? l10n.screenLoginPasswordShowSemantics
                                    : l10n.screenLoginPasswordHideSemantics,
                                child: IconButton(
                                  onPressed:
                                      _controller.togglePasswordVisibility,
                                  icon: AppIcon(
                                    _controller.obscurePassword
                                        ? AppIconName.eye
                                        : AppIconName.eyeOff,
                                    size: AppIconSize.md,
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 10),
                          Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: TextButton(
                              onPressed: _navigateToPasswordReset,
                              style: TextButton.styleFrom(
                                padding: const EdgeInsetsDirectional.symmetric(
                                  horizontal: 4,
                                  vertical: 6,
                                ),
                                minimumSize: const Size(0, 36),
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              child: Text(
                                l10n.screenLoginForgotPassword,
                                style: TextStyle(
                                  fontFamily: DriverTheme.fontFamily,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: sem.primary,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 22),
                          ElevatedButton(
                            onPressed: _isSubmitting ? null : _handleSubmit,
                            child: _isSubmitting
                                ? const SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2.2,
                                      color: Colors.white,
                                    ),
                                  )
                                : Text(l10n.screenLoginSubmitBtn),
                          ),
                          const SizedBox(height: 16),
                          Center(
                            child: Text.rich(
                              TextSpan(
                                text: l10n.screenLoginRegisterPrompt,
                                style: TextStyle(
                                  fontFamily: DriverTheme.fontFamily,
                                  fontSize: 13.5,
                                  color: sem.textSecondary,
                                ),
                                children: [
                                  TextSpan(
                                    text: l10n.screenLoginRegisterLink,
                                    recognizer: _registerLinkRecognizer,
                                    style: TextStyle(
                                      fontFamily: DriverTheme.fontFamily,
                                      fontWeight: FontWeight.w700,
                                      color: sem.primary,
                                    ),
                                  ),
                                ],
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ),
                          const SizedBox(height: 26),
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
