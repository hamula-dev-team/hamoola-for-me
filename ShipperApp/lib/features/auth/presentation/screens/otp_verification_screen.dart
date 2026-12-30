import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/validation/form_validators.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/domain/otp_verification_args.dart';
import 'package:shipper_app/features/auth/domain/set_password_args.dart';
import 'package:shipper_app/features/auth/presentation/controllers/otp_controller.dart';
import 'package:shipper_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:shipper_app/features/auth/presentation/widgets/support_section.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// OTP Verification Screen supporting registration and password reset flows.
class OtpVerificationScreen extends StatefulWidget {
  const OtpVerificationScreen({
    super.key,
    required this.localeController,
    required this.authRepository,
    required this.args,
    this.sessionController,
  });

  final LocaleController localeController;
  final AuthRepository authRepository;
  final OtpVerificationArgs args;
  final ShipperSessionController? sessionController;

  @override
  State<OtpVerificationScreen> createState() => _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends State<OtpVerificationScreen> {
  final GlobalKey _otpRowKey = GlobalKey();
  late OtpController _controller;
  String? _devPreviewCode;
  String? _serverError;
  bool _isSubmitting = false;
  bool _isResending = false;

  @override
  void initState() {
    super.initState();
    _controller = OtpController(
      otpLength: widget.args.otpLength,
      initialCooldownSeconds: widget.args.resendCooldownSeconds,
    );
    _devPreviewCode = widget.args.devPreviewCode;
  }

  @override
  void didUpdateWidget(covariant OtpVerificationScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.args.requestId != widget.args.requestId ||
        oldWidget.args.purpose != widget.args.purpose) {
      _controller.dispose();
      _controller = OtpController(
        otpLength: widget.args.otpLength,
        initialCooldownSeconds: widget.args.resendCooldownSeconds,
      );
      _devPreviewCode = widget.args.devPreviewCode;
      _serverError = null;
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _scrollOtpIntoView() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _otpRowKey.currentContext;
      if (ctx == null || !mounted) return;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOut,
        alignment: 0.25,
      );
    });
  }

  Future<void> _handleOtpFailure(Failure<dynamic> failure) async {
    if (failure.isNetworkError) {
      await showShipperOfflineDialog(context);
      return;
    }
    final message = resolveAuthFailureMessage(context.l10n, failure);
    final code = failure.code ?? '';
    final shouldClearDigits = code.contains('MaxAttemptsExceeded') ||
        code.contains('Expired') ||
        code == 'http.429' ||
        code.contains('TooManyRequests');
    if (shouldClearDigits) {
      for (final ctrl in _controller.digitControllers) {
        ctrl.clear();
      }
    }
    if (_serverError != null) {
      setState(() => _serverError = null);
    }
    await showShipperSystemErrorDialog(context, message: message);
  }

  Future<void> _handleSubmit() async {
    if (_isSubmitting) return;
    FocusManager.instance.primaryFocus?.unfocus();

    if (_serverError != null) {
      setState(() => _serverError = null);
    }

    final isValid = _controller.submit();
    if (!isValid) {
      _scrollOtpIntoView();
      return;
    }

    if (!mounted) return;
    setState(() => _isSubmitting = true);
    try {
      final lang = widget.localeController.locale.languageCode;
      final isRegistration = widget.args.purpose == OtpPurpose.registration;
      final isDeviceVerification =
          widget.args.purpose == OtpPurpose.deviceVerification;
      final countryCode = widget.args.countryCode;
      final rawPhone = widget.args.rawPhoneNumber.isNotEmpty
          ? widget.args.rawPhoneNumber
          : _extractDigits(widget.args.formattedPhone, countryCode);

      if (isDeviceVerification) {
        final deviceResult = await widget.authRepository.verifyDeviceOtp(
          countryCode: countryCode,
          phoneNumber: rawPhone,
          code: _controller.code,
          languageCode: lang,
          deviceId: widget.sessionController?.deviceId,
        );
        if (!mounted) return;
        switch (deviceResult) {
          case Failure():
            await _handleOtpFailure(deviceResult);
            return;
          case Ok(value: final envelope):
            await widget.sessionController?.applyAuthenticatedEnvelope(envelope);
            unawaited(widget.sessionController?.syncCurrentUserProfile());
            if (!mounted) return;
            context.go('/home');
            return;
        }
      }

      final result = isRegistration
          ? await widget.authRepository.verifyOtp(
              countryCode: countryCode,
              phoneNumber: rawPhone,
              code: _controller.code,
              purpose: 'REGISTRATION',
              languageCode: lang,
            )
          : await widget.authRepository.verifyForgotPasswordOtp(
              countryCode: countryCode,
              phoneNumber: rawPhone,
              code: _controller.code,
              languageCode: lang,
            );

      if (!mounted) return;
      switch (result) {
        case Failure<VerifyOtpResult>():
          await _handleOtpFailure(result);
          return;
        case Ok<VerifyOtpResult>(value: final verifyData):
          final passwordArgs = isRegistration
              ? SetPasswordArgs(
                  purpose: PasswordPurpose.createAccount,
                  setupToken: verifyData.setupToken,
                  passwordMinLength: verifyData.passwordMinLength,
                  shipperName: widget.args.shipperName,
                  formattedPhone: widget.args.formattedPhone,
                  firstName: widget.args.firstName,
                  secondName: widget.args.secondName,
                  thirdName: widget.args.thirdName,
                  lastName: widget.args.lastName,
                )
              : SetPasswordArgs(
                  purpose: PasswordPurpose.resetPassword,
                  setupToken: verifyData.setupToken,
                  passwordMinLength: verifyData.passwordMinLength,
                  formattedPhone: widget.args.formattedPhone,
                );
          context.pushReplacement('/set-password', extra: passwordArgs);
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  Future<void> _handleResend() async {
    if (!_controller.canResend || _isResending) return;
    setState(() {
      _isResending = true;
      _serverError = null;
    });
    try {
      final countryCode = widget.args.countryCode;
      final rawPhone = widget.args.rawPhoneNumber.isNotEmpty
          ? widget.args.rawPhoneNumber
          : _extractDigits(widget.args.formattedPhone, countryCode);
      final purposeStr = switch (widget.args.purpose) {
        OtpPurpose.registration => 'REGISTRATION',
        OtpPurpose.passwordReset => 'PASSWORD_RESET',
        OtpPurpose.deviceVerification => 'DEVICE_VERIFICATION',
      };

      final result = await widget.authRepository.resendOtp(
        countryCode: countryCode,
        phoneNumber: rawPhone,
        purpose: purposeStr,
        languageCode: widget.localeController.locale.languageCode,
      );
      if (!mounted) return;
      switch (result) {
        case Failure<OtpChallengeResult>():
          if (result.isNetworkError) {
            await showShipperOfflineDialog(context);
          } else {
            await showShipperSystemErrorDialog(
              context,
              message: resolveAuthFailureMessage(context.l10n, result),
            );
          }
          return;
        case Ok<OtpChallengeResult>(value: final challenge):
          _controller.resendCode(
            nextCooldownSeconds: challenge.resendCooldownSeconds,
          );
          setState(() {
            _devPreviewCode = challenge.devPreviewCode;
          });
      }
    } finally {
      if (mounted) {
        setState(() => _isResending = false);
      }
    }
  }

  static String _extractDigits(String formatted, String countryCode) {
    final cleaned = formatted.replaceAll(RegExp(r'\s+'), '');
    if (cleaned.startsWith(countryCode)) {
      return cleaned.substring(countryCode.length);
    }
    return cleaned.replaceAll(RegExp(r'\D'), '');
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
    final isRegistration = widget.args.purpose == OtpPurpose.registration;
    final isDevice = widget.args.purpose == OtpPurpose.deviceVerification;
    final headingText = isDevice
        ? l10n.screenOtpDeviceTitle
        : isRegistration
            ? l10n.screenOtpRegistrationHeading
            : l10n.screenOtpPasswordResetHeading;
    final ctaText = isRegistration
        ? l10n.screenOtpRegistrationCta
        : l10n.screenOtpPasswordResetCta;

    return Scaffold(
      backgroundColor: sem.canvas,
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
                              decoration: BoxDecoration(
                                color: sem.infoBg,
                                shape: BoxShape.circle,
                              ),
                              alignment: AlignmentDirectional.center,
                              child: AppIcon(
                                AppIconName.shieldCheck,
                                size: AppIconSize.xl,
                                color: sem.primary,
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
                            l10n.screenOtpSubtitleDynamic(_controller.otpLength),
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          const SizedBox(height: 14),
                          Center(
                            child: Container(
                              padding: const EdgeInsetsDirectional.symmetric(
                                horizontal: 16,
                                vertical: 8,
                              ),
                              decoration: BoxDecoration(
                                color: sem.surfaceSubtle,
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: sem.borderSubtle),
                              ),
                              child: Directionality(
                                textDirection: TextDirection.ltr,
                                child: Text(
                                  widget.args.formattedPhone,
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontFamily: ShipperTheme.fontFamily,
                                    fontSize: 14,
                                    fontWeight: FontWeight.w700,
                                    color: sem.textPrimary,
                                  ),
                                ),
                              ),
                            ),
                          ),
                          if (_devPreviewCode != null &&
                              _devPreviewCode!.isNotEmpty) ...[
                            const SizedBox(height: 12),
                            Center(
                              child: Container(
                                padding: const EdgeInsetsDirectional.symmetric(
                                  horizontal: 14,
                                  vertical: 8,
                                ),
                                decoration: BoxDecoration(
                                  color: sem.infoBg,
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(
                                    color: sem.info.withValues(alpha: 0.3),
                                  ),
                                ),
                                child: Text(
                                  l10n.screenOtpDevPreviewHint(
                                    '\u2066$_devPreviewCode\u2069',
                                  ),
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontFamily: ShipperTheme.fontFamily,
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                    color: sem.primary,
                                  ),
                                ),
                              ),
                            ),
                          ],
                          const SizedBox(height: 28),
                          KeyedSubtree(
                            key: _otpRowKey,
                            child: _OtpDigitsRow(
                              controller: _controller,
                              onInteractClearServerError: () {
                                if (_serverError != null) {
                                  setState(() => _serverError = null);
                                }
                              },
                            ),
                          ),
                          if (_controller.hasError || _serverError != null) ...[
                            const SizedBox(height: 10),
                            Text(
                              _serverError ??
                                  l10n.screenOtpIncompleteErrorDynamic(
                                    _controller.otpLength,
                                  ),
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w500,
                                color: errorColor,
                              ),
                            ),
                          ],
                          const SizedBox(height: 20),
                          Center(
                            child: _controller.canResend
                                ? TextButton(
                                    onPressed:
                                        _isResending ? null : _handleResend,
                                    style: TextButton.styleFrom(
                                      padding:
                                          const EdgeInsetsDirectional.symmetric(
                                        horizontal: 12,
                                        vertical: 8,
                                      ),
                                      minimumSize: const Size(0, 40),
                                    ),
                                    child: Text(
                                      l10n.screenOtpResendBtn,
                                      style: TextStyle(
                                        fontFamily: ShipperTheme.fontFamily,
                                        fontSize: 14,
                                        fontWeight: FontWeight.w600,
                                        color: sem.primary,
                                      ),
                                    ),
                                  )
                                : Text(
                                    l10n.screenOtpResendCountdown(
                                      '\u2066${_controller.formattedRemainingTime}\u2069',
                                    ),
                                    textAlign: TextAlign.center,
                                    style: TextStyle(
                                      fontFamily: ShipperTheme.fontFamily,
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w500,
                                      color: sem.textSecondary,
                                    ),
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

class _OtpDigitsRow extends StatelessWidget {
  const _OtpDigitsRow({
    required this.controller,
    required this.onInteractClearServerError,
  });

  final OtpController controller;
  final VoidCallback onInteractClearServerError;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
    final digitCount = controller.otpLength;
    return Directionality(
      textDirection: TextDirection.ltr,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final gap = constraints.maxWidth < 330 ? 6.0 : 10.0;
          final boxWidth =
              ((constraints.maxWidth - gap * (digitCount - 1)) / digitCount)
                  .clamp(34.0, 48.0);

          return Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(digitCount, (index) {
              final isErrorBox = controller.firstEmptyErrorIndex == index;
              final focusNode = controller.focusNodes[index];
              final isFocused = focusNode.hasFocus;

              final borderColor = isErrorBox
                  ? errorColor
                  : isFocused
                      ? sem.primary
                      : sem.borderDefault;
              final borderWidth = (isErrorBox || isFocused) ? 1.8 : 1.2;

              return Padding(
                padding: EdgeInsetsDirectional.only(
                  end: index < digitCount - 1 ? gap : 0,
                ),
                child: SizedBox(
                  width: boxWidth,
                  height: 54,
                  child: Semantics(
                    textField: true,
                    label: l10n.screenOtpDigitSemantics(index + 1),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: sem.surface,
                        borderRadius: BorderRadius.circular(ShipperRadii.input),
                        border: Border.all(
                          color: borderColor,
                          width: borderWidth,
                        ),
                      ),
                      child: Center(
                        child: TextField(
                          controller: controller.digitControllers[index],
                          focusNode: focusNode,
                          onTap: () {
                            controller.clearError();
                            onInteractClearServerError();
                          },
                          onChanged: (value) {
                            onInteractClearServerError();
                            controller.handleDigitChanged(index, value);
                          },
                          keyboardType: TextInputType.number,
                          textAlign: TextAlign.center,
                          textDirection: TextDirection.ltr,
                          textInputAction: index < digitCount - 1
                              ? TextInputAction.next
                              : TextInputAction.done,
                          inputFormatters: [
                            const AsciiDigitsInputFormatter(),
                          ],
                          style: TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 20,
                            fontWeight: FontWeight.w700,
                            color: sem.textPrimary,
                          ),
                          decoration: const InputDecoration(
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            errorBorder: InputBorder.none,
                            focusedErrorBorder: InputBorder.none,
                            filled: false,
                            contentPadding: EdgeInsets.zero,
                            constraints: BoxConstraints(),
                            counterText: '',
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              );
            }),
          );
        },
      ),
    );
  }
}
