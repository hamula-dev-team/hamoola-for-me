import 'dart:async';

import 'package:flutter/gestures.dart';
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
import 'package:shipper_app/features/auth/domain/country_code_option.dart';
import 'package:shipper_app/features/auth/domain/otp_verification_args.dart';
import 'package:shipper_app/features/auth/presentation/controllers/login_controller.dart';
import 'package:shipper_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:shipper_app/features/auth/presentation/widgets/country_code_sheet.dart';
import 'package:shipper_app/features/auth/presentation/widgets/phone_country_row.dart';
import 'package:shipper_app/features/auth/presentation/widgets/support_section.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Shipper Login screen following the Hamoola Design System and Rule 09 validation.
class LoginScreen extends StatefulWidget {
  const LoginScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    required this.authRepository,
    this.sessionExpiredNotice = false,
    this.returnTo,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final AuthRepository authRepository;
  final bool sessionExpiredNotice;
  final String? returnTo;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final Map<LoginField, GlobalKey> _fieldKeys = {
    for (final field in LoginField.values) field: GlobalKey(),
  };

  late final LoginController _controller;
  late final TapGestureRecognizer _registerLinkRecognizer;
  bool _isSubmitting = false;

  @override
  void initState() {
    super.initState();
    _controller = LoginController();
    _registerLinkRecognizer = TapGestureRecognizer()..onTap = _navigateToRegister;
    unawaited(_hydrateRememberedPhone());
    unawaited(
      widget.authRepository.syncCountries(
        languageCode: widget.localeController.locale.languageCode,
      ),
    );
  }

  Future<void> _hydrateRememberedPhone() async {
    final remembered = await widget.sessionController.loadRememberedPhone();
    if (!mounted || remembered == null) return;
    if (_controller.phoneController.text.trim().isNotEmpty) return;

    _controller.selectCountry(
      CountryCodeOption.fromDialCode(remembered.countryCode),
    );
    _controller.phoneController.text = remembered.phoneNumber ?? '';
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
    context.go('/register');
  }

  void _navigateToPasswordReset() {
    final phone = _controller.formattedPhoneForReset;
    context.push(
      Uri(
        path: '/password-reset',
        queryParameters: phone.isEmpty ? null : {'phone': phone},
      ).toString(),
    );
  }

  Future<void> _openCountrySelector() async {
    final selected = await showCountryCodeSheet(
      context: context,
      selectedCountry: _controller.selectedCountry,
    );
    if (selected != null) {
      _controller.selectCountry(selected);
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
      final rawDigits =
          _controller.phoneController.text.replaceAll(RegExp(r'\s+'), '');
      final result = await widget.authRepository.loginWithPassword(
        countryCode: _controller.selectedCountry.dialCode,
        phoneNumber: rawDigits,
        password: _controller.passwordController.text,
        languageCode: widget.localeController.locale.languageCode,
        deviceId: widget.sessionController.deviceId,
      );
      if (!mounted) return;

      switch (result) {
        case final Failure failure:
          if (failure.code == 'Identity.Auth.Login.DeviceOtpRequired') {
            final policyRes = await widget.authRepository.fetchAuthPolicy(
              languageCode: widget.localeController.locale.languageCode,
            );
            if (!mounted) return;
            final policy = switch (policyRes) {
              Ok<PublicAuthPolicy>(:final value) => value,
              Failure<PublicAuthPolicy>() => const PublicAuthPolicy(),
            };
            ScaffoldMessenger.of(context)
              ..hideCurrentSnackBar()
              ..showSnackBar(
                SnackBar(
                  content: Text(resolveAuthFailureMessage(context.l10n, failure)),
                ),
              );
            await context.push(
              '/otp',
              extra: OtpVerificationArgs(
                purpose: OtpPurpose.deviceVerification,
                formattedPhone: '${_controller.selectedCountry.dialCode} $rawDigits',
                requestId: '${DateTime.now().microsecondsSinceEpoch}',
                countryCode: _controller.selectedCountry.dialCode,
                rawPhoneNumber: rawDigits,
                otpLength: policy.otpLength,
                resendCooldownSeconds: policy.otpResendCooldownSeconds,
              ),
            );
            return;
          }
          const blockReasonMap = <String, String>{
            'Identity.Auth.Login.AccountLocked': 'locked',
            'Identity.Auth.Login.AccountBanned': 'banned',
            'Identity.Auth.Login.AccountSuspended': 'suspended',
            'Identity.Auth.Login.AccountRevoked': 'revoked',
            'Identity.Auth.Login.AccountDeleted': 'deleted',
            'Identity.Auth.Login.AccountPendingDeletion': 'pending_deletion',
          };
          final blockReason = blockReasonMap[failure.code];
          if (blockReason != null) {
            final match = RegExp(r'(\d+)').firstMatch(failure.message);
            final minutes = match != null ? int.tryParse(match.group(1) ?? '') ?? 0 : 0;
            final uri = Uri(
              path: '/security-block',
              queryParameters: <String, String>{
                'reason': blockReason,
                if (blockReason == 'locked' && minutes > 0)
                  'minutes': '$minutes',
              },
            );
            context.go(uri.toString());
            return;
          }
          if (failure.isNetworkError) {
            await showShipperOfflineDialog(context);
          } else {
            await showShipperSystemErrorDialog(
              context,
              message: resolveAuthFailureMessage(context.l10n, failure),
                );
          }
          return;
        case Ok(value: final envelope):
          await widget.sessionController.applyAuthenticatedEnvelope(envelope);
          unawaited(widget.sessionController.syncCurrentUserProfile());
          if (!mounted) return;
          final candidate = widget.returnTo?.trim();
          final target =
              candidate != null &&
                  candidate.startsWith('/') &&
                  !candidate.startsWith('//') &&
                  candidate != '/login'
              ? candidate
              : '/home';
          context.go(target);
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

    return Scaffold(
      backgroundColor: ShipperColors.background,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final horizontalPadding = constraints.maxWidth < 360 ? 16.0 : 20.0;
            final availableContentWidth =
                (constraints.maxWidth - horizontalPadding * 2)
                    .clamp(0.0, ShipperSizes.maxContentWidth);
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
                    maxWidth: ShipperSizes.maxContentWidth,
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
                          AuthHeaderRow(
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
                          const SizedBox(height: 24),
                          if (widget.sessionExpiredNotice) ...[
                            Container(
                              padding: const EdgeInsetsDirectional.all(12),
                              decoration: BoxDecoration(
                                color: ShipperColors.softBlueBadgeBg,
                                borderRadius: BorderRadius.circular(
                                  ShipperRadii.input,
                                ),
                                border: Border.all(
                                  color: ShipperColors.blueCardBorder,
                                  width: 1.2,
                                ),
                              ),
                              child: Row(
                                children: [
                                  const AppIcon(
                                    AppIconName.lockShield,
                                    size: AppIconSize.md,
                                    color: ShipperColors.primary,
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Text(
                                      l10n.screenLoginSessionExpiredNotice,
                                      style: const TextStyle(
                                        fontFamily: ShipperTheme.fontFamily,
                                        fontSize: 13,
                                        fontWeight: FontWeight.w600,
                                        color: ShipperColors.textPrimary,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 16),
                          ] else
                            const SizedBox(height: 8),
                          PhoneCountryRow(
                            phoneFieldKey: _fieldKeys[LoginField.phone]!,
                            phoneController: _controller.phoneController,
                            phoneFocusNode: _controller.phoneFocusNode,
                            selectedCountry: _controller.selectedCountry,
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
                            textAlign: Directionality.of(context) == TextDirection.rtl
                                ? TextAlign.right
                                : TextAlign.left,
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
                                    color: ShipperColors.textSecondary,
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
                                style: const TextStyle(
                                  fontFamily: ShipperTheme.fontFamily,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: ShipperColors.primary,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 22),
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
                                : Text(l10n.screenLoginSubmitBtn),
                          ),
                          const SizedBox(height: 16),
                          Center(
                            child: Text.rich(
                              TextSpan(
                                text: l10n.screenLoginRegisterPrompt,
                                style: const TextStyle(
                                  fontFamily: ShipperTheme.fontFamily,
                                  fontSize: 13.5,
                                  color: ShipperColors.textSecondary,
                                ),
                                children: [
                                  TextSpan(
                                    text: l10n.screenLoginRegisterLink,
                                    recognizer: _registerLinkRecognizer,
                                    style: const TextStyle(
                                      fontFamily: ShipperTheme.fontFamily,
                                      fontWeight: FontWeight.w700,
                                      color: ShipperColors.primary,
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
