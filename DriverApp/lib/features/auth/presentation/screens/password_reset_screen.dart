import 'dart:async';

import 'package:flutter/services.dart';
import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/core/validation/form_validators.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/features/auth/domain/country_code_option.dart';
import 'package:driver_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:driver_app/features/auth/presentation/widgets/country_code_sheet.dart';
import 'package:driver_app/features/auth/presentation/widgets/phone_country_row.dart';
import 'package:driver_app/features/auth/presentation/widgets/support_section.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

/// Driver Password Reset screen matching ShipperApp layout & DriverTheme palette.
class DriverPasswordResetScreen extends StatefulWidget {
  const DriverPasswordResetScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    required this.authRepository,
    this.initialPhone,
  });

  final LocaleController localeController;
  final DriverSessionController sessionController;
  final DriverAuthRepository authRepository;
  final String? initialPhone;

  @override
  State<DriverPasswordResetScreen> createState() =>
      _DriverPasswordResetScreenState();
}

class _DriverPasswordResetScreenState extends State<DriverPasswordResetScreen> {
  final GlobalKey _phoneFieldKey = GlobalKey();
  final TextEditingController _phoneCtrl = TextEditingController();
  final FocusNode _phoneFocusNode = FocusNode();
  final TextEditingController _otpCtrl = TextEditingController();
  final FocusNode _otpFocusNode = FocusNode();
  final TextEditingController _passCtrl = TextEditingController();
  final TextEditingController _confirmPassCtrl = TextEditingController();
  final FocusNode _passFocusNode = FocusNode();
  final FocusNode _confirmPassFocusNode = FocusNode();

  CountryCodeOption _country = CountryCodeOption.yemen;
  bool _selectorActive = false;
  int _step = 0; // 0: phone, 1: OTP, 2: new password
  bool _busy = false;
  bool _obscurePass = true;
  bool _obscureConfirmPass = true;
  String? _challengeId;
  int _otpLength = 6;
  String? _resetToken;
  String? _inlineError;
  String? _confirmInlineError;
  Timer? _resendTimer;
  int _resendSeconds = 0;

  @override
  void initState() {
    super.initState();
    unawaited(
      widget.authRepository.syncCountries(
        languageCode: widget.localeController.locale.languageCode,
      ),
    );
    _phoneFocusNode.addListener(() {
      if (_phoneFocusNode.hasFocus && _inlineError != null) {
        setState(() => _inlineError = null);
      }
    });
    _otpFocusNode.addListener(() {
      if (_otpFocusNode.hasFocus && _inlineError != null) {
        setState(() => _inlineError = null);
      }
    });
    _passFocusNode.addListener(() {
      if (_passFocusNode.hasFocus && _inlineError != null) {
        setState(() => _inlineError = null);
      }
    });
    _confirmPassFocusNode.addListener(() {
      if (_confirmPassFocusNode.hasFocus && _confirmInlineError != null) {
        setState(() => _confirmInlineError = null);
      }
    });
    final raw = (widget.initialPhone ?? '').trim();
    if (raw.isNotEmpty) {
      for (final c in CountryCodeOption.supported) {
        if (raw.startsWith(c.dialCode)) {
          _country = c;
          _phoneCtrl.text =
              raw.substring(c.dialCode.length).replaceAll(RegExp(r'\s+'), '');
          return;
        }
      }
      _phoneCtrl.text = raw.replaceAll(RegExp(r'\D'), '');
    } else {
      unawaited(_hydrateRememberedPhone());
    }
  }

  Future<void> _hydrateRememberedPhone() async {
    final remembered = await widget.sessionController.loadRememberedPhone();
    if (!mounted || remembered == null) return;
    if (_phoneCtrl.text.trim().isNotEmpty) return;
    setState(() {
      _country = CountryCodeOption.fromDialCode(remembered.countryCode);
      _phoneCtrl.text = remembered.phoneNumber;
    });
  }

  @override
  void dispose() {
    _resendTimer?.cancel();
    _phoneFocusNode.dispose();
    _phoneCtrl.dispose();
    _otpFocusNode.dispose();
    _otpCtrl.dispose();
    _passCtrl.dispose();
    _confirmPassCtrl.dispose();
    _passFocusNode.dispose();
    _confirmPassFocusNode.dispose();
    super.dispose();
  }

  void _startResendTimer(int seconds) {
    _resendTimer?.cancel();
    final initial = seconds > 0 ? seconds : 60;
    setState(() => _resendSeconds = initial);
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_resendSeconds <= 1) {
        timer.cancel();
        setState(() => _resendSeconds = 0);
      } else {
        setState(() => _resendSeconds--);
      }
    });
  }

  Future<void> _resendOtp() async {
    if (_busy || _resendSeconds > 0) return;
    setState(() => _busy = true);
    final res = await widget.authRepository.resendOtp(
      countryCode: _country.dialCode,
      phoneNumber: _phoneCtrl.text.replaceAll(RegExp(r'\s+'), ''),
      purpose: 'PASSWORD_RESET',
      languageCode: widget.localeController.locale.languageCode,
      deviceId: widget.sessionController.deviceId,
    );
    if (!mounted) return;
    setState(() => _busy = false);
    switch (res) {
      case DriverAuthOk<DriverOtpChallenge>(:final value):
        setState(() {
          _otpLength = value.otpLength > 0 ? value.otpLength : 6;
        });
        _startResendTimer(value.resendCooldownSeconds);
      case DriverAuthFailure<DriverOtpChallenge>(
          :final message,
          :final isNetworkError,
        ):
        if (isNetworkError) {
          await showDriverOfflineDialog(context);
        } else {
          await showDriverSystemErrorDialog(context, message: message);
        }
    }
  }

  Future<void> _openCountrySelector() async {
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _selectorActive = true);
    try {
      final selected = await showCountryCodeSheet(
        context: context,
        selectedCountry: _country,
      );
      if (selected != null && mounted) {
        setState(() {
          _country = selected;
          _inlineError = null;
        });
      }
    } finally {
      if (mounted) setState(() => _selectorActive = false);
    }
  }

  Future<void> _submitStep() async {
    if (_busy) return;
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _inlineError = null);
    final lang = widget.localeController.locale.languageCode;
    final deviceId = widget.sessionController.deviceId;
    final l10n = context.l10n;

    if (_step == 0) {
      final phoneErrorKey = FormValidators.validatePhoneNumber(
        value: _phoneCtrl.text,
        dialCode: _country.dialCode,
      );
      if (phoneErrorKey != null) {
        setState(
          () => _inlineError = FormValidators.resolveValidationError(
            l10n,
            phoneErrorKey,
          ),
        );
        return;
      }
      setState(() => _busy = true);
      final normalizedPhone = _phoneCtrl.text.replaceAll(RegExp(r'\s+'), '');
      final res = await widget.authRepository.startForgotPassword(
        countryCode: _country.dialCode,
        phoneNumber: normalizedPhone,
        languageCode: lang,
        deviceId: deviceId,
      );
      if (!mounted) return;
      setState(() => _busy = false);
      switch (res) {
        case DriverAuthOk<DriverOtpChallenge>(:final value):
          setState(() {
            _challengeId = value.challengeId;
            _otpLength = value.otpLength > 0 ? value.otpLength : 6;
            _step = 1;
          });
          _startResendTimer(value.resendCooldownSeconds);
        case DriverAuthFailure<DriverOtpChallenge>(:final message, :final isNetworkError):
          if (isNetworkError) {
            await showDriverOfflineDialog(context);
          } else {
            await showDriverSystemErrorDialog(
              context,
              message: message,
                );
          }
      }
      return;
    }

    if (_step == 1) {
      final otp = _otpCtrl.text.trim();
      if (otp.length != _otpLength || _challengeId == null) {
        setState(() => _inlineError = l10n.screenOtpIncompleteError);
        return;
      }
      setState(() => _busy = true);
      final normalizedPhone = _phoneCtrl.text.replaceAll(RegExp(r'\s+'), '');
      final res = await widget.authRepository.verifyForgotPasswordOtp(
        countryCode: _country.dialCode,
        phoneNumber: normalizedPhone,
        otpCode: otp,
        languageCode: lang,
        deviceId: deviceId,
      );
      if (!mounted) return;
      setState(() => _busy = false);
      switch (res) {
        case DriverAuthOk<DriverVerifyOtpResult>(:final value):
          setState(() {
            _resetToken = value.resetToken;
            _step = 2;
          });
        case DriverAuthFailure<DriverVerifyOtpResult>(
            :final message,
            :final code,
            :final isNetworkError,
          ):
          if (isNetworkError) {
            await showDriverOfflineDialog(context);
          } else {
            final c = code ?? '';
            if (c.contains('MaxAttemptsExceeded') ||
                c.contains('Expired') ||
                c.contains('TooManyRequests') ||
                c == 'http.429') {
              _otpCtrl.clear();
            }
            await showDriverSystemErrorDialog(
              context,
              message: message,
            );
          }
      }
      return;
    }

    final pass = _passCtrl.text;
    final passError = FormValidators.validateStrongPassword(pass);
    if (passError != null || _resetToken == null) {
      setState(() {
        _inlineError = FormValidators.resolveValidationError(
          l10n,
          passError ?? ValidationErrorKey.fieldRequired,
        );
        _confirmInlineError = null;
      });
      return;
    }
    final confirmError = FormValidators.validateConfirmPassword(
      password: pass,
      confirmPassword: _confirmPassCtrl.text,
    );
    if (confirmError != null) {
      setState(() {
        _inlineError = null;
        _confirmInlineError = FormValidators.resolveValidationError(
          l10n,
          confirmError,
        );
      });
      return;
    }
    setState(() => _busy = true);
    final res = await widget.authRepository.resetForgotPassword(
      resetToken: _resetToken!,
      newPassword: pass,
      languageCode: lang,
      deviceId: deviceId,
    );
    if (!mounted) return;
    setState(() => _busy = false);
    switch (res) {
      case DriverAuthOk<void>():
        await showDriverSuccessDialog(
          context,
          message: l10n.screenSetPasswordResetSuccess,
          buttonLabel: l10n.dialogAcknowledgeBtn,
        );
        if (!mounted) return;
        context.go('/login');
      case DriverAuthFailure<void>(:final message, :final isNetworkError):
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
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      DriverAuthHeaderRow(
                        brandName: l10n.appBrandName,
                        onToggleLocale: widget.localeController.toggleLocale,
                      ),
                      const SizedBox(height: 28),
                      Center(
                        child: Container(
                          width: 64,
                          height: 64,
                          decoration: const BoxDecoration(
                            color: DriverColors.orangeBadgeBg,
                            shape: BoxShape.circle,
                          ),
                          alignment: AlignmentDirectional.center,
                          child: const AppIcon(
                            AppIconName.lock,
                            size: AppIconSize.xl,
                            color: DriverColors.primary,
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        l10n.screenOtpPasswordResetHeading,
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.headlineSmall,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _step == 1
                            ? l10n.screenOtpSubtitle
                            : l10n.screenSetPasswordResetSubtitle,
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                      const SizedBox(height: 24),
                      if (_step == 0)
                        DriverPhoneCountryRow(
                          phoneFieldKey: _phoneFieldKey,
                          phoneController: _phoneCtrl,
                          phoneFocusNode: _phoneFocusNode,
                          selectedCountry: _country,
                          isSelectorActive: _selectorActive,
                          stackVertically: stackPhoneRow,
                          onTapPhoneField: () =>
                              setState(() => _inlineError = null),
                          onTapCountrySelector: _openCountrySelector,
                          errorText: _inlineError,
                        )
                      else if (_step == 1)
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            TextField(
                              controller: _otpCtrl,
                              focusNode: _otpFocusNode,
                              keyboardType: TextInputType.number,
                              textDirection: TextDirection.ltr,
                              inputFormatters: [
                                const AsciiDigitsInputFormatter(),
                                LengthLimitingTextInputFormatter(_otpLength),
                              ],
                              onTap: () => setState(() => _inlineError = null),
                              decoration: InputDecoration(
                                labelText: l10n.screenOtpPasswordResetHeading,
                                errorText: _inlineError,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Center(
                              child: _resendSeconds == 0
                                  ? TextButton(
                                      onPressed: _busy ? null : _resendOtp,
                                      child: Text(
                                        l10n.screenOtpResendBtn,
                                        style: TextStyle(
                                          fontFamily: DriverTheme.fontFamily,
                                          fontWeight: FontWeight.w700,
                                          color: sem.primary,
                                        ),
                                      ),
                                    )
                                  : Text(
                                      l10n.screenOtpResendCountdown(
                                        '\u2066${(_resendSeconds ~/ 60).toString().padLeft(2, '0')}:${(_resendSeconds % 60).toString().padLeft(2, '0')}\u2069',
                                      ),
                                      style: TextStyle(
                                        fontFamily: DriverTheme.fontFamily,
                                        fontSize: 13,
                                        color: sem.textSecondary,
                                      ),
                                    ),
                            ),
                          ],
                        )
                      else
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            TextField(
                              controller: _passCtrl,
                              focusNode: _passFocusNode,
                              obscureText: _obscurePass,
                              onTap: () => setState(() => _inlineError = null),
                              decoration: InputDecoration(
                                labelText: l10n.screenSetPasswordLabel,
                                hintText: l10n.screenSetPasswordHint,
                                errorText: _inlineError,
                                suffixIcon: IconButton(
                                  onPressed: () => setState(
                                    () => _obscurePass = !_obscurePass,
                                  ),
                                  icon: AppIcon(
                                    _obscurePass
                                        ? AppIconName.eyeOff
                                        : AppIconName.eye,
                                    size: AppIconSize.md,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 14),
                            TextField(
                              controller: _confirmPassCtrl,
                              focusNode: _confirmPassFocusNode,
                              obscureText: _obscureConfirmPass,
                              onTap: () =>
                                  setState(() => _confirmInlineError = null),
                              decoration: InputDecoration(
                                labelText: l10n.screenSetPasswordConfirmLabel,
                                hintText: l10n.screenSetPasswordConfirmHint,
                                errorText: _confirmInlineError,
                                suffixIcon: IconButton(
                                  onPressed: () => setState(
                                    () => _obscureConfirmPass =
                                        !_obscureConfirmPass,
                                  ),
                                  icon: AppIcon(
                                    _obscureConfirmPass
                                        ? AppIconName.eyeOff
                                        : AppIconName.eye,
                                    size: AppIconSize.md,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      const SizedBox(height: 20),
                      ElevatedButton(
                        onPressed: _busy ? null : _submitStep,
                        child: _busy
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : Text(
                                _step == 2
                                    ? l10n.screenSetPasswordResetCta
                                    : l10n.screenOtpPasswordResetCta,
                              ),
                      ),
                      const SizedBox(height: 12),
                      TextButton(
                        onPressed: () => context.pop(),
                        child: Text(l10n.screenLoginSubmitBtn),
                      ),
                      const SizedBox(height: 20),
                      const SupportSection(),
                    ],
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
