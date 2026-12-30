import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/core/validation/form_validators.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/features/auth/domain/otp_verification_args.dart';
import 'package:driver_app/features/auth/domain/set_password_args.dart';
import 'package:driver_app/features/auth/presentation/controllers/otp_controller.dart';
import 'package:driver_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:driver_app/features/auth/presentation/widgets/support_section.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';

/// Driver OTP Verification Screen supporting registration and password reset flows.
class OtpVerificationScreen extends StatefulWidget {
  const OtpVerificationScreen({
    super.key,
    required this.localeController,
    required this.args,
    this.authRepository,
    this.sessionController,
  });

  final LocaleController localeController;
  final OtpVerificationArgs args;
  final DriverAuthRepository? authRepository;
  final DriverSessionController? sessionController;

  @override
  State<OtpVerificationScreen> createState() => _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends State<OtpVerificationScreen> {
  final GlobalKey _otpRowKey = GlobalKey();
  late OtpController _controller;
  late final DriverAuthRepository _authRepository =
      widget.authRepository ?? DriverAuthRepository();
  bool _isSubmitting = false;
  bool _isResending = false;

  @override
  void initState() {
    super.initState();
    _controller = OtpController(
      initialSeconds: widget.args.resendCooldownSeconds,
    );
  }

  @override
  void didUpdateWidget(covariant OtpVerificationScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.args.requestId != widget.args.requestId ||
        oldWidget.args.purpose != widget.args.purpose) {
      _controller.dispose();
      _controller = OtpController(
        initialSeconds: widget.args.resendCooldownSeconds,
      );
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

  Future<void> _handleSubmit() async {
    if (_isSubmitting) return;
    FocusManager.instance.primaryFocus?.unfocus();

    final isValid = _controller.submit();
    if (!isValid) {
      _scrollOtpIntoView();
      return;
    }

    if (!mounted) return;
    if (widget.args.rawPhoneNumber.trim().isEmpty) {
      await showDriverSystemErrorDialog(
        context,
        message: context.l10n.errorUnknown,
      );
      return;
    }

    setState(() => _isSubmitting = true);
    try {
      void clearDigitsIfExpiredOrLocked(String? code) {
        final c = code ?? '';
        if (c.contains('MaxAttemptsExceeded') ||
            c.contains('Expired') ||
            c.contains('TooManyRequests') ||
            c == 'http.429') {
          for (final ctrl in _controller.digitControllers) {
            ctrl.clear();
          }
        }
      }

      if (widget.args.purpose == OtpPurpose.deviceVerification) {
        final deviceResult = await _authRepository.verifyDeviceOtp(
          countryCode: widget.args.countryCode,
          phoneNumber: widget.args.rawPhoneNumber,
          otpCode: _controller.code,
          languageCode: widget.localeController.locale.languageCode,
          deviceId: widget.sessionController?.deviceId,
        );
        if (!mounted) return;
        if (deviceResult is DriverAuthFailure<IdentityAuthEnvelope>) {
          if (deviceResult.isNetworkError) {
            await showDriverOfflineDialog(context);
          } else {
            clearDigitsIfExpiredOrLocked(deviceResult.code);
            await showDriverSystemErrorDialog(
              context,
              message: deviceResult.message,
            );
          }
          return;
        }
        final envelope =
            (deviceResult as DriverAuthOk<IdentityAuthEnvelope>).value;
        await widget.sessionController?.applyAuthenticatedEnvelope(envelope);
        if (!mounted) return;
        context.go('/home');
        return;
      }

      final result = await _authRepository.verifyOtp(
        countryCode: widget.args.countryCode,
        phoneNumber: widget.args.rawPhoneNumber,
        code: _controller.code,
        purpose: widget.args.purpose == OtpPurpose.registration
            ? 'REGISTRATION'
            : 'PASSWORD_RESET',
        languageCode: widget.localeController.locale.languageCode,
        deviceId: widget.sessionController?.deviceId,
      );
      if (!mounted) return;

      if (result is DriverAuthFailure<DriverVerifyOtpResult>) {
        if (result.isNetworkError) {
          await showDriverOfflineDialog(context);
        } else {
          clearDigitsIfExpiredOrLocked(result.code);
          await showDriverSystemErrorDialog(
            context,
            message: result.message,
          );
        }
        return;
      }

      final verified = (result as DriverAuthOk<DriverVerifyOtpResult>).value;
      final passwordArgs = widget.args.purpose == OtpPurpose.registration
          ? SetPasswordArgs(
              purpose: PasswordPurpose.createAccount,
              driverName: widget.args.driverName,
              setupToken: verified.setupToken,
              passwordMinLength: verified.passwordMinLength,
            )
          : SetPasswordArgs(
              purpose: PasswordPurpose.resetPassword,
              setupToken: verified.setupToken,
              passwordMinLength: verified.passwordMinLength,
            );
      context.pushReplacement('/set-password', extra: passwordArgs);
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  Future<void> _handleResend() async {
    if (!_controller.canResend || _isSubmitting || _isResending) return;
    setState(() => _isResending = true);
    try {
      var nextCooldown = widget.args.resendCooldownSeconds;
      if (widget.args.rawPhoneNumber.isNotEmpty) {
        final result = await _authRepository.resendOtp(
          countryCode: widget.args.countryCode,
          phoneNumber: widget.args.rawPhoneNumber,
          purpose: switch (widget.args.purpose) {
            OtpPurpose.registration => 'REGISTRATION',
            OtpPurpose.passwordReset => 'PASSWORD_RESET',
            OtpPurpose.deviceVerification => 'DEVICE_VERIFICATION',
          },
          languageCode: widget.localeController.locale.languageCode,
          deviceId: widget.sessionController?.deviceId,
        );
        if (!mounted) return;
        if (result is DriverAuthFailure<DriverOtpChallenge>) {
          if (result.isNetworkError) {
            await showDriverOfflineDialog(context);
          } else {
            await showDriverSystemErrorDialog(
              context,
              message: result.message,
            );
          }
          return;
        }
        if (result is DriverAuthOk<DriverOtpChallenge>) {
          nextCooldown = result.value.resendCooldownSeconds;
        }
      }
      _controller.resendCode(seconds: nextCooldown);
    } finally {
      if (mounted) {
        setState(() => _isResending = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
    final headingText = switch (widget.args.purpose) {
      OtpPurpose.registration => l10n.screenOtpRegistrationHeading,
      OtpPurpose.passwordReset => l10n.screenOtpPasswordResetHeading,
      OtpPurpose.deviceVerification => l10n.screenOtpDeviceVerificationHeading,
    };
    final ctaText = switch (widget.args.purpose) {
      OtpPurpose.registration => l10n.screenOtpRegistrationCta,
      OtpPurpose.passwordReset => l10n.screenOtpPasswordResetCta,
      OtpPurpose.deviceVerification => l10n.screenOtpDeviceVerificationCta,
    };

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
                    maxWidth: DriverSizes.maxContentWidth,
                  ),
                  child: ListenableBuilder(
                    listenable: _controller,
                    builder: (context, _) {
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          DriverAuthHeaderRow(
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
                                color: sem.primarySoft,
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
                            l10n.screenOtpSubtitle,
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
                                color: DriverColors.readOnlyPillBg,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Directionality(
                                textDirection: TextDirection.ltr,
                                child: Text(
                                  widget.args.formattedPhone,
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    fontFamily: DriverTheme.fontFamily,
                                    fontSize: 14,
                                    fontWeight: FontWeight.w700,
                                    color: DriverColors.textPrimary,
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 28),
                          KeyedSubtree(
                            key: _otpRowKey,
                            child: _OtpDigitsRow(controller: _controller),
                          ),
                          if (_controller.hasError) ...[
                            const SizedBox(height: 10),
                            Text(
                              l10n.screenOtpIncompleteError,
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontFamily: DriverTheme.fontFamily,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w500,
                                color: DriverColors.error,
                              ),
                            ),
                          ],
                          const SizedBox(height: 20),
                          Center(
                            child: _controller.canResend
                                ? TextButton(
                                    onPressed: _isResending ? null : _handleResend,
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
                                      style: const TextStyle(
                                        fontFamily: DriverTheme.fontFamily,
                                        fontSize: 14,
                                        fontWeight: FontWeight.w700,
                                        color: DriverColors.primary,
                                      ),
                                    ),
                                  )
                                : Text(
                                    l10n.screenOtpResendCountdown(
                                      '\u2066${_controller.formattedRemainingTime}\u2069',
                                    ),
                                    textAlign: TextAlign.center,
                                    style: const TextStyle(
                                      fontFamily: DriverTheme.fontFamily,
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w500,
                                      color: DriverColors.textSecondary,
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
  });

  final OtpController controller;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Directionality(
      textDirection: TextDirection.ltr,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final gap = constraints.maxWidth < 330 ? 6.0 : 10.0;
          final boxWidth =
              ((constraints.maxWidth - gap * (OtpController.otpLength - 1)) /
                      OtpController.otpLength)
                  .clamp(36.0, 48.0);

          return Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(OtpController.otpLength, (index) {
              final isErrorBox = controller.firstEmptyErrorIndex == index;
              final focusNode = controller.focusNodes[index];
              final isFocused = focusNode.hasFocus;

              final borderColor = isErrorBox
                  ? DriverColors.error
                  : isFocused
                      ? DriverColors.borderFocused
                      : DriverColors.borderDefault;
              final borderWidth = (isErrorBox || isFocused) ? 1.8 : 1.2;

              return Padding(
                padding: EdgeInsetsDirectional.only(
                  end: index < OtpController.otpLength - 1 ? gap : 0,
                ),
                child: SizedBox(
                  width: boxWidth,
                  height: 54,
                  child: Semantics(
                    textField: true,
                    label: l10n.screenOtpDigitSemantics(index + 1),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: DriverColors.surface,
                        borderRadius: BorderRadius.circular(DriverRadii.input),
                        border: Border.all(
                          color: borderColor,
                          width: borderWidth,
                        ),
                      ),
                      child: Center(
                        child: TextField(
                          controller: controller.digitControllers[index],
                          focusNode: focusNode,
                          onTap: controller.clearError,
                          onChanged: (value) =>
                              controller.handleDigitChanged(index, value),
                          keyboardType: TextInputType.number,
                          textAlign: TextAlign.center,
                          textDirection: TextDirection.ltr,
                          textInputAction: index < OtpController.otpLength - 1
                              ? TextInputAction.next
                              : TextInputAction.done,
                          inputFormatters: [
                            const AsciiDigitsInputFormatter(),
                          ],
                          style: const TextStyle(
                            fontFamily: DriverTheme.fontFamily,
                            fontSize: 20,
                            fontWeight: FontWeight.w700,
                            color: DriverColors.textPrimary,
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
